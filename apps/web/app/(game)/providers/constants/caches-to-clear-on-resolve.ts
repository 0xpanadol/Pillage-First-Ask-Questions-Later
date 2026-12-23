import type { QueryKey } from '@tanstack/react-query';
import type { EventApiNotificationEvent } from '@pillage-first/types/api-events';
import type { GameEventType } from '@pillage-first/types/models/game-event';
import {
  adventurePointsCacheKey,
  artifactsInVicinityCacheKey,
  collectableQuestCountCacheKey,
  culturePointsCacheKey,
  currentVillageCacheKey,
  effectsCacheKey,
  eventsCacheKey,
  farmListsCacheKey,
  gatherersHutExpeditionsCacheKey,
  heroCacheKey,
  heroInventoryCacheKey,
  heroLoadoutCacheKey,
  loyaltyCacheKey,
  oasisAnimalFinderCacheKey,
  occupiableOasisInRangeCacheKey,
  questsCacheKey,
  reportListingsCacheKey,
  scheduledBuildingUpgradesCacheKey,
  sentReinforcementsCacheKey,
  tilesCacheKey,
  tileTroopsCacheKey,
  tradeRoutesCacheKey,
  trapperCagesCacheKey,
  troopMovementsCacheKey,
  unitImprovementCacheKey,
  unitResearchCacheKey,
  villageListingCacheKey,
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

const getBattleQueryKeys = ({
  affectedVillageIds,
  affectedTileIds,
}: EventApiNotificationEvent<'troopMovementAttack' | 'troopMovementRaid'>) => {
  return [
    [heroCacheKey],
    [heroInventoryCacheKey],
    [heroLoadoutCacheKey],
    [artifactsInVicinityCacheKey],
    [questsCacheKey],
    [collectableQuestCountCacheKey],
    [currentVillageCacheKey],
    [reportListingsCacheKey],
    [effectsCacheKey],
    [troopMovementsCacheKey],
    [oasisAnimalFinderCacheKey],
    ...getVillageUnitCountQueryKeys(affectedVillageIds),
    ...affectedVillageIds.map((villageId) => [
      woundedTroopsCacheKey,
      villageId,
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
      [effectsCacheKey],
      ...(buildingId === 'RESIDENCE'
        ? affectedTileIds.map((tileId) => [loyaltyCacheKey, tileId])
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
      [effectsCacheKey],
      ...(buildingId === 'RESIDENCE'
        ? affectedTileIds.map((tileId) => [loyaltyCacheKey, tileId])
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
      // Buildings and whole villages can be destroyed.
      [culturePointsCacheKey],
      [eventsCacheKey],
      [scheduledBuildingUpgradesCacheKey],
      [villageListingCacheKey],
      [tradeRoutesCacheKey],
      [farmListsCacheKey],
    ];
  },
  troopMovementRaid: getBattleQueryKeys,
  troopMovementOasisOccupation: ({ affectedVillageIds }) => {
    return [
      [heroCacheKey],
      [reportListingsCacheKey],
      [tilesCacheKey],
      [currentVillageCacheKey],
      [effectsCacheKey],
      [troopMovementsCacheKey],
      ...getVillageUnitCountQueryKeys(affectedVillageIds),
    ];
  },
  troopMovementAdventure: () => {
    return [
      [heroCacheKey],
      [adventurePointsCacheKey],
      [heroInventoryCacheKey],
      [reportListingsCacheKey],
      [effectsCacheKey],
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
      [reportListingsCacheKey],
      ...affectedVillageIds.flatMap((villageId) => [
        [eventsCacheKey, 'resourceTransfer', villageId],
      ]),
    ];
  },
  tradeRoute: ({ affectedVillageIds }) => {
    return [
      [currentVillageCacheKey],
      [reportListingsCacheKey],
      ...affectedVillageIds.flatMap((villageId) => [
        [eventsCacheKey, 'resourceTransfer', villageId],
        [tradeRoutesCacheKey, villageId],
        [eventsCacheKey, 'tradeRoute', villageId],
      ]),
    ];
  },
};
