import { z } from 'zod';
import {
  cloneFarmListDtoSchema,
  createFarmListDtoSchema,
  type FarmListRaidsDto,
  farmListDetailsDtoSchema,
  farmListDtoSchema,
  farmListRaidsDtoSchema,
  farmListTileIdsDtoSchema,
  sendFarmListRaidsDtoSchema,
  setFarmListTargetsDtoSchema,
  updateFarmListDtoSchema,
} from '@pillage-first/types/dtos/farm-list';
import { tileIdSchema } from '@pillage-first/types/models/tile';
import type { DbFacade } from '@pillage-first/utils/facades/database';
import {
  deleteFarmListQuery,
  selectPlayerFarmListsQuery,
  updateFarmListQuery,
} from '../../queries/farm-list-queries';
import { createEvents } from '../../utils/create-event';
import {
  cloneFarmList,
  createFarmList,
  getFarmListTargets,
  getPlayerFarmList,
  removeFarmListTargets,
  removeTileFromPlayerFarmLists,
  sendFarmListRaids,
  setFarmListTargets,
} from '../../utils/farm-lists';
import { getVillagePlayerId } from '../../utils/village';
import { farmListRowSchema } from '../../utils/zod/farm-list-schemas';
import { createController } from '../controller';

const farmListPathSchema = z.strictObject({
  farmListId: z.coerce.number(),
});

const assertVillageOwnership = (
  database: DbFacade,
  villageId: number,
  playerId: number,
): void => {
  if (getVillagePlayerId(database, villageId) !== playerId) {
    throw new Error('Village does not belong to player');
  }
};

export const listFarmLists = createController('/me/farm-lists', {
  summary: 'Get farm lists of the player',
  response: z.array(farmListDtoSchema),
})(({ database, context: { playerId } }) => {
  return database.selectObjects({
    sql: selectPlayerFarmListsQuery,
    bind: { $player_id: playerId },
    schema: farmListRowSchema,
  });
});

export const postFarmList = createController(
  '/villages/:villageId/farm-lists',
  'post',
  {
    summary: 'Create a farm list',
    requestParams: {
      path: z.strictObject({ villageId: z.coerce.number() }),
    },
    requestBody: createFarmListDtoSchema,
  },
)(
  ({
    database,
    context: { playerId },
    path: { villageId },
    body: { name },
  }) => {
    database.transaction((db) => {
      assertVillageOwnership(db, villageId, playerId);
      createFarmList(db, villageId, name);
    });
  },
);

export const getFarmList = createController('/farm-lists/:farmListId', {
  summary: 'Get a farm list with its targets',
  requestParams: { path: farmListPathSchema },
  response: farmListDetailsDtoSchema,
})(({ database, context: { playerId }, path: { farmListId } }) => {
  const farmList = getPlayerFarmList(database, farmListId, playerId);
  const { id, name, villageId } = farmList;

  return {
    id,
    name,
    villageId,
    targets: getFarmListTargets(database, farmList, playerId),
  };
});

export const patchFarmList = createController(
  '/farm-lists/:farmListId',
  'patch',
  {
    summary: 'Rename a farm list or move it to another village',
    requestParams: { path: farmListPathSchema },
    requestBody: updateFarmListDtoSchema,
  },
)(({ database, context: { playerId }, path: { farmListId }, body }) => {
  database.transaction((db) => {
    const farmList = getPlayerFarmList(db, farmListId, playerId);
    const { name = farmList.name, villageId = farmList.villageId } = body;

    assertVillageOwnership(db, villageId, playerId);

    db.exec({
      sql: updateFarmListQuery,
      bind: { $farm_list_id: farmList.id, $name: name, $village_id: villageId },
    });
  });
});

export const deleteFarmList = createController(
  '/farm-lists/:farmListId',
  'delete',
  {
    summary: 'Delete a farm list',
    requestParams: { path: farmListPathSchema },
  },
)(({ database, context: { playerId }, path: { farmListId } }) => {
  database.transaction((db) => {
    const { id } = getPlayerFarmList(db, farmListId, playerId);

    db.exec({
      sql: deleteFarmListQuery,
      bind: { $farm_list_id: id },
    });
  });
});

export const postFarmListClone = createController(
  '/farm-lists/:farmListId/clone',
  'post',
  {
    summary: 'Clone a farm list to a village',
    requestParams: { path: farmListPathSchema },
    requestBody: cloneFarmListDtoSchema,
  },
)(
  ({
    database,
    context: { playerId },
    path: { farmListId },
    body: { name, villageId },
  }) => {
    database.transaction((db) => {
      const { id } = getPlayerFarmList(db, farmListId, playerId);

      assertVillageOwnership(db, villageId, playerId);
      cloneFarmList(db, id, villageId, name);
    });
  },
);

export const patchFarmListTargets = createController(
  '/farm-lists/:farmListId/targets',
  'patch',
  {
    summary: 'Add targets to a farm list or change their troops',
    requestParams: { path: farmListPathSchema },
    requestBody: setFarmListTargetsDtoSchema,
  },
)(
  ({
    database,
    context: { playerId },
    path: { farmListId },
    body: { tileIds, troops },
  }) => {
    database.transaction((db) => {
      const farmList = getPlayerFarmList(db, farmListId, playerId);

      setFarmListTargets(db, farmList, playerId, tileIds, troops);
    });
  },
);

export const deleteFarmListTargets = createController(
  '/farm-lists/:farmListId/targets',
  'delete',
  {
    summary: 'Remove targets from a farm list',
    requestParams: { path: farmListPathSchema },
    requestBody: farmListTileIdsDtoSchema,
  },
)(({ database, context: { playerId }, path: { farmListId }, body }) => {
  database.transaction((db) => {
    const { id } = getPlayerFarmList(db, farmListId, playerId);

    removeFarmListTargets(db, id, body);
  });
});

export const deleteFarmListTile = createController(
  '/me/farm-lists/targets/:tileId',
  'delete',
  {
    summary: 'Remove a target from all farm lists of the player',
    requestParams: {
      path: z.strictObject({ tileId: z.coerce.number().pipe(tileIdSchema) }),
    },
  },
)(({ database, context: { playerId }, path: { tileId } }) => {
  removeTileFromPlayerFarmLists(database, tileId, playerId);
});

export const postFarmListRaids = createController(
  '/farm-lists/:farmListId/raids',
  'post',
  {
    summary: 'Raid the targets of a farm list',
    requestParams: { path: farmListPathSchema },
    requestBody: sendFarmListRaidsDtoSchema,
    response: farmListRaidsDtoSchema,
  },
)(
  ({
    database,
    context: { playerId },
    path: { farmListId },
    body: { tileIds },
  }) => {
    let raids: FarmListRaidsDto = { sentRaids: 0, skippedRaids: 0 };

    database.transaction((db) => {
      const farmList = getPlayerFarmList(db, farmListId, playerId);

      raids = sendFarmListRaids(db, createEvents, farmList, playerId, tileIds);
    });

    return raids;
  },
);
