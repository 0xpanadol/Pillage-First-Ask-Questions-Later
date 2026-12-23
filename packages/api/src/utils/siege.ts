import { getUnitDefinition } from '@pillage-first/game-assets/utils/units';
import type { BattleSiegeResult } from '@pillage-first/types/models/battle';
import { specialFieldIds } from '@pillage-first/types/models/building-field';
import { tribeSchema } from '@pillage-first/types/models/tribe';
import { troopEntries } from '@pillage-first/types/models/troop';
import type { DbFacade } from '@pillage-first/utils/facades/database';
import {
  getCatapultTargetBuildingIds,
  getCatapultTargetCount,
} from '@pillage-first/utils/game/combat';
import type { VillageSiege } from '../combat-engine';
import type { CreateEvents, EventCreationArgs } from '../http/events/resolver';
import {
  deleteCompletedDowngradesQuery,
  deleteConstructionEventsQuery,
  deleteScheduledUpgradesByFieldQuery,
  lowerConstructionEventsQuery,
  lowerScheduledUpgradesQuery,
} from '../queries/siege-queries';
import {
  selectTribeByVillageTileIdQuery,
  selectVillageBuildingFieldsQuery,
} from '../queries/village-queries';
import {
  applyBuildingLevelChange,
  destroyBuilding,
  getVillageBuildingLevel,
} from './buildings';
import type { OffensiveMovement, OffensiveMovementType } from './combat';
import { promoteNextScheduledBuildingUpgrade } from './scheduled-building-upgrades';
import { villageBuildingFieldRowSchema } from './zod/building-schemas';

export const getCatapultTargetErrors = (
  database: DbFacade,
  {
    type,
    villageId,
    targetTileId,
    troops,
    catapultTargets,
  }: EventCreationArgs<OffensiveMovementType>,
): string[] => {
  if (catapultTargets === undefined) {
    return [];
  }

  let catapultCount = 0;

  for (const [unitId, amount] of troopEntries(troops)) {
    if (getUnitDefinition(unitId).tier === 'siege-catapult') {
      catapultCount += amount;
    }
  }

  if (type !== 'troopMovementAttack' || catapultCount === 0) {
    return ['Only attacks with catapults can target buildings'];
  }

  const targetTribe = database.selectValue({
    sql: selectTribeByVillageTileIdQuery,
    bind: { $tile_id: targetTileId },
    schema: tribeSchema,
  });

  if (!targetTribe) {
    return ['Catapults can only target buildings in a village'];
  }

  const errors: string[] = [];
  const rallyPointLevel = getVillageBuildingLevel(
    database,
    villageId,
    'RALLY_POINT',
  );

  if (
    catapultTargets.length >
    getCatapultTargetCount(rallyPointLevel, catapultCount)
  ) {
    errors.push('Catapults cannot target that many buildings');
  }

  const targetableBuildingIds = getCatapultTargetBuildingIds(
    rallyPointLevel,
    targetTribe,
  );
  const areTargetsAvailable = catapultTargets.every((target) => {
    return target === 'random' || targetableBuildingIds.includes(target);
  });

  if (!areTargetsAvailable) {
    errors.push('Catapults cannot target the selected building');
  }

  return errors;
};

export const getVillageSiege = (
  database: DbFacade,
  { catapultTargets = ['random'] }: OffensiveMovement,
  villageId: number,
): VillageSiege => {
  return {
    catapultTargets,
    buildingFields: database.selectObjects({
      sql: selectVillageBuildingFieldsQuery,
      bind: { $village_id: villageId },
      schema: villageBuildingFieldRowSchema,
    }),
  };
};

// Ongoing and scheduled constructions continue from the level that is left. If
// nothing is left to build on, they are lost with the building.
const adjustConstructions = (
  database: DbFacade,
  createEvents: CreateEvents,
  villageId: number,
  fieldId: number,
  levelBefore: number,
  levelAfter: number,
  timestamp: number,
): void => {
  const field = { $village_id: villageId, $building_field_id: fieldId };

  if (levelAfter === 0 && !specialFieldIds.includes(fieldId)) {
    database.exec({ sql: deleteConstructionEventsQuery, bind: field });
    database.exec({ sql: deleteScheduledUpgradesByFieldQuery, bind: field });
  } else {
    database.exec({
      sql: deleteCompletedDowngradesQuery,
      bind: { ...field, $level: levelAfter },
    });
    database.exec({
      sql: lowerConstructionEventsQuery,
      bind: { ...field, $level: levelAfter },
    });
    database.exec({
      sql: lowerScheduledUpgradesQuery,
      bind: { ...field, $lost_levels: levelBefore - levelAfter },
    });
  }

  promoteNextScheduledBuildingUpgrade(
    createEvents,
    database,
    villageId,
    timestamp,
    fieldId,
  );
};

export const applySiegeResults = (
  database: DbFacade,
  createEvents: CreateEvents,
  villageId: number,
  siegeResults: readonly BattleSiegeResult[],
  timestamp: number,
): void => {
  for (const siegeResult of siegeResults) {
    const { buildingId, fieldId, levelBefore, levelAfter } = siegeResult;

    if (
      buildingId === null ||
      fieldId === null ||
      levelBefore === null ||
      levelAfter === null ||
      levelBefore === levelAfter
    ) {
      continue;
    }

    const change = {
      villageId,
      buildingId,
      buildingFieldId: fieldId,
      previousLevel: levelBefore,
      resolvesAt: timestamp,
    };

    if (levelAfter === 0) {
      destroyBuilding(database, change);
    } else {
      applyBuildingLevelChange(database, { ...change, level: levelAfter });
    }

    adjustConstructions(
      database,
      createEvents,
      villageId,
      fieldId,
      levelBefore,
      levelAfter,
      timestamp,
    );
  }
};
