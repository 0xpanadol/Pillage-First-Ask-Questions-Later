import type { AdministratorUnit, Unit } from '@pillage-first/types/models/unit';

// Large celebrations help administrators abroad and protect villages at home.
const largeCelebrationLoyaltyBonus = 5;

export const isAdministrator = (unit: Unit): unit is AdministratorUnit => {
  return unit.tier === 'administration';
};

export const getLoyaltyReductionRange = (
  { loyaltyReduction: [min, max] }: AdministratorUnit,
  isAttackerCelebrating: boolean,
  isDefenderCelebrating: boolean,
): [min: number, max: number] => {
  return [
    isDefenderCelebrating ? min - largeCelebrationLoyaltyBonus : min,
    isAttackerCelebrating ? max + largeCelebrationLoyaltyBonus : max,
  ];
};
