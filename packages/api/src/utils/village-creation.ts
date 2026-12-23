import { PLAYER_ID } from '@pillage-first/game-assets/player';
import { newVillageQuestsFactory } from '@pillage-first/game-assets/quests';
import {
  calculateTotalPopulationForLevel,
  getBuildingDefinition,
} from '@pillage-first/game-assets/utils/buildings';
import { getQuestRequirements } from '@pillage-first/game-assets/utils/quests';
import type { Quest } from '@pillage-first/types/models/quest';
import { villageSchema } from '@pillage-first/types/models/village';
import type { DbFacade } from '@pillage-first/utils/facades/database';
import { insertEffectByEffectNameQuery } from '../queries/effect-queries';
import {
  insertBuildingEffectsQuery,
  insertBuildingFieldsQuery,
  insertGatherersHutExpeditionByVillageIdQuery,
  insertResourceSiteByTileIdQuery,
  insertVillageQuery,
  insertVillageQuestsQuery,
  selectVillageFoundationQuery,
} from '../queries/village-creation-queries';
import type { VillageBuildingField } from './zod/building-schemas';
import {
  type VillageFoundation,
  villageFoundationRowSchema,
} from './zod/village-creation-schemas';

type NewVillage = VillageFoundation & {
  playerId: number;
  tileId: number;
  name: string;
  buildingFields: VillageBuildingField[];
  timestamp: number;
};

export const getVillageFoundation = (
  database: DbFacade,
  tileId: number,
  playerId: number,
): VillageFoundation => {
  return database.selectObject({
    sql: selectVillageFoundationQuery,
    bind: { $tile_id: tileId, $player_id: playerId },
    schema: villageFoundationRowSchema,
  })!;
};

const insertVillageEffects = (
  database: DbFacade,
  villageId: number,
  { tileId, tribe, buildingFields }: NewVillage,
): void => {
  const buildingEffects = buildingFields.flatMap(
    ({ fieldId, buildingId, level }) =>
      getBuildingDefinition(buildingId)
        .effects(tribe)
        .map((effect) => ({
          effectId: effect.effectId,
          value: effect.valuesPerLevel[level],
          type: effect.type,
          sourceSpecifier: fieldId,
        })),
  );

  database.exec({
    sql: insertBuildingEffectsQuery,
    bind: {
      $effects: JSON.stringify(buildingEffects),
      $village_id: villageId,
    },
  });

  let population = 0;

  for (const { buildingId, level } of buildingFields) {
    population += calculateTotalPopulationForLevel(buildingId, level);
  }

  // Both people and troops eat wheat. No troops live in the village yet.
  for (const [source, value] of [
    ['building', -population],
    ['troops', 0],
  ]) {
    database.exec({
      sql: insertEffectByEffectNameQuery,
      bind: {
        $effect_name: 'wheatProduction',
        $value: value,
        $type: 'base',
        $scope: 'village',
        $source: source,
        $tile_id: tileId,
        $source_specifier: 0,
      },
    });
  }
};

const isBuildingQuestFulfilled = (
  questId: Quest['id'],
  buildingFields: VillageBuildingField[],
): boolean => {
  return getQuestRequirements(questId).every((requirement) => {
    if (requirement.type !== 'building') {
      return false;
    }

    const levels = buildingFields
      .filter(({ buildingId }) => buildingId === requirement.buildingId)
      .map(({ level }) => level);
    const isLevelReached = (level: number) => level >= requirement.level;

    return requirement.matcher === 'oneOf'
      ? levels.some(isLevelReached)
      : levels.length > 0 && levels.every(isLevelReached);
  });
};

// Founders are rewarded for buildings that come with a village. Conquerors
// didn't build any, so they only get quests that are left to fulfil.
export const insertVillageQuests = (
  database: DbFacade,
  villageId: number,
  { tribe, resourceFieldComposition, buildingFields, timestamp }: NewVillage,
  { areFulfilledQuestsRewarded }: { areFulfilledQuestsRewarded: boolean },
): void => {
  const quests = newVillageQuestsFactory(
    villageId,
    tribe,
    resourceFieldComposition,
  )
    .map(({ id }) => ({
      id,
      completedAt: isBuildingQuestFulfilled(id, buildingFields)
        ? timestamp
        : null,
    }))
    .filter(({ completedAt }) => {
      return areFulfilledQuestsRewarded || completedAt === null;
    });

  database.exec({
    sql: insertVillageQuestsQuery,
    bind: { $quests: JSON.stringify(quests), $village_id: villageId },
  });
};

export const createVillage = (
  database: DbFacade,
  village: NewVillage,
): number => {
  const { playerId, tileId, name, buildingFields, timestamp } = village;
  const isPlayerVillage = playerId === PLAYER_ID;

  const villageId = database.selectValue({
    sql: insertVillageQuery,
    bind: {
      $name: name,
      $has_slug: Number(isPlayerVillage),
      $tile_id: tileId,
      $player_id: playerId,
    },
    schema: villageSchema.shape.id,
  })!;

  if (isPlayerVillage) {
    database.exec({
      sql: insertGatherersHutExpeditionByVillageIdQuery,
      bind: { $village_id: villageId },
    });
  }

  database.exec({
    sql: insertBuildingFieldsQuery,
    bind: {
      $building_fields: JSON.stringify(buildingFields),
      $village_id: villageId,
    },
  });

  insertVillageEffects(database, villageId, village);

  // A conquered village keeps the resources it has.
  database.exec({
    sql: insertResourceSiteByTileIdQuery,
    bind: { $tile_id: tileId, $updatedAt: timestamp },
  });

  return villageId;
};
