import { getBuildingDefinition } from '@pillage-first/game-assets/utils/buildings';
import { calculateHospitalizedAmount } from '@pillage-first/game-assets/utils/hospital';
import type { Building } from '@pillage-first/types/models/building';
import {
  PLAYABLE_TRIBES,
  type PlayableTribe,
} from '@pillage-first/types/models/tribe';
import type { Unit } from '@pillage-first/types/models/unit';

// Units of other tribes can only be met in battle.
export const isTrainableUnit = ({ tribe }: Unit): boolean => {
  return PLAYABLE_TRIBES.includes(tribe as PlayableTribe);
};

export const getHealingBuildingId = (unit: Unit): Building['id'] | null => {
  if (calculateHospitalizedAmount(unit, 100, 'HOSPITAL') === 0) {
    return null;
  }

  return unit.tribe === 'spartans' ? 'ASCLEPEION' : 'HOSPITAL';
};

export const calculateTrainingDuration = (
  { baseRecruitmentDuration }: Unit,
  buildingId: Building['id'],
  level: number,
): number => {
  const [{ valuesPerLevel }] =
    getBuildingDefinition(buildingId).effects('romans');

  return Math.trunc(baseRecruitmentDuration * valuesPerLevel[level]);
};
