import type { Building } from '@pillage-first/types/models/building';

const healingTroopTrainingBuildings = new Set<Building['id']>([
  'HOSPITAL',
  'ASCLEPEION',
]);

export const isHealingTroopTrainingBuilding = (
  buildingId: string,
): buildingId is Building['id'] & ('HOSPITAL' | 'ASCLEPEION') => {
  return healingTroopTrainingBuildings.has(buildingId as Building['id']);
};

const administrationBuildings = new Set<Building['id']>([
  'RESIDENCE',
  'COMMAND_CENTER',
]);

// Protects its village against conquest and trains those who conquer others.
export const isAdministrationBuilding = (
  buildingId: string,
): buildingId is Building['id'] & ('RESIDENCE' | 'COMMAND_CENTER') => {
  return administrationBuildings.has(buildingId as Building['id']);
};

export const isAsclepeion = (
  buildingId: string,
): buildingId is 'ASCLEPEION' => {
  return buildingId === 'ASCLEPEION';
};

export const isHospital = (buildingId: string): buildingId is 'HOSPITAL' => {
  return buildingId === 'HOSPITAL';
};
