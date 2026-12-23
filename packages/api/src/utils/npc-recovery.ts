import {
  NPC_REBUILT_LEVELS_PER_RECOVERY,
  NPC_RECOVERY_RATE,
} from '@pillage-first/game-assets/npc';
import { PLAYER_ID } from '@pillage-first/game-assets/player';
import { calculateTrapperCapacity } from '@pillage-first/game-assets/utils/trapper';
import { buildingFieldsFactory } from '@pillage-first/game-assets/village';
import {
  type TroopAmounts,
  troopEntries,
} from '@pillage-first/types/models/troop';
import {
  type VillageSize,
  villageSchema,
} from '@pillage-first/types/models/village';
import type { DbFacade } from '@pillage-first/utils/facades/database';
import { getVillageSize } from '../db/utils/village-size';
import type { CreateEvents } from '../http/events/resolver';
import {
  selectNpcVillageIdsWithoutRecoveryQuery,
  selectNpcVillageQuery,
  selectVillageArmyQuery,
} from '../queries/npc-queries';
import { selectVillageBuildingFieldsQuery } from '../queries/village-queries';
import {
  applyBuildingLevelChange,
  createBuildingPlaceholder,
  getVillageBuildingLevel,
} from './buildings';
import { getNpcGarrison } from './npc-garrison';
import { addTroopWheatConsumption } from './reinforcements';
import { changeTrapperCageAmount, getTrapperCageStats } from './trapper';
import { addTroops } from './troops';
import { villageBuildingFieldRowSchema } from './zod/building-schemas';
import { type NpcVillage, npcVillageRowSchema } from './zod/npc-schemas';
import { troopAmountsJsonSchema } from './zod/troop-schemas';

const recruitTroops = (
  database: DbFacade,
  villageId: number,
  { seed, tileId, tribe }: NpcVillage,
  villageSize: VillageSize,
  timestamp: number,
): boolean => {
  const garrison = getNpcGarrison(seed, tileId, tribe, villageSize);
  const army = database.selectValue({
    sql: selectVillageArmyQuery,
    bind: { $tile_id: tileId, $village_id: villageId },
    schema: troopAmountsJsonSchema,
  })!;
  const recruits: TroopAmounts = {};
  let isGarrisonFull = true;

  for (const [unitId, fullAmount] of troopEntries(garrison)) {
    const missingAmount = fullAmount - (army[unitId] ?? 0);

    if (missingAmount <= 0) {
      continue;
    }

    const amount = Math.min(
      missingAmount,
      Math.ceil(fullAmount * NPC_RECOVERY_RATE),
    );

    recruits[unitId] = amount;
    isGarrisonFull &&= amount === missingAmount;
  }

  if (Object.keys(recruits).length > 0) {
    addTroops(database, tileId, tileId, recruits);
    addTroopWheatConsumption(database, recruits, tileId, timestamp);
  }

  return isGarrisonFull;
};

const rebuildBuildings = (
  database: DbFacade,
  villageId: number,
  { tribe, resourceFieldComposition }: NpcVillage,
  villageSize: VillageSize,
  timestamp: number,
): boolean => {
  const levels = new Map(
    database
      .selectObjects({
        sql: selectVillageBuildingFieldsQuery,
        bind: { $village_id: villageId },
        schema: villageBuildingFieldRowSchema,
      })
      .map(({ fieldId, level }) => [fieldId, level]),
  );

  const damagedBuildings = buildingFieldsFactory(
    villageSize,
    tribe,
    resourceFieldComposition,
  )
    .map(({ field_id, building_id, level }) => ({
      fieldId: field_id,
      buildingId: building_id,
      currentLevel: levels.get(field_id) ?? 0,
      missingLevels: level - (levels.get(field_id) ?? 0),
    }))
    .filter(({ missingLevels }) => missingLevels > 0)
    .sort((a, b) => b.missingLevels - a.missingLevels);

  const buildingsToRebuild = damagedBuildings.slice(
    0,
    NPC_REBUILT_LEVELS_PER_RECOVERY,
  );

  for (const { fieldId, buildingId, currentLevel } of buildingsToRebuild) {
    if (!levels.has(fieldId)) {
      createBuildingPlaceholder(database, villageId, fieldId, buildingId);
    }

    applyBuildingLevelChange(database, {
      villageId,
      buildingFieldId: fieldId,
      buildingId,
      previousLevel: currentLevel,
      level: currentLevel + 1,
      resolvesAt: timestamp,
    });
  }

  return (
    damagedBuildings.length === buildingsToRebuild.length &&
    buildingsToRebuild.every(({ missingLevels }) => missingLevels === 1)
  );
};

const replaceCages = (database: DbFacade, villageId: number): boolean => {
  const capacity = calculateTrapperCapacity(
    getVillageBuildingLevel(database, villageId, 'TRAPPER'),
  );
  const missingAmount =
    capacity - getTrapperCageStats(database, villageId).total;

  if (missingAmount <= 0) {
    return true;
  }

  const amount = Math.min(
    missingAmount,
    Math.ceil(capacity * NPC_RECOVERY_RATE),
  );

  changeTrapperCageAmount(database, villageId, amount);

  return amount === missingAmount;
};

export const recoverNpcVillage = (
  database: DbFacade,
  villageId: number,
  timestamp: number,
): { isRecovered: boolean } => {
  const village = database.selectObject({
    sql: selectNpcVillageQuery,
    bind: { $village_id: villageId, $player_id: PLAYER_ID },
    schema: npcVillageRowSchema,
  });

  // The player can take over a village before it recovers.
  if (!village) {
    return { isRecovered: true };
  }

  const { mapSize, x, y } = village;
  const villageSize = getVillageSize(mapSize, x, y);

  const steps = [
    recruitTroops(database, villageId, village, villageSize, timestamp),
    rebuildBuildings(database, villageId, village, villageSize, timestamp),
    replaceCages(database, villageId),
  ];

  return { isRecovered: steps.every((isComplete) => isComplete) };
};

export const scheduleNpcRecovery = (
  database: DbFacade,
  createEvents: CreateEvents,
  villageIds: (number | null)[],
  startsAt: number,
): void => {
  const recoveringVillageIds = database.selectValues({
    sql: selectNpcVillageIdsWithoutRecoveryQuery,
    bind: {
      $village_ids: JSON.stringify([...new Set(villageIds)]),
      $player_id: PLAYER_ID,
    },
    schema: villageSchema.shape.id,
  });

  for (const villageId of recoveringVillageIds) {
    createEvents<'npcRecovery'>(database, {
      type: 'npcRecovery',
      villageId,
      startsAt,
    });
  }
};
