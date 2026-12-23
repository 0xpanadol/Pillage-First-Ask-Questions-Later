import type { Troop, TroopAmounts } from '@pillage-first/types/models/troop';
import { nullableVillageIdSchema } from '@pillage-first/types/models/village';
import type { DbFacade } from '@pillage-first/utils/facades/database';
import type { CreateEvents } from '../http/events/resolver';
import { selectVillageIdByTileIdQuery } from '../queries/village-queries';
import { addTroops, assertTroopsAvailable, removeTroops } from './troops';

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
