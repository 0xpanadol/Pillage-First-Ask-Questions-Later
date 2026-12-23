import {
  type CalculatedCumulativeEffect,
  calculateBuildingEffectValues,
} from '@pillage-first/game-assets/utils/buildings';
import type { Building } from '@pillage-first/types/models/building';
import type { Tribe } from '@pillage-first/types/models/tribe';
import { isAdministrationBuilding } from '../guards/building-guards';
import { getBuildingTribe } from './building-requirements';
import { getBuildingDefence } from './combat';

const calculateWallBenefits = (
  { id, maxLevel, buildingRequirements }: Building,
  level: number,
): CalculatedCumulativeEffect[] => {
  const tribe = getBuildingTribe({ buildingRequirements });

  if (!id.endsWith('_WALL') || tribe === null) {
    return [];
  }

  const current = getBuildingDefence(tribe, level, 0);
  const next = getBuildingDefence(tribe, Math.min(level + 1, maxLevel), 0);

  return [
    {
      effectId: 'defence',
      type: 'base',
      currentLevelValue: current.flatDefence,
      nextLevelValue: next.flatDefence,
      areEffectValuesRising: true,
    },
    {
      effectId: 'defenceBonus',
      type: 'bonus',
      currentLevelValue: current.wallMultiplier,
      nextLevelValue: next.wallMultiplier,
      areEffectValuesRising: true,
    },
  ];
};

const calculateAdministrationBuildingBenefits = (
  { id, maxLevel }: Building,
  level: number,
): CalculatedCumulativeEffect[] => {
  if (!isAdministrationBuilding(id)) {
    return [];
  }

  // Without a wall, the defence is the same for all tribes.
  const calculateDefence = (residenceLevel: number) =>
    getBuildingDefence('nature', 0, residenceLevel).flatDefence;

  return [
    {
      effectId: 'defence',
      type: 'base',
      currentLevelValue: calculateDefence(level),
      nextLevelValue: calculateDefence(Math.min(level + 1, maxLevel)),
      areEffectValuesRising: true,
    },
  ];
};

// Walls and administration buildings defend their village without an effect.
export const calculateBuildingBenefits = (
  building: Building,
  level: number,
  tribe: Tribe,
): CalculatedCumulativeEffect[] => {
  return [
    ...calculateBuildingEffectValues(building, level, tribe),
    ...calculateWallBenefits(building, level),
    ...calculateAdministrationBuildingBenefits(building, level),
  ];
};
