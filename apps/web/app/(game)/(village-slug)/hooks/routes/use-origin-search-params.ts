import { useSearchParams } from 'react-router';
import type { Coordinates } from '@pillage-first/types/models/coordinates';
import { useCurrentVillage } from 'app/(game)/(village-slug)/hooks/current-village/use-current-village';

// Searches start from the current village, unless the URL says otherwise.
export const useOriginSearchParams = (): Coordinates => {
  const [searchParams] = useSearchParams();
  const { currentVillage } = useCurrentVillage();

  const getCoordinate = (axis: keyof Coordinates): number => {
    const coordinate = Number.parseInt(searchParams.get(axis) ?? '', 10);

    return Number.isNaN(coordinate)
      ? currentVillage.coordinates[axis]
      : coordinate;
  };

  return { x: getCoordinate('x'), y: getCoordinate('y') };
};
