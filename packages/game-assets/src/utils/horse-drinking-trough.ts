import type { Unit } from '@pillage-first/types/models/unit';

type HorseDrinkingTroughBeneficiary = {
  unitId: Unit['id'];
  // Units eat one wheat less in villages where the Trough has this level.
  requiredLevel: number;
};

export const HORSE_DRINKING_TROUGH_BENEFICIARIES = [
  { unitId: 'ROMAN_SCOUT', requiredLevel: 10 },
  { unitId: 'EQUITES_IMPERATORIS', requiredLevel: 15 },
  { unitId: 'EQUITES_CAESARIS', requiredLevel: 20 },
] satisfies HorseDrinkingTroughBeneficiary[];

const requiredLevelByUnitId = new Map<Unit['id'], number>(
  HORSE_DRINKING_TROUGH_BENEFICIARIES.map(({ unitId, requiredLevel }) => [
    unitId,
    requiredLevel,
  ]),
);

export const canBenefitFromHorseDrinkingTrough = (
  unitId: Unit['id'],
): boolean => {
  return requiredLevelByUnitId.has(unitId);
};

export const calculateHorseDrinkingTroughUpkeepReduction = (
  unitId: Unit['id'],
  horseDrinkingTroughLevel: number,
): number => {
  const requiredLevel = requiredLevelByUnitId.get(unitId);

  return requiredLevel !== undefined &&
    horseDrinkingTroughLevel >= requiredLevel
    ? 1
    : 0;
};
