import { calculateTotalUnitWheatConsumption } from '@pillage-first/game-assets/utils/troops';
import type { Troop, TroopAmounts } from '@pillage-first/types/models/troop';
import { nullableVillageIdSchema } from '@pillage-first/types/models/village';
import type { DbFacade } from '@pillage-first/utils/facades/database';
import type { CreateEvents } from '../http/events/resolver';
import { updateWheatProductionByTroopsAndTileIdEffectQuery } from '../queries/effect-queries';
import { selectVillageIdByTileIdQuery } from '../queries/village-queries';
import { updateResourceSiteResourcesAt } from './resource-site';
import { addTroops, assertTroopsAvailable, removeTroops } from './troops';

const adjustTroopWheatConsumption = (
  database: DbFacade,
  tileId: number,
  amount: number,
  timestamp: number,
) => {
  updateResourceSiteResourcesAt(database, tileId, timestamp);

  database.exec({
    sql: updateWheatProductionByTroopsAndTileIdEffectQuery,
    bind: {
      $tile_id: tileId,
      $increase_amount: amount,
    },
  });
};

export const moveTroopWheatConsumption = (
  database: DbFacade,
  troops: TroopAmounts,
  sourceTileId: number,
  targetTileId: number,
  timestamp: number,
) => {
  const troopsConsumption = calculateTotalUnitWheatConsumption(troops);

  adjustTroopWheatConsumption(
    database,
    sourceTileId,
    -troopsConsumption,
    timestamp,
  );
  adjustTroopWheatConsumption(
    database,
    targetTileId,
    troopsConsumption,
    timestamp,
  );
};

export const removeTroopWheatConsumption = (
  database: DbFacade,
  troops: TroopAmounts,
  tileId: number,
  timestamp: number,
) => {
  const troopsConsumption = calculateTotalUnitWheatConsumption(troops);

  // Animals and heroes don't consume any wheat.
  if (troopsConsumption === 0) {
    return;
  }

  adjustTroopWheatConsumption(database, tileId, -troopsConsumption, timestamp);
};

export const addTroopWheatConsumption = (
  database: DbFacade,
  troops: TroopAmounts,
  tileId: number,
  timestamp: number,
) => {
  adjustTroopWheatConsumption(
    database,
    tileId,
    calculateTotalUnitWheatConsumption(troops),
    timestamp,
  );
};

export const moveStationedTroops = (
  database: DbFacade,
  troops: TroopAmounts,
  source: Pick<Troop, 'tileId' | 'sourceTileId'>,
  target: Pick<Troop, 'tileId' | 'sourceTileId'>,
) => {
  assertTroopsAvailable(database, source.tileId, source.sourceTileId, troops);
  removeTroops(database, source.tileId, source.sourceTileId, troops);
  addTroops(database, target.tileId, target.sourceTileId, troops);
};

export const returnStationedTroops = (
  createEvents: CreateEvents,
  database: DbFacade,
  originTileId: number,
  targetTileId: number,
  troops: TroopAmounts,
  startsAt?: number,
) => {
  assertTroopsAvailable(database, originTileId, targetTileId, troops);
  removeTroops(database, originTileId, targetTileId, troops);

  const eventVillageId = database.selectValue({
    sql: selectVillageIdByTileIdQuery,
    bind: { $tile_id: targetTileId },
    schema: nullableVillageIdSchema,
  })!;

  if (eventVillageId === null) {
    throw new Error('Target village not found');
  }

  createEvents<'troopMovementReturn'>(database, {
    type: 'troopMovementReturn',
    villageId: eventVillageId,
    startsAt,
    originTileId,
    targetTileId,
    originalMovementType: 'troopMovementReturnReinforcements',
    troops,
  });
};

export const removeStationedTroops = (
  database: DbFacade,
  troops: TroopAmounts,
  source: Pick<Troop, 'tileId' | 'sourceTileId'>,
) => {
  assertTroopsAvailable(database, source.tileId, source.sourceTileId, troops);
  removeTroops(database, source.tileId, source.sourceTileId, troops);
};
