import type { Building } from '@pillage-first/types/models/building';
import type { Unit } from '@pillage-first/types/models/unit';

const hospitalizedLossPercentages = {
  HOSPITAL: 40,
  ASCLEPEION: 60,
} as const satisfies Partial<Record<Building['id'], number>>;

type HospitalBuildingId = keyof typeof hospitalizedLossPercentages;

// Siege weapons, administrators, settlers, heroes and animals can't be healed.
const isHospitalizableUnit = ({ tribe, category }: Unit): boolean => {
  return (
    tribe !== 'nature' && (category === 'infantry' || category === 'cavalry')
  );
};

export const calculateHospitalizedAmount = (
  unit: Unit,
  losses: number,
  hospitalBuildingId: HospitalBuildingId | null,
): number => {
  if (hospitalBuildingId === null || !isHospitalizableUnit(unit)) {
    return 0;
  }

  return Math.floor(
    (losses * hospitalizedLossPercentages[hospitalBuildingId]) / 100,
  );
};
