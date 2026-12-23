import { useMemo } from 'react';
import type { Tile } from '@pillage-first/types/models/tile';
import { calculateTravelDuration } from '@pillage-first/utils/game/troop-movement-duration';
import { useCurrentVillage } from 'app/(game)/(village-slug)/hooks/current-village/use-current-village';
import { useEffects } from 'app/(game)/(village-slug)/hooks/use-effects';
import { useHero } from 'app/(game)/(village-slug)/hooks/use-hero';
import { useServer } from 'app/(game)/(village-slug)/hooks/use-server';
import type { BaseTroopFormValues } from '../utils/schema';
import { getSelectedTroopAmounts } from '../utils/troop-form';

export const useTravelDuration = (
  { target, units }: BaseTroopFormValues,
  originTileId?: Tile['id'],
): number => {
  const { currentVillage } = useCurrentVillage();
  const { effects } = useEffects();
  const {
    hero: {
      stats: { speed, mountedArmySpeedBonus },
    },
  } = useHero();
  const { mapSize } = useServer();

  const resolvedOriginTileId = originTileId ?? currentVillage.tileId;

  return useMemo(() => {
    return calculateTravelDuration({
      originTileId: resolvedOriginTileId,
      targetTileId: target.tileId,
      mapSize,
      troops: getSelectedTroopAmounts(units),
      effects,
      hero: { speed, mountedArmySpeedBonus },
    });
  }, [
    target.tileId,
    speed,
    mountedArmySpeedBonus,
    mapSize,
    resolvedOriginTileId,
    units,
    effects,
  ]);
};
