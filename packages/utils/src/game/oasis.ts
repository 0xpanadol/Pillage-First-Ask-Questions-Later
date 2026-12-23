export const oasisOccupationRadius = 3;

// Levels of the Hero's Mansion that let a village occupy another oasis.
export const oasisSlotHerosMansionLevels = [10, 15, 20] as const;

export const getOasisSlotCount = (herosMansionLevel: number): number => {
  return oasisSlotHerosMansionLevels.filter(
    (level) => herosMansionLevel >= level,
  ).length;
};

// The more oases a village occupies, the easier it is to take one of them.
export const calculateOasisLoyaltyReduction = (
  occupiedOasisCount: number,
): number => {
  return Math.ceil(
    100 / (oasisSlotHerosMansionLevels.length + 1 - occupiedOasisCount),
  );
};
