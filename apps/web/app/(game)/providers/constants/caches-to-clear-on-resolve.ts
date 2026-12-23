import type { QueryKey } from '@tanstack/react-query';
import type { EventApiNotificationEvent } from '@pillage-first/types/api-events';
import type { GameEventType } from '@pillage-first/types/models/game-event';
import { isAdministrationBuilding } from '@pillage-first/utils/guards/building';
import {
  adventurePointsCacheKey,
  artifactsInVicinityCacheKey,
  breweryCacheKey,
  collectableQuestCountCacheKey,
  culturePointsCacheKey,
  currentVillageCacheKey,
  effectsCacheKey,
  eventsCacheKey,
  factionsCacheKey,
  farmListsCacheKey,
  gatherersHutExpeditionsCacheKey,
  heroCacheKey,
  heroInventoryCacheKey,
  heroLoadoutCacheKey,
  loyaltyCacheKey,
  nearbyTradeOffersCacheKey,
  oasisAnimalFinderCacheKey,
  occupiableOasisInRangeCacheKey,
  questsCacheKey,
  reportListingsCacheKey,
  reputationsCacheKey,
  scheduledBuildingUpgradesCacheKey,
  sentReinforcementsCacheKey,
  tilesCacheKey,
  tileTroopsCacheKey,
  tradeOffersCacheKey,
  tradeRoutesCacheKey,
  trappedTroopsCacheKey,
  trapperCagesCacheKey,
  treasuryArtifactsCacheKey,
  troopMovementsCacheKey,
  unitImprovementCacheKey,
  unitResearchCacheKey,
  villageListingCacheKey,
  villagesOverviewCacheKey,
  villageTroopsCacheKey,
  villageUnitCountCacheKey,
  woundedTroopsCacheKey,
} from 'app/(game)/constants/query-keys';

type HandlerFor<K extends GameEventType> = (
  event: EventApiNotificationEvent<K>,
) => QueryKey[];

type Handlers = {
  [K in GameEventType]: HandlerFor<K>;
};

const getVillageUnitCountQueryKeys = (
  villageIds: EventApiNotificationEvent['affectedVillageIds'],
) => {
  return villageIds.flatMap((villageId) => {
    return villageId === null ? [] : [[villageUnitCountCacheKey, villageId]];
  });
};

type OffensiveMovementType =
  'troopMovementAttack' | 'troopMovementRaid' | 'troopMovementOasisOccupation';

const getBattleQueryKeys = ({
  affectedVillageIds,
  affectedTileIds,
}: EventApiNotificationEvent<OffensiveMovementType>) => {
  return [
    [heroCacheKey],
    [heroInventoryCacheKey],
    [heroLoadoutCacheKey],
    [artifactsInVicinityCacheKey],
    [questsCacheKey],
    [collectableQuestCountCacheKey],
    [currentVillageCacheKey],
    [villagesOverviewCacheKey],
    [reportListingsCacheKey],
    [effectsCacheKey],
    [troopMovementsCacheKey],
    [oasisAnimalFinderCacheKey],
    [reputationsCacheKey],
    [nearbyTradeOffersCacheKey],
    [farmListsCacheKey],
    ...getVillageUnitCountQueryKeys(affectedVillageIds),
    ...affectedVillageIds.flatMap((villageId) => [
      [woundedTroopsCacheKey, villageId],
      [trapperCagesCacheKey, villageId],
      [trappedTroopsCacheKey, villageId],
    ]),
    ...affectedTileIds.flatMap((tileId) => [
      [tileTroopsCacheKey, tileId],
      [villageTroopsCacheKey, tileId],
      [sentReinforcementsCacheKey, tileId],
    ]),
  ];
};

