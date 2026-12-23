import type {
  VillageOverviewDto,
  VillageTroopCountDto,
} from '@pillage-first/types/dtos/village';

export type TroopLocation = 'all' | 'home' | 'away';

export const getTroopWheatConsumptionAt = (
  { home, away }: VillageOverviewDto['troopWheatConsumption'],
  location: TroopLocation,
) => {
  return { all: home + away, home, away }[location];
};

export const getTroopAmountAt = (
  { atHome, inTransit, stationedAway }: VillageTroopCountDto,
  location: TroopLocation,
) => {
  const away = inTransit + stationedAway;

  return { all: atHome + away, home: atHome, away }[location];
};
