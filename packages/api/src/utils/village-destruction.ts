import { PLAYER_ID } from '@pillage-first/game-assets/player';
import type { DbFacade } from '@pillage-first/utils/facades/database';
import { canCatapultsHitBuilding } from '@pillage-first/utils/game/combat';
import type { CreateEvents, ResolverResult } from '../http/events/resolver';
import { selectVillageBuildingFieldsQuery } from '../queries/village-queries';
import {
  deleteResourceSiteQuery,
  moveWorldItemsToNeighbouringVillageQuery,
} from '../queries/village-removal-queries';
import { getVillageTileId } from './village';
import { getSuccessorVillage, removeVillage } from './village-removal';
import { villageBuildingFieldRowSchema } from './zod/building-schemas';

// A village falls once nothing is left for catapults to hit, unless it's the
// last one its player has.
export const isVillageDestroyed = (
  database: DbFacade,
  villageId: number,
): boolean => {
  const buildingFields = database.selectObjects({
    sql: selectVillageBuildingFieldsQuery,
    bind: { $village_id: villageId },
    schema: villageBuildingFieldRowSchema,
  });
  const isAnythingStanding = buildingFields.some(({ buildingId, level }) => {
    return level > 0 && canCatapultsHitBuilding(buildingId);
  });

  return (
    !isAnythingStanding &&
    getSuccessorVillage(database, villageId) !== undefined
  );
};

export const destroyVillage = (
  database: DbFacade,
  createEvents: CreateEvents,
  villageId: number,
  timestamp: number,
): ResolverResult => {
  const tileId = getVillageTileId(database, villageId);

  const { affectedVillageIds, affectedTileIds } = removeVillage(
    database,
    createEvents,
    villageId,
    timestamp,
  );

  database.exec({
    sql: moveWorldItemsToNeighbouringVillageQuery,
    bind: { $tile_id: tileId, $player_id: PLAYER_ID },
  });

  database.exec({
    sql: deleteResourceSiteQuery,
    bind: { $tile_id: tileId },
  });

  return { affectedVillageIds, affectedTileIds };
};
