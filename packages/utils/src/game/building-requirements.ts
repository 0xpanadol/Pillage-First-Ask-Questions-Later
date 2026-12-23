import type {
  AmountBuildingRequirement,
  Building,
  BuildingLevelBuildingRequirement,
  BuildingRequirement,
  ConflictBuildingRequirement,
  TribeBuildingRequirement,
} from '@pillage-first/types/models/building';
import type { Tribe } from '@pillage-first/types/models/tribe';

export type AssessedBuildingRequirement = BuildingRequirement & {
  fulfilled: boolean;
};

export type AssessBuildingRequirementsReturn = {
  canBuild: boolean;
  assessedRequirements: AssessedBuildingRequirement[];
};

type BuildingRequirementAssessmentContext = {
  tribe: Tribe;
  maxLevelByBuildingId: ReadonlyMap<Building['id'], number>;
  buildingIdsInQueue: ReadonlySet<Building['id']>;
};

export type AssessBuildingRequirementsArgs =
  BuildingRequirementAssessmentContext & {
    building: Building;
  };

export const getBuildingTribe = ({
  buildingRequirements,
}: Pick<Building, 'buildingRequirements'>): Tribe | null => {
  const tribeRequirement = buildingRequirements.find((requirement) => {
    return requirement.type === 'tribe';
  });

  return tribeRequirement?.tribe ?? null;
};

// The only tribe that has something else instead of the building
export const getExcludedBuildingTribe = ({
  buildingRequirements,
}: Pick<Building, 'buildingRequirements'>): Tribe | null => {
  const excludedTribeRequirement = buildingRequirements.find((requirement) => {
    return requirement.type === 'excluded-tribe';
  });

  return excludedTribeRequirement?.tribe ?? null;
};

const assessBuildingLevelRequirement = (
  requirement: BuildingLevelBuildingRequirement,
  maxLevelByBuildingId: BuildingRequirementAssessmentContext['maxLevelByBuildingId'],
): boolean => {
  const buildingMaxLevel = maxLevelByBuildingId.get(requirement.buildingId);

  if (buildingMaxLevel === undefined) {
    return false;
  }

  return buildingMaxLevel >= requirement.level;
};

const assessBuildingAmountRequirement = (
  building: Building,
  requirement: AmountBuildingRequirement,
  maxLevelByBuildingId: BuildingRequirementAssessmentContext['maxLevelByBuildingId'],
  buildingIdsInQueue: BuildingRequirementAssessmentContext['buildingIdsInQueue'],
): boolean => {
  const sameBuildingMaxLevel = maxLevelByBuildingId.get(building.id);
  const hasExistingInstance = sameBuildingMaxLevel !== undefined;
  const hasPendingInstance = buildingIdsInQueue.has(building.id);
  const hasMaxLevelInstance = sameBuildingMaxLevel === building.maxLevel;
  const canBuildFirstInstance = !hasExistingInstance && !hasPendingInstance;
  const canBuildAdditionalInstance =
    canBuildFirstInstance || hasMaxLevelInstance;

  if (requirement.amount > 1) {
    return canBuildAdditionalInstance;
  }

  return canBuildFirstInstance;
};

// Buildings with several tribe requirements are available to each of them.
export const isBuildingAvailableToTribe = (
  { buildingRequirements }: Building,
  tribe: Tribe | undefined,
): boolean => {
  const isExcluded = buildingRequirements.some((requirement) => {
    return requirement.type === 'excluded-tribe' && requirement.tribe === tribe;
  });

  if (isExcluded) {
    return false;
  }

  const tribeRequirements = buildingRequirements.filter((requirement) => {
    return requirement.type === 'tribe';
  });

  return (
    tribeRequirements.length === 0 ||
    tribeRequirements.some((requirement) => requirement.tribe === tribe)
  );
};

const assessConflictRequirement = (
  { buildingId }: ConflictBuildingRequirement,
  maxLevelByBuildingId: BuildingRequirementAssessmentContext['maxLevelByBuildingId'],
  buildingIdsInQueue: BuildingRequirementAssessmentContext['buildingIdsInQueue'],
): boolean => {
  return (
    !maxLevelByBuildingId.has(buildingId) && !buildingIdsInQueue.has(buildingId)
  );
};

const assessTribeRequirement = (
  requirement: TribeBuildingRequirement,
  tribe: Tribe,
): boolean => {
  return requirement.tribe === tribe;
};

const assessRequirement = (
  building: Building,
  requirement: BuildingRequirement,
  tribe: Tribe,
  maxLevelByBuildingId: BuildingRequirementAssessmentContext['maxLevelByBuildingId'],
  buildingIdsInQueue: BuildingRequirementAssessmentContext['buildingIdsInQueue'],
): boolean => {
  switch (requirement.type) {
    case 'or': {
      return requirement.requirements.some((alternative) => {
        return assessBuildingLevelRequirement(
          alternative,
          maxLevelByBuildingId,
        );
      });
    }
    case 'building': {
      return assessBuildingLevelRequirement(requirement, maxLevelByBuildingId);
    }
    case 'tribe': {
      return assessTribeRequirement(requirement, tribe);
    }
    case 'excluded-tribe': {
      return requirement.tribe !== tribe;
    }
    case 'amount': {
      return assessBuildingAmountRequirement(
        building,
        requirement,
        maxLevelByBuildingId,
        buildingIdsInQueue,
      );
    }
    case 'conflict': {
      return assessConflictRequirement(
        requirement,
        maxLevelByBuildingId,
        buildingIdsInQueue,
      );
    }
  }
};

export const assessBuildingRequirements = (
  args: AssessBuildingRequirementsArgs,
): AssessBuildingRequirementsReturn => {
  const { building, tribe, maxLevelByBuildingId, buildingIdsInQueue } = args;
  const { buildingRequirements } = building;

  const assessedRequirements: AssessedBuildingRequirement[] =
    buildingRequirements.map((requirement) => {
      const fulfilled = assessRequirement(
        building,
        requirement,
        tribe,
        maxLevelByBuildingId,
        buildingIdsInQueue,
      );

      return {
        ...requirement,
        fulfilled,
      };
    });

  const canBuild = assessedRequirements.every(({ fulfilled }) => fulfilled);

  return {
    canBuild,
    assessedRequirements,
  };
};
