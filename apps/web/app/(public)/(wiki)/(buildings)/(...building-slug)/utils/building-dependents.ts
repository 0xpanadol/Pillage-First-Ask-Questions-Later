import { getTrainingBuildingIds } from '@pillage-first/game-assets/utils/units';
import type { Building } from '@pillage-first/types/models/building';
import type { Unit } from '@pillage-first/types/models/unit';
import { isTrainableUnit } from 'app/(public)/(wiki)/utils/unit-training';
import {
  wikiBuildings,
  wikiUnits,
} from 'app/(public)/(wiki)/utils/wiki-content';

type DependentBuilding = {
  buildingId: Building['id'];
  level: number;
};

export type BuildingUnit = {
  unit: Unit;
  // Units of the first level have no requirements.
  level: number | null;
};

export const getDependentBuildings = (
  buildingId: Building['id'],
): DependentBuilding[] => {
  return wikiBuildings.flatMap(({ id, buildingRequirements }) => {
    const requirement = buildingRequirements
      .flatMap((requirement) =>
        requirement.type === 'or' ? requirement.requirements : requirement,
      )
      .find(
        (requirement) =>
          requirement.type === 'building' &&
          requirement.buildingId === buildingId,
      );

    return requirement?.type === 'building'
      ? { buildingId: id, level: requirement.level }
      : [];
  });
};

const isTrainedIn = (unit: Unit, buildingId: Building['id']): boolean => {
  return (
    isTrainableUnit(unit) && getTrainingBuildingIds(unit).includes(buildingId)
  );
};

const getRequiredLevel = (
  { recruitmentRequirements, researchRequirements }: Unit,
  buildingId: Building['id'],
): number | null => {
  const requirement = [
    ...researchRequirements,
    ...recruitmentRequirements,
  ].find((requirement) => requirement.buildingId === buildingId);

  return requirement?.level ?? null;
};

export const getTrainedUnits = (buildingId: Building['id']): BuildingUnit[] => {
  return wikiUnits
    .filter((unit) => isTrainedIn(unit, buildingId))
    .map((unit) => ({ unit, level: getRequiredLevel(unit, buildingId) }));
};

// Units that are trained elsewhere, but not without this building.
export const getDependentUnits = (
  buildingId: Building['id'],
): BuildingUnit[] => {
  return wikiUnits
    .filter((unit) => !isTrainedIn(unit, buildingId))
    .map((unit) => ({ unit, level: getRequiredLevel(unit, buildingId) }))
    .filter(({ level }) => level !== null);
};
