import { PLAYER_ID } from '@pillage-first/game-assets/player';
import { tileIdSchema } from '@pillage-first/types/models/tile';
import type { DbFacade } from '@pillage-first/utils/facades/database';
import { canCatapultsHitBuilding } from '@pillage-first/utils/game/combat';
import type { CreateEvents, ResolverResult } from '../http/events/resolver';
import { selectVillageBuildingFieldsQuery } from '../queries/siege-queries';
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
  moveWorldItemsToNeighbouringVillageQuery,
  selectIsHeroOfVillageAliveQuery,
  selectOccupiedOasisTileIdsQuery,
  selectSuccessorVillageQuery,
  selectTroopsSeparatedByVillageQuery,
} from '../queries/village-destruction-queries';
import { relocateHero } from './hero';
import { abandonOasisOfVillage } from './oasis';
import {
  moveTroopWheatConsumption,
  removeTroopWheatConsumption,
  returnStationedTroops,
} from './reinforcements';
import { addResourceSiteResourcesAt } from './resource-site';
import { addTroops } from './troops';
import { getVillageTileId } from './village';
import { siegeBuildingFieldRowSchema } from './zod/battle-schemas';
import { coercedBooleanSchema } from './zod/primitive-schemas';
import {
  incomingResourceTransferRowSchema,
  separatedTroopsRowSchema,
  successorVillageRowSchema,
} from './zod/village-destruction-schemas';

type DoomedVillage = {
  villageId: number;
  tileId: number;
  timestamp: number;
};

type SuccessorVillage = Pick<DoomedVillage, 'villageId' | 'tileId'>;

const getSuccessorVillage = (
  database: DbFacade,
  villageId: number,
): SuccessorVillage | undefined => {
  return database.selectObject({
    sql: selectSuccessorVillageQuery,
    bind: { $village_id: villageId },
    schema: successorVillageRowSchema,
  });
};

// A village falls once nothing is left for catapults to hit, unless it's the
// last one its player has.
export const isVillageDestroyed = (
  database: DbFacade,
  villageId: number,
): boolean => {
  const buildingFields = database.selectObjects({
    sql: selectVillageBuildingFieldsQuery,
    bind: { $village_id: villageId },
    schema: siegeBuildingFieldRowSchema,
  });
  const isAnythingStanding = buildingFields.some(({ buildingId, level }) => {
    return level > 0 && canCatapultsHitBuilding(buildingId);
  });

  return (
    !isAnythingStanding &&
    getSuccessorVillage(database, villageId) !== undefined
  );
};

// Guests survive and return home. Troops of the village have no home anymore.
const separateTroops = (
  database: DbFacade,
  createEvents: CreateEvents,
  { tileId, timestamp }: DoomedVillage,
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
  { villageId, timestamp }: DoomedVillage,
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
  { villageId, tileId, timestamp }: DoomedVillage,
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
  { villageId, timestamp }: DoomedVillage,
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
  { villageId, tileId }: DoomedVillage,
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

export const destroyVillage = (
  database: DbFacade,
  createEvents: CreateEvents,
  villageId: number,
  timestamp: number,
): ResolverResult => {
  const tileId = getVillageTileId(database, villageId);
  const village = { villageId, tileId, timestamp };

  const successor = getSuccessorVillage(database, villageId);

  if (!successor) {
    throw new Error('The last village of a player cannot be destroyed');
  }

  database.exec({
    sql: insertVillageOwnershipHistoryQuery,
    bind: { $village_id: villageId, $lost_at: timestamp },
  });

  const troops = separateTroops(database, createEvents, village);
  const oasisTileIds = abandonOases(database, createEvents, village);
  const transfers = refundIncomingResources(database, village);

  rehomeHero(database, village, successor);

  database.exec({
    sql: moveWorldItemsToNeighbouringVillageQuery,
    bind: { $tile_id: tileId, $player_id: PLAYER_ID },
  });

  deleteVillage(database, village, successor);

  return {
    affectedVillageIds: [
      successor.villageId,
      ...troops.affectedVillageIds,
      ...transfers.affectedVillageIds,
    ],
    affectedTileIds: [
      successor.tileId,
      ...troops.affectedTileIds,
      ...oasisTileIds,
      ...transfers.affectedTileIds,
    ],
  };
};
