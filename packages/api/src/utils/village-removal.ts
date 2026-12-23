import { tileIdSchema } from '@pillage-first/types/models/tile';
import type { DbFacade } from '@pillage-first/utils/facades/database';
import type { CreateEvents, ResolverResult } from '../http/events/resolver';
import {
  deleteIncomingResourceTransfersQuery,
  deleteInternalVillageReportsQuery,
  deleteTroopsByVillageTileQuery,
  deleteVillageEventsQuery,
  deleteVillageQuery,
  deleteVillageRecordsQueries,
  deleteVillageTileDataQueries,
  insertVillageOwnershipHistoryQuery,
  moveHeroRevivalQuery,
  moveVillageRecordsQueries,
  selectIsHeroOfVillageAliveQuery,
  selectOccupiedOasisTileIdsQuery,
  selectSuccessorVillageQuery,
  selectTroopsSeparatedByVillageQuery,
} from '../queries/village-removal-queries';
import { relocateHero } from './hero';
import { abandonOasisOfVillage } from './oasis';
import { returnStationedTroops } from './reinforcements';
import { addResourceSiteResourcesAt } from './resource-site';
import { releasePrisoners, removeCaptivesOfVillage } from './trapper';
import {
  moveTroopWheatConsumption,
  removeTroopWheatConsumption,
} from './troop-upkeep';
import { addTroops } from './troops';
import { getVillageTileId } from './village';
import { coercedBooleanSchema } from './zod/primitive-schemas';
import {
  incomingResourceTransferRowSchema,
  separatedTroopsRowSchema,
  successorVillageRowSchema,
} from './zod/village-removal-schemas';

type LostVillage = {
  villageId: number;
  tileId: number;
  timestamp: number;
};

type SuccessorVillage = Pick<LostVillage, 'villageId' | 'tileId'>;

// The closest village takes over whatever outlives the lost one.
export const getSuccessorVillage = (
  database: DbFacade,
  villageId: number,
): SuccessorVillage | undefined => {
  return database.selectObject({
    sql: selectSuccessorVillageQuery,
    bind: { $village_id: villageId },
    schema: successorVillageRowSchema,
  });
};

// Guests survive and return home. Troops of the village have no home anymore.
const separateTroops = (
  database: DbFacade,
  createEvents: CreateEvents,
  { tileId, timestamp }: LostVillage,
): ResolverResult => {
  const separatedTroops = database.selectObjects({
    sql: selectTroopsSeparatedByVillageQuery,
    bind: { $tile_id: tileId },
    schema: separatedTroopsRowSchema,
  });

  const affected: ResolverResult = {
    affectedVillageIds: [],
    affectedTileIds: [],
  };

  for (const contingent of separatedTroops) {
    const { homeTileId, homeVillageId, hostVillageId, troops } = contingent;

    if (homeTileId === tileId) {
      // Troops in an oasis are fed from home.
      if (hostVillageId !== null) {
        removeTroopWheatConsumption(
          database,
          troops,
          contingent.tileId,
          timestamp,
        );
      }

      affected.affectedVillageIds.push(hostVillageId);
      affected.affectedTileIds.push(contingent.tileId);
    } else if (homeVillageId !== null) {
      moveTroopWheatConsumption(
        database,
        troops,
        tileId,
        homeTileId,
        timestamp,
      );
      returnStationedTroops(
        createEvents,
        database,
        tileId,
        homeTileId,
        troops,
        timestamp,
      );

      affected.affectedVillageIds.push(homeVillageId);
      affected.affectedTileIds.push(homeTileId);
    }
  }

  database.exec({
    sql: deleteTroopsByVillageTileQuery,
    bind: { $tile_id: tileId },
  });

  return affected;
};

const abandonOases = (
  database: DbFacade,
  createEvents: CreateEvents,
  { villageId, timestamp }: LostVillage,
): number[] => {
  const oasisTileIds = database.selectValues({
    sql: selectOccupiedOasisTileIdsQuery,
    bind: { $village_id: villageId },
    schema: tileIdSchema,
  });

  for (const oasisTileId of oasisTileIds) {
    abandonOasisOfVillage(
      createEvents,
      database,
      villageId,
      oasisTileId,
      timestamp,
    );
  }

  return oasisTileIds;
};

