import type { Tile } from '@pillage-first/types/models/tile';
import { getOasisSlotCount } from '@pillage-first/utils/game/oasis';
import { useCurrentVillage } from 'app/(game)/(village-slug)/hooks/current-village/use-current-village';
import { useMe } from 'app/(game)/(village-slug)/hooks/use-me';
import { useOccupiableOasisInRange } from 'app/(game)/(village-slug)/hooks/use-occupiable-oasis-in-range';
import { useVillageTroops } from 'app/(game)/(village-slug)/hooks/use-village-troops';

export type OasisOccupationObstacle =
  'out-of-reach' | 'own-oasis' | 'no-free-slot' | 'hero-away';

export const useOasisOccupation = () => {
  const { currentVillage } = useCurrentVillage();
  const { player: me } = useMe();
  const { occupiableOasisInRange } = useOccupiableOasisInRange();
  const { getDeployableTroops } = useVillageTroops();

  const herosMansionLevel =
    currentVillage.buildingFields.find(
      ({ buildingId }) => buildingId === 'HEROS_MANSION',
    )?.level ?? 0;

  const occupiedOases = occupiableOasisInRange.filter(
    ({ village }) => village?.id === currentVillage.id,
  );

  const hasFreeSlot =
    occupiedOases.length < getOasisSlotCount(herosMansionLevel);
  const isHeroHome = getDeployableTroops().some(
    ({ unitId }) => unitId === 'HERO',
  );

  const getOccupationObstacle = (
    oasisTileId: Tile['id'],
  ): OasisOccupationObstacle | null => {
    const occupiableOasis = occupiableOasisInRange.find(
      ({ oasis }) => oasis.id === oasisTileId,
    );

    if (!occupiableOasis) {
      return 'out-of-reach';
    }

    if (occupiableOasis.player?.id === me.id) {
      return 'own-oasis';
    }

    if (!hasFreeSlot) {
      return 'no-free-slot';
    }

    return isHeroHome ? null : 'hero-away';
  };

  return {
    getOccupationObstacle,
    herosMansionLevel,
    occupiableOasisInRange,
    occupiedOases,
  };
};
