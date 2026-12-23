import { calculateSmithyImprovedUnitValue } from '@pillage-first/game-assets/utils/units';
import type { Unit } from '@pillage-first/types/models/unit';

// Scouts only fight each other, and they do it with values of their own.
const scoutingAttack = 35;
const scoutingDefence = 20;

export type ScoutingTroop = {
  definition: Unit;
  amount: number;
  smithyImprovementLevel: number;
};

// Some animals share the scout tier, but they can't scout.
export const isScout = ({ tier, tribe }: Unit): boolean => {
  return tier === 'scout' && tribe !== 'nature';
};

const calculateScoutingStrength = (
  troops: readonly ScoutingTroop[],
  baseValue: number,
): number => {
  let strength = 0;

  for (const { definition, amount, smithyImprovementLevel } of troops) {
    if (!isScout(definition)) {
      continue;
    }

    strength +=
      amount *
      calculateSmithyImprovedUnitValue({
        baseValue,
        level: smithyImprovementLevel,
        upkeep: definition.unitWheatConsumption,
      });
  }

  return strength;
};

// Share of attacking scouts that are caught. Defending scouts are never lost.
export const calculateScoutingLossRate = (
  attackingTroops: readonly ScoutingTroop[],
  defendingTroops: readonly ScoutingTroop[],
): number => {
  const attack = calculateScoutingStrength(attackingTroops, scoutingAttack);
  const defence = calculateScoutingStrength(defendingTroops, scoutingDefence);

  if (defence === 0) {
    return 0;
  }

  return Math.min(1, (defence / attack) ** 1.5);
};
