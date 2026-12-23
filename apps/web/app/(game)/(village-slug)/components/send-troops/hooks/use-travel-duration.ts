import { useMemo } from 'react';
import { calculateHeroEquipmentBonuses } from '@pillage-first/game-assets/utils/hero';
import { getItemDefinition } from '@pillage-first/game-assets/utils/items';
import type { Tile } from '@pillage-first/types/models/tile';
import { calculateTravelDuration } from '@pillage-first/utils/game/troop-movement-duration';
import { useCurrentVillage } from 'app/(game)/(village-slug)/hooks/current-village/use-current-village';
import { useEffects } from 'app/(game)/(village-slug)/hooks/use-effects';
import { useHero } from 'app/(game)/(village-slug)/hooks/use-hero';
import { useHeroLoadout } from 'app/(game)/(village-slug)/hooks/use-hero-loadout';
import { usePlayerVillageListing } from 'app/(game)/(village-slug)/hooks/use-player-village-listing';
import { useServer } from 'app/(game)/(village-slug)/hooks/use-server';
import { useTribe } from 'app/(game)/(village-slug)/hooks/use-tribe';
import type { BaseTroopFormValues } from '../utils/schema';
import { getSelectedTroopAmounts } from '../utils/troop-form';

type UseTravelDurationOptions = {
  originTileId?: Tile['id'];
  isReturning?: boolean;
};

export const useTravelDuration = (
  { target, units }: BaseTroopFormValues,
  { originTileId, isReturning = false }: UseTravelDurationOptions = {},
): number => {
  const tribe = useTribe();
  const { currentVillage } = useCurrentVillage();
  const { playerVillages } = usePlayerVillageListing();
  const { effects } = useEffects();
  const {
    hero: {
      stats: { speed, mountedArmySpeedBonus },
    },
  } = useHero();
  const { heroLoadout } = useHeroLoadout();
  const { mapSize } = useServer();

  const startTileId = originTileId ?? currentVillage.tileId;

  return useMemo(() => {
    const equipmentBonuses = calculateHeroEquipmentBonuses(
      tribe,
      heroLoadout.map(({ itemId }) => getItemDefinition(itemId)),
    );
    const isOwnVillage = (tileId: Tile['id']) => {
      return playerVillages.some((village) => village.tileId === tileId);
    };

    return calculateTravelDuration({
      // Troops are as fast on their way home as they were when they left it.
      originTileId: isReturning ? target.tileId : startTileId,
      targetTileId: isReturning ? startTileId : target.tileId,
      mapSize,
      troops: getSelectedTroopAmounts(units),
      effects,
      isReturning,
      isBetweenOwnVillages:
        startTileId !== target.tileId &&
        isOwnVillage(startTileId) &&
        isOwnVillage(target.tileId),
      hero: { ...equipmentBonuses, speed, mountedArmySpeedBonus },
    });
  }, [
    tribe,
    heroLoadout,
    playerVillages,
    target.tileId,
    speed,
    mountedArmySpeedBonus,
    mapSize,
    startTileId,
    isReturning,
    units,
    effects,
  ]);
};
