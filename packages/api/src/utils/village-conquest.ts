import { PLAYER_ID } from '@pillage-first/game-assets/player';
import { getBuildingDefinition } from '@pillage-first/game-assets/utils/buildings';
import { getWallBuildingId } from '@pillage-first/game-assets/village';
import type { Tribe } from '@pillage-first/types/models/tribe';
import type { TroopAmounts } from '@pillage-first/types/models/troop';
import type { DbFacade } from '@pillage-first/utils/facades/database';
import { isBuildingAvailableToTribe } from '@pillage-first/utils/game/building-requirements';
import type { CreateEvents, ResolverResult } from '../http/events/resolver';
import { selectConqueredVillageQuery } from '../queries/conquest-queries';
import { selectVillageBuildingFieldsQuery } from '../queries/village-queries';
import type { OffensiveMovement } from './combat';
import { updatePlayerCulturePointsAt } from './culture-points';
import { lowerLoyalty } from './loyalty';
import { occupyOasisForVillage } from './oasis';
import { moveTroopWheatConsumption } from './reinforcements';
import { updateResourceSiteResourcesAt } from './resource-site';
import { changeTrapperCageAmount, getTrapperCageStats } from './trapper';
import { addTroops } from './troops';
import { getVillagePlayerId } from './village';
import {
  createVillage,
  getVillageFoundation,
  insertVillageQuests,
} from './village-creation';
import { removeVillage } from './village-removal';
import {
  type VillageBuildingField,
  villageBuildingFieldRowSchema,
} from './zod/building-schemas';
import { conqueredVillageRowSchema } from './zod/conquest-schemas';

const WALL_FIELD_ID = 40;

// Another tribe has no use for buildings only its predecessor can maintain.
const adoptBuildingFields = (
  buildingFields: VillageBuildingField[],
  previousTribe: Tribe,
  tribe: Tribe,
): VillageBuildingField[] => {
  if (tribe === previousTribe) {
    return buildingFields;
  }

  return [
    ...buildingFields.filter(({ fieldId, buildingId }) => {
      return (
        fieldId !== WALL_FIELD_ID &&
        isBuildingAvailableToTribe(getBuildingDefinition(buildingId), tribe)
      );
    }),
    { fieldId: WALL_FIELD_ID, buildingId: getWallBuildingId(tribe), level: 0 },
  ];
};

// Nothing the previous owner started in the village concerns the new one, so
// it's founded again with the buildings, resources and oases that are left. The
// army that conquered it stays to protect it.
export const conquerVillage = (
  database: DbFacade,
  createEvents: CreateEvents,
  {
    villageId: originVillageId,
    originTileId,
    targetTileId: tileId,
    resolvesAt: timestamp,
  }: OffensiveMovement,
  villageId: number,
  army: TroopAmounts,
): ResolverResult => {
  const {
    name,
    playerId: previousPlayerId,
    tribe: previousTribe,
  } = database.selectObject({
    sql: selectConqueredVillageQuery,
    bind: { $village_id: villageId },
    schema: conqueredVillageRowSchema,
  })!;
  const buildingFields = database.selectObjects({
    sql: selectVillageBuildingFieldsQuery,
    bind: { $village_id: villageId },
    schema: villageBuildingFieldRowSchema,
  });

  const { total: trapperCageAmount } = getTrapperCageStats(database, villageId);

  const playerId = getVillagePlayerId(database, originVillageId);
  const foundation = getVillageFoundation(database, tileId, playerId);

  updatePlayerCulturePointsAt(database, timestamp, previousPlayerId);
  updatePlayerCulturePointsAt(database, timestamp, playerId);
  updateResourceSiteResourcesAt(database, tileId, timestamp);

  const { oasisTileIds, affectedVillageIds, affectedTileIds } = removeVillage(
    database,
    createEvents,
    villageId,
    timestamp,
  );

  const conqueredVillage = {
    ...foundation,
    playerId,
    tileId,
    name,
    buildingFields: adoptBuildingFields(
      buildingFields,
      previousTribe,
      foundation.tribe,
    ),
    timestamp,
  };
  const conqueredVillageId = createVillage(database, conqueredVillage);

  // Only Gauls know what to do with cages.
  if (foundation.tribe === previousTribe) {
    changeTrapperCageAmount(database, conqueredVillageId, trapperCageAmount);
  }

  if (playerId === PLAYER_ID) {
    insertVillageQuests(database, conqueredVillageId, conqueredVillage, {
      areFulfilledQuestsRewarded: false,
    });
  }

  for (const oasisTileId of oasisTileIds) {
    occupyOasisForVillage(database, conqueredVillageId, oasisTileId, timestamp);
  }

  lowerLoyalty(database, tileId, 100, timestamp);

  addTroops(database, tileId, originTileId, army);
  moveTroopWheatConsumption(database, army, originTileId, tileId, timestamp);

  return {
    affectedVillageIds: [conqueredVillageId, ...affectedVillageIds],
    affectedTileIds,
  };
};
