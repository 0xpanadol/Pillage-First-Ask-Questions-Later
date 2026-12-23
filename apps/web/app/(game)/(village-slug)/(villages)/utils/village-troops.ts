import type { VillageTroopCountDto } from '@pillage-first/types/dtos/village';

export type TroopLocation = 'all' | 'home' | 'away';

export const getTroopAmountAt = (
  { atHome, inTransit, stationedAway }: VillageTroopCountDto,
  location: TroopLocation,
) => {
  const away = inTransit + stationedAway;

  return {
    all: atHome + away,
    home: atHome,
    away,
  }[location];
};
