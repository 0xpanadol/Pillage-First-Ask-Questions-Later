import { canBenefitFromHorseDrinkingTrough } from '@pillage-first/game-assets/utils/horse-drinking-trough';
import { calculateTotalUnitWheatConsumption } from '@pillage-first/game-assets/utils/troops';
import {
  type TroopAmounts,
  troopEntries,
} from '@pillage-first/types/models/troop';
import type { DbFacade } from '@pillage-first/utils/facades/database';
import { updateWheatProductionByTroopsAndTileIdEffectQuery } from '../queries/effect-queries';
import {
  selectHorseDrinkingTroughLevelByTileIdQuery,
  selectTroopsFedByVillageQuery,
} from '../queries/troop-upkeep-queries';
import { updateResourceSiteResourcesAt } from './resource-site';
import { nullableBuildingLevelSchema } from './zod/building-schemas';
import { troopAmountsJsonSchema } from './zod/troop-schemas';

const increaseTroopWheatConsumption = (
  database: DbFacade,
  tileId: number,
  amount: number,
) => {
  database.exec({
    sql: updateWheatProductionByTroopsAndTileIdEffectQuery,
    bind: {
      $tile_id: tileId,
      $increase_amount: amount,
    },
  });
};

const getTroopWheatConsumptionAtTile = (
  database: DbFacade,
  troops: TroopAmounts,
  tileId: number,
): number => {
  // Most troops eat the same everywhere, so there's no need to look around.
  const isTroughRelevant = troopEntries(troops).some(([unitId]) => {
    return canBenefitFromHorseDrinkingTrough(unitId);
  });

  if (!isTroughRelevant) {
    return calculateTotalUnitWheatConsumption(troops);
  }

  const horseDrinkingTroughLevel = database.selectValue({
    sql: selectHorseDrinkingTroughLevelByTileIdQuery,
    bind: { $tile_id: tileId },
    schema: nullableBuildingLevelSchema,
  });

  return calculateTotalUnitWheatConsumption(
    troops,
    horseDrinkingTroughLevel ?? 0,
  );
};

export const addTroopWheatConsumption = (
  database: DbFacade,
  troops: TroopAmounts,
  tileId: number,
  timestamp: number,
) => {
  updateResourceSiteResourcesAt(database, tileId, timestamp);
  increaseTroopWheatConsumption(
    database,
    tileId,
    getTroopWheatConsumptionAtTile(database, troops, tileId),
  );
};

export const removeTroopWheatConsumption = (
  database: DbFacade,
  troops: TroopAmounts,
  tileId: number,
  timestamp: number,
) => {
  const wheatConsumption = getTroopWheatConsumptionAtTile(
    database,
    troops,
    tileId,
  );

  // Animals and heroes don't consume any wheat.
  if (wheatConsumption === 0) {
    return;
  }

  updateResourceSiteResourcesAt(database, tileId, timestamp);
  increaseTroopWheatConsumption(database, tileId, -wheatConsumption);
};

export const moveTroopWheatConsumption = (
  database: DbFacade,
  troops: TroopAmounts,
  sourceTileId: number,
  targetTileId: number,
  timestamp: number,
) => {
  removeTroopWheatConsumption(database, troops, sourceTileId, timestamp);
  addTroopWheatConsumption(database, troops, targetTileId, timestamp);
};

// Resources have to be brought up to date before the level changes.
export const applyHorseDrinkingTroughLevelChange = (
  database: DbFacade,
  tileId: number,
  previousLevel: number,
  level: number,
) => {
  const troops = database.selectValue({
    sql: selectTroopsFedByVillageQuery,
    bind: { $tile_id: tileId },
    schema: troopAmountsJsonSchema,
  })!;

  increaseTroopWheatConsumption(
    database,
    tileId,
    calculateTotalUnitWheatConsumption(troops, level) -
      calculateTotalUnitWheatConsumption(troops, previousLevel),
  );
};