// Merchants that can't unload anywhere bring their resources back.
const refundIncomingResources = (
  database: DbFacade,
  { villageId, tileId, timestamp }: LostVillage,
): ResolverResult => {
  const transfers = database.selectObjects({
    sql: deleteIncomingResourceTransfersQuery,
    bind: { $village_id: villageId, $tile_id: tileId },
    schema: incomingResourceTransferRowSchema,
  });

  for (const { originTileId, wood, clay, iron, wheat } of transfers) {
    addResourceSiteResourcesAt(database, originTileId, timestamp, [
      wood,
      clay,
      iron,
      wheat,
    ]);
  }

  return {
    affectedVillageIds: transfers.map((transfer) => transfer.villageId),
    affectedTileIds: transfers.map(({ originTileId }) => originTileId),
  };
};

const rehomeHero = (
  database: DbFacade,
  { villageId, timestamp }: LostVillage,
  successor: SuccessorVillage,
): void => {
  const isHeroAlive = database.selectValue({
    sql: selectIsHeroOfVillageAliveQuery,
    bind: { $village_id: villageId },
    schema: coercedBooleanSchema,
  });

  // The hero lives elsewhere, or the player doesn't have one.
  if (isHeroAlive === undefined) {
    return;
  }

  relocateHero(database, villageId, successor.villageId, timestamp);

  if (isHeroAlive) {
    addTroops(database, successor.tileId, successor.tileId, { HERO: 1 });
  }

  database.exec({
    sql: moveHeroRevivalQuery,
    bind: {
      $village_id: villageId,
      $successor_village_id: successor.villageId,
    },
  });
};

const deleteVillage = (
  database: DbFacade,
  { villageId, tileId }: LostVillage,
  successor: SuccessorVillage,
): void => {
  const bind = { $village_id: villageId };

  // Units in training are counted as trained once their event is deleted, so
  // this has to happen before the training history is moved.
  database.exec({ sql: deleteVillageEventsQuery, bind });
  database.exec({ sql: deleteInternalVillageReportsQuery, bind });

  for (const sql of moveVillageRecordsQueries) {
    database.exec({
      sql,
      bind: { ...bind, $successor_village_id: successor.villageId },
    });
  }

  for (const sql of [...deleteVillageRecordsQueries, deleteVillageQuery]) {
    database.exec({ sql, bind });
  }

  for (const sql of deleteVillageTileDataQueries) {
    database.exec({ sql, bind: { $tile_id: tileId } });
  }
};

// Takes a village away from its owner. Its resources are left on the tile.
export const removeVillage = (
  database: DbFacade,
  createEvents: CreateEvents,
  villageId: number,
  timestamp: number,
): ResolverResult & { oasisTileIds: number[] } => {
  const tileId = getVillageTileId(database, villageId);
  const village = { villageId, tileId, timestamp };

  const successor = getSuccessorVillage(database, villageId);

  if (!successor) {
    throw new Error('The last village of a player cannot be lost');
  }

  database.exec({
    sql: insertVillageOwnershipHistoryQuery,
    bind: { $village_id: villageId, $lost_at: timestamp },
  });

  const captorVillageIds = removeCaptivesOfVillage(database, tileId);
  const prisoners = releasePrisoners(
    database,
    createEvents,
    villageId,
    timestamp,
  );
  const troops = separateTroops(database, createEvents, village);
  const oasisTileIds = abandonOases(database, createEvents, village);
  const transfers = refundIncomingResources(database, village);

  rehomeHero(database, village, successor);
  deleteVillage(database, village, successor);

  return {
    oasisTileIds,
    affectedVillageIds: [
      successor.villageId,
      ...captorVillageIds,
      ...prisoners.affectedVillageIds,
      ...troops.affectedVillageIds,
      ...transfers.affectedVillageIds,
    ],
    affectedTileIds: [
      successor.tileId,
      ...prisoners.affectedTileIds,
      ...troops.affectedTileIds,
      ...oasisTileIds,
      ...transfers.affectedTileIds,
    ],
  };
};