export const cachesToClearOnResolve: Handlers = {
  buildingConstruction: ({ affectedVillageIds }) => {
    return [
      [currentVillageCacheKey],
      [villagesOverviewCacheKey],
      ...affectedVillageIds.flatMap((villageId) => [
        [questsCacheKey, villageId],
        [eventsCacheKey, 'buildingConstruction', villageId],
        [eventsCacheKey, 'buildingLevelChange', villageId],
      ]),
    ];
  },
  buildingLevelChange: ({
    affectedVillageIds,
    affectedTileIds,
    buildingId,
  }) => {
    return [
      [culturePointsCacheKey],
      [currentVillageCacheKey],
      [villagesOverviewCacheKey],
      [effectsCacheKey],
      ...(isAdministrationBuilding(buildingId)
        ? affectedTileIds.map((tileId) => [loyaltyCacheKey, tileId])
        : []),
      ...(buildingId === 'BREWERY' ? [[breweryCacheKey]] : []),
      ...(buildingId === 'TREASURY'
        ? [[treasuryArtifactsCacheKey], [heroInventoryCacheKey]]
        : []),
      ...(buildingId === 'HORSE_DRINKING_TROUGH'
        ? [[sentReinforcementsCacheKey]]
        : []),
      ...(buildingId === 'TRAPPER'
        ? affectedVillageIds.map((villageId) => [
            trapperCagesCacheKey,
            villageId,
          ])
        : []),
      ...affectedVillageIds.flatMap((villageId) => [
        [questsCacheKey, villageId],
        [collectableQuestCountCacheKey, villageId],
        [eventsCacheKey, 'buildingLevelChange', villageId],
        [scheduledBuildingUpgradesCacheKey, villageId],
      ]),
    ];
  },
  buildingDestruction: ({
    affectedVillageIds,
    affectedTileIds,
    buildingId,
  }) => {
    return [
      [culturePointsCacheKey],
      [currentVillageCacheKey],
      [villagesOverviewCacheKey],
      [effectsCacheKey],
      ...(isAdministrationBuilding(buildingId)
        ? affectedTileIds.map((tileId) => [loyaltyCacheKey, tileId])
        : []),
      ...(buildingId === 'BREWERY' ? [[breweryCacheKey]] : []),
      ...(buildingId === 'TREASURY'
        ? [[treasuryArtifactsCacheKey], [heroInventoryCacheKey]]
        : []),
      ...(buildingId === 'HORSE_DRINKING_TROUGH'
        ? [[sentReinforcementsCacheKey]]
        : []),
      ...(buildingId === 'TRAPPER'
        ? affectedVillageIds.map((villageId) => [
            trapperCagesCacheKey,
            villageId,
          ])
        : []),
      ...affectedVillageIds.flatMap((villageId) => [
        [questsCacheKey, villageId],
        [eventsCacheKey, 'buildingDestruction', villageId],
      ]),
    ];
  },
  troopTraining: ({ affectedVillageIds, affectedTileIds }) => {
    return [
      [effectsCacheKey],
      [villagesOverviewCacheKey],
      ...getVillageUnitCountQueryKeys(affectedVillageIds),
      ...affectedTileIds.map((tileId) => [villageTroopsCacheKey, tileId]),
      ...affectedVillageIds.flatMap((villageId) => [
        [eventsCacheKey, 'troopTraining', villageId],
      ]),
    ];
  },
  troopMovementReinforcements: ({ affectedVillageIds, affectedTileIds }) => {
    return [
      [currentVillageCacheKey],
      [villagesOverviewCacheKey],
      [reportListingsCacheKey],
      [effectsCacheKey],
      [troopMovementsCacheKey],
      ...getVillageUnitCountQueryKeys(affectedVillageIds),
      ...affectedTileIds.flatMap((tileId) => [
        [villageTroopsCacheKey, tileId],
        [sentReinforcementsCacheKey, tileId],
      ]),
    ];
  },
  troopMovementRelocation: ({ affectedVillageIds, affectedTileIds }) => {
    return [
      [currentVillageCacheKey],
      [villagesOverviewCacheKey],
      [reportListingsCacheKey],
      [effectsCacheKey],
      [troopMovementsCacheKey],
      ...getVillageUnitCountQueryKeys(affectedVillageIds),
      ...affectedTileIds.map((tileId) => [villageTroopsCacheKey, tileId]),
    ];
  },
  troopMovementReturn: ({ affectedVillageIds, affectedTileIds }) => {
    return [
      [heroCacheKey],
      [currentVillageCacheKey],
      [villagesOverviewCacheKey],
      [troopMovementsCacheKey],
      ...getVillageUnitCountQueryKeys(affectedVillageIds),
      ...affectedTileIds.flatMap((tileId) => [
        [villageTroopsCacheKey, tileId],
        [sentReinforcementsCacheKey, tileId],
      ]),
    ];
  },
  troopMovementFindNewVillage: ({ affectedVillageIds }) => {
    return [
      [culturePointsCacheKey],
      [currentVillageCacheKey],
      [villagesOverviewCacheKey],
      [villageListingCacheKey],
      [tilesCacheKey],
      [effectsCacheKey],
      [troopMovementsCacheKey],
      ...getVillageUnitCountQueryKeys(affectedVillageIds),
    ];
  },
  oasisRepopulation: ({ affectedTileIds }) => [
    [oasisAnimalFinderCacheKey],
    ...affectedTileIds.map((tileId) => [tileTroopsCacheKey, tileId]),
  ],
  troopMovementAttack: (event) => {
    return [
      ...getBattleQueryKeys(event),
      [loyaltyCacheKey],
      [tilesCacheKey],
      [occupiableOasisInRangeCacheKey],
      // Buildings can be destroyed and whole villages can be lost or conquered.
      [culturePointsCacheKey],
      [breweryCacheKey],
      [treasuryArtifactsCacheKey],
      [eventsCacheKey],
      [scheduledBuildingUpgradesCacheKey],
      [villageListingCacheKey],
      [factionsCacheKey],
      [tradeRoutesCacheKey],
      [tradeOffersCacheKey],
    ];
  },
  troopMovementRaid: getBattleQueryKeys,
  troopMovementOasisOccupation: (event) => {
    return [
      ...getBattleQueryKeys(event),
      [tilesCacheKey],
      [occupiableOasisInRangeCacheKey],
    ];
  },
  troopMovementAdventure: () => {
    return [
      [heroCacheKey],
      [adventurePointsCacheKey],
      [heroInventoryCacheKey],
      [reportListingsCacheKey],
      [effectsCacheKey],
      [villagesOverviewCacheKey],
      [troopMovementsCacheKey],
      [questsCacheKey],
      [collectableQuestCountCacheKey],
    ];
  },
  unitResearch: ({ affectedVillageIds }) => {
    return [
      ...affectedVillageIds.flatMap((villageId) => [
        [unitResearchCacheKey, villageId],
        [eventsCacheKey, 'unitResearch', villageId],
      ]),
    ];
  },
  unitImprovement: () => {
    return [[unitImprovementCacheKey], [eventsCacheKey, 'unitImprovement']];
  },
  artifactActivation: () => {
    return [
      [treasuryArtifactsCacheKey],
      [currentVillageCacheKey],
      [villagesOverviewCacheKey],
      [effectsCacheKey],
    ];
  },
  animalCageProduction: ({ affectedVillageIds }) => {
    return [
      [heroInventoryCacheKey],
      ...affectedVillageIds.flatMap((villageId) => [
        [eventsCacheKey, 'animalCageProduction', villageId],
      ]),
    ];
  },
  trapperCageProduction: ({ affectedVillageIds }) => {
    return [
      ...affectedVillageIds.flatMap((villageId) => [
        [trapperCagesCacheKey, villageId],
        [eventsCacheKey, 'trapperCageProduction', villageId],
      ]),
    ];
  },
  huntersLodgeHunt: ({ affectedVillageIds, affectedTileIds }) => {
    return [
      [questsCacheKey],
      [collectableQuestCountCacheKey],
      [currentVillageCacheKey],
      [villagesOverviewCacheKey],
      [reportListingsCacheKey],
      ...affectedTileIds.map((tileId) => [villageTroopsCacheKey, tileId]),
      ...affectedVillageIds.flatMap((villageId) => [
        [eventsCacheKey, 'huntersLodgeHunt', villageId],
      ]),
    ];
  },
  heroRevival: ({ affectedVillageIds, affectedTileIds }) => {
    return [
      [heroCacheKey],
      [effectsCacheKey],
      [villagesOverviewCacheKey],
      ...affectedTileIds.map((tileId) => [villageTroopsCacheKey, tileId]),
      ...affectedVillageIds.flatMap((villageId) => [
        [eventsCacheKey, 'heroRevival', villageId],
      ]),
    ];
  },
  gatherersHutGatheringTrip: ({ affectedVillageIds, affectedTileIds }) => {
    return [
      [questsCacheKey],
      [collectableQuestCountCacheKey],
      [currentVillageCacheKey],
      [villagesOverviewCacheKey],
      [reportListingsCacheKey],
      ...getVillageUnitCountQueryKeys(affectedVillageIds),
      ...affectedTileIds.map((tileId) => [villageTroopsCacheKey, tileId]),
      ...affectedVillageIds.flatMap((villageId) => [
        [eventsCacheKey, 'gatherersHutGatheringTrip', villageId],
        [gatherersHutExpeditionsCacheKey, villageId],
      ]),
    ];
  },
  resourceTransfer: ({ affectedVillageIds }) => {
    return [
      [currentVillageCacheKey],
      [villagesOverviewCacheKey],
      [reportListingsCacheKey],
      [reputationsCacheKey],
      ...affectedVillageIds.flatMap((villageId) => [
        [eventsCacheKey, 'resourceTransfer', villageId],
      ]),
    ];
  },
  tradeRoute: ({ affectedVillageIds }) => {
    return [
      [currentVillageCacheKey],
      [villagesOverviewCacheKey],
      [reportListingsCacheKey],
      ...affectedVillageIds.flatMap((villageId) => [
        [eventsCacheKey, 'resourceTransfer', villageId],
        [tradeRoutesCacheKey, villageId],
        [eventsCacheKey, 'tradeRoute', villageId],
      ]),
    ];
  },
  npcActivity: ({ affectedVillageIds, affectedTileIds }) => {
    // Most of the time NPC players don't do anything that concerns the player.
    if (affectedVillageIds.length === 0) {
      return [];
    }

    return [
      [currentVillageCacheKey],
      [villagesOverviewCacheKey],
      [effectsCacheKey],
      [troopMovementsCacheKey],
      ...getVillageUnitCountQueryKeys(affectedVillageIds),
      ...affectedTileIds.map((tileId) => [villageTroopsCacheKey, tileId]),
      ...affectedVillageIds.flatMap((villageId) => [
        [eventsCacheKey, 'resourceTransfer', villageId],
        [tradeOffersCacheKey, villageId],
      ]),
    ];
  },
  npcRecovery: () => [],
};
