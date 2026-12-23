import { useCurrentVillage } from 'app/(game)/(village-slug)/hooks/current-village/use-current-village';

export const useHorseDrinkingTroughLevel = (): number => {
  const { currentVillage } = useCurrentVillage();

  const horseDrinkingTrough = currentVillage.buildingFields.find(
    ({ buildingId }) => buildingId === 'HORSE_DRINKING_TROUGH',
  );

  return horseDrinkingTrough?.level ?? 0;
};
