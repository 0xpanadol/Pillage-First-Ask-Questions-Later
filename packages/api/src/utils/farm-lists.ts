import {
  FARM_LIST_TARGET_LIMIT,
  getAffordableRaids,
  getFarmListUnits,
} from '@pillage-first/game-assets/utils/farm-lists';
import {
  type FarmListRaidsDto,
  type FarmListTargetDto,
  farmListDtoSchema,
} from '@pillage-first/types/dtos/farm-list';
import { tribeSchema } from '@pillage-first/types/models/tribe';
import {
  type TroopAmounts,
  troopEntries,
} from '@pillage-first/types/models/troop';
import type { DbFacade } from '@pillage-first/utils/facades/database';
import type { CreateEvents } from '../http/events/resolver';
import {
  deleteFarmListTilesQuery,
  deletePlayerFarmListTileQuery,
  insertClonedFarmListTilesQuery,
  insertFarmListQuery,
  insertFarmListTilesQuery,
  selectFarmListTargetCountQuery,
  selectFarmListTargetsQuery,
  selectHasInvalidFarmListTargetQuery,
  selectPlayerFarmListQuery,
  selectTroopsAtHomeQuery,
} from '../queries/farm-list-queries';
import { selectTribeByVillageId } from '../queries/village-queries';
import {
  farmListTargetRowSchema,
  type PlayerFarmList,
  playerFarmListRowSchema,
} from './zod/farm-list-schemas';
import { coercedBooleanSchema, numberSchema } from './zod/primitive-schemas';
import { troopAmountsJsonSchema } from './zod/troop-schemas';

export const getPlayerFarmList = (
  database: DbFacade,
  farmListId: number,
  playerId: number,
): PlayerFarmList => {
  const farmList = database.selectObject({
    sql: selectPlayerFarmListQuery,
    bind: { $farm_list_id: farmListId, $player_id: playerId },
    schema: playerFarmListRowSchema,
  });

  if (!farmList) {
    throw new Error('Farm list does not belong to player');
  }

  return farmList;
};

export const getFarmListTargets = (
  database: DbFacade,
  { id, villageTileId }: PlayerFarmList,
  playerId: number,
): FarmListTargetDto[] => {
  return database.selectObjects({
    sql: selectFarmListTargetsQuery,
    bind: {
      $farm_list_id: id,
      $village_tile_id: villageTileId,
      $player_id: playerId,
    },
    schema: farmListTargetRowSchema,
  });
};

export const createFarmList = (
  database: DbFacade,
  villageId: number,
  name: string,
): number => {
  return database.selectValue({
    sql: insertFarmListQuery,
    bind: { $village_id: villageId, $name: name },
    schema: farmListDtoSchema.shape.id,
  })!;
};

export const cloneFarmList = (
  database: DbFacade,
  farmListId: number,
  villageId: number,
  name: string,
): void => {
  database.exec({
    sql: insertClonedFarmListTilesQuery,
    bind: {
      $farm_list_id: farmListId,
      $cloned_farm_list_id: createFarmList(database, villageId, name),
    },
  });
};

export const removeFarmListTargets = (
  database: DbFacade,
  farmListId: number,
  tileIds: number[],
): void => {
  database.exec({
    sql: deleteFarmListTilesQuery,
    bind: { $farm_list_id: farmListId, $tile_ids: JSON.stringify(tileIds) },
  });
};

// Adds new targets to the list and changes the troops of the ones that are
// already on it.
export const setFarmListTargets = (
  database: DbFacade,
  { id, villageId }: PlayerFarmList,
  playerId: number,
  tileIds: number[],
  troops: TroopAmounts,
): void => {
  const $tile_ids = JSON.stringify(tileIds);

  const tribe = database.selectValue({
    sql: selectTribeByVillageId,
    bind: { $village_id: villageId },
    schema: tribeSchema,
  })!;
  const farmListUnitIds = new Set(getFarmListUnits(tribe).map(({ id }) => id));

  if (!troopEntries(troops).every(([unitId]) => farmListUnitIds.has(unitId))) {
    throw new Error(
      'Farm lists only accept infantry and cavalry of the player',
    );
  }

  const hasInvalidTarget = database.selectValue({
    sql: selectHasInvalidFarmListTargetQuery,
    bind: { $tile_ids, $player_id: playerId },
    schema: coercedBooleanSchema,
  })!;

  if (hasInvalidTarget) {
    throw new Error(
      'Farm lists only accept villages and oases of other players',
    );
  }

  removeFarmListTargets(database, id, tileIds);

  database.exec({
    sql: insertFarmListTilesQuery,
    bind: {
      $farm_list_id: id,
      $tile_ids,
      $troops: JSON.stringify(troops),
    },
  });

  const targetCount = database.selectValue({
    sql: selectFarmListTargetCountQuery,
    bind: { $farm_list_id: id },
    schema: numberSchema,
  })!;

  if (targetCount > FARM_LIST_TARGET_LIMIT) {
    throw new Error(
      `Farm list cannot have more than ${FARM_LIST_TARGET_LIMIT} targets`,
    );
  }
};

export const removeTileFromPlayerFarmLists = (
  database: DbFacade,
  tileId: number,
  playerId: number,
): void => {
  database.exec({
    sql: deletePlayerFarmListTileQuery,
    bind: { $tile_id: tileId, $player_id: playerId },
  });
};

export const sendFarmListRaids = (
  database: DbFacade,
  createEvents: CreateEvents,
  farmList: PlayerFarmList,
  playerId: number,
  tileIds?: number[],
): FarmListRaidsDto => {
  const { villageId, villageTileId: originTileId } = farmList;

  const chosenTileIds = new Set(tileIds);
  const targets = getFarmListTargets(database, farmList, playerId).filter(
    ({ tileId }) => tileIds === undefined || chosenTileIds.has(tileId),
  );
  const availableTroops = database.selectValue({
    sql: selectTroopsAtHomeQuery,
    bind: { $tile_id: originTileId },
    schema: troopAmountsJsonSchema,
  })!;
  const raids = getAffordableRaids(targets, availableTroops);

  for (const { tileId: targetTileId, troops } of raids) {
    createEvents<'troopMovementRaid'>(database, {
      type: 'troopMovementRaid',
      villageId,
      originTileId,
      targetTileId,
      troops,
    });
  }

  return {
    sentRaids: raids.length,
    skippedRaids: targets.length - raids.length,
  };
};
