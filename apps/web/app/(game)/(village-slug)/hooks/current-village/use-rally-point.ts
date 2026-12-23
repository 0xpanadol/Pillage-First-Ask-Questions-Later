import type { BuildingField } from '@pillage-first/types/models/building-field';
import { useCurrentVillage } from 'app/(game)/(village-slug)/hooks/current-village/use-current-village';

// Troops can only leave the village while its Rally Point stands.
export const useRallyPoint = (): BuildingField | undefined => {
  const { currentVillage } = useCurrentVillage();

  return currentVillage.buildingFields.find(
    ({ buildingId, level }) => buildingId === 'RALLY_POINT' && level > 0,
  );
};
