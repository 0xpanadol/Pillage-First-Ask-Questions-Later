import type { Building } from '@pillage-first/types/models/building';
import {
  mapResourceBundle,
  type Resource,
  type ResourceBundle,
  type Resources,
} from '@pillage-first/types/models/resource';
import type { Tribe } from '@pillage-first/types/models/tribe';
import type { Unit } from '@pillage-first/types/models/unit';
import {
  egyptianUnits,
  gaulUnits,
  hunUnits,
  natarianUnits,
  natureUnits,
  romanUnits,
  spartanUnits,
  teutonUnits,
  unitsMap,
} from '../units';
import { calculateHorseDrinkingTroughUpkeepReduction } from './horse-drinking-trough';

export const getUnitDefinition = (unitId: Unit['id']): Unit => {
  return unitsMap.get(unitId)!;
};

const trainingBuildingIdsByUnitCategory = {
  infantry: ['BARRACKS', 'GREAT_BARRACKS'],
  cavalry: ['STABLE', 'GREAT_STABLE'],
  siege: ['WORKSHOP'],
  hero: [],
} as const satisfies Record<
  Exclude<Unit['category'], 'administration'>,
  readonly Building['id'][]
>;

export const getTrainingBuildingIds = ({
  category,
  recruitmentRequirements,
}: Unit): readonly Building['id'][] => {
  // Not every tribe trains its settlers and administrators in the same building.
  if (category === 'administration') {
    return recruitmentRequirements.map(({ buildingId }) => buildingId);
  }

  return trainingBuildingIdsByUnitCategory[category];
};

export const getRequiredTrainingBuildingLevel = (
  { recruitmentRequirements }: Unit,
  trainingBuildingId: Building['id'],
): number => {
  const requirement = recruitmentRequirements.find(
    ({ buildingId }) => buildingId === trainingBuildingId,
  );

  return requirement?.level ?? 1;
};

const GREAT_TROOP_TRAINING_BUILDING_COST_MODIFIER = 3;

export const calculateUnitTrainingCost = (
  { baseRecruitmentCost }: Unit,
  buildingId: Building['id'],
): ResourceBundle => {
  const costModifier =
    buildingId === 'GREAT_BARRACKS' || buildingId === 'GREAT_STABLE'
      ? GREAT_TROOP_TRAINING_BUILDING_COST_MODIFIER
      : 1;

  return mapResourceBundle(baseRecruitmentCost, (cost) => cost * costModifier);
};

// Nature units have a combat supply value and zero village upkeep. Everyone
// else depends on the Horse Drinking Trough of the village that feeds them.
export const getUnitWheatUpkeep = (
  { id, tribe, unitWheatConsumption }: Unit,
  horseDrinkingTroughLevel = 0,
): number => {
  if (tribe === 'nature') {
    return 0;
  }

  return (
    unitWheatConsumption -
    calculateHorseDrinkingTroughUpkeepReduction(id, horseDrinkingTroughLevel)
  );
};

export const getUnitsByTribe = (tribe: Tribe): Unit[] => {
  switch (tribe) {
    case 'egyptians': {
      return egyptianUnits;
    }
    case 'romans': {
      return romanUnits;
    }
    case 'gauls': {
      return gaulUnits;
    }
    case 'huns': {
      return hunUnits;
    }
    case 'natars': {
      return natarianUnits;
    }
    case 'nature': {
      return natureUnits;
    }
    case 'spartans': {
      return spartanUnits;
    }
    case 'teutons': {
      return teutonUnits;
    }
  }
};

export const getUnitsByTribeWithHero = (tribe: Tribe): Unit[] => {
  return [...getUnitsByTribe(tribe), getUnitDefinition('HERO')];
};

export const isSmithyUpgradeableUnit = ({ category }: Unit): boolean => {
  return category !== 'administration';
};

export const getSmithyUpgradeableUnitsByTribe = (tribe: Tribe): Unit[] => {
  return getUnitsByTribe(tribe).filter(isSmithyUpgradeableUnit);
};

export const getSettlerUnitIdByTribe = (tribe: Tribe): Unit['id'] => {
  const unitsByTribe = getUnitsByTribe(tribe);
  return unitsByTribe.find(({ tier }) => tier === 'settler')!.id;
};

export const getUnitByTribeAndTier = (
  tribe: Tribe,
  tier: Unit['tier'],
): Unit => {
  const unitsByTribe = getUnitsByTribe(tribe);
  return unitsByTribe.find(({ tier: unitTier }) => unitTier === tier)!;
};

export const calculateMaxUnits = (
  resources: Resources,
  costs: number[],
): number => {
  const resourceKeys: Resource[] = ['wood', 'clay', 'iron', 'wheat'];

  const maxUnitsPerResource = resourceKeys.map((resource, index) =>
    costs[index] > 0
      ? Math.floor(resources[resource] / costs[index])
      : Number.POSITIVE_INFINITY,
  );

  return Math.min(...maxUnitsPerResource);
};

export const calculateUnitUpgradeCostForLevel = (
  unitId: Unit['id'],
  level: number,
): ResourceBundle => {
  const { baseRecruitmentCost } = getUnitDefinition(unitId);

  const unitUpgradeCostModifier = 1.2;

  return mapResourceBundle(
    baseRecruitmentCost,
    (resource) =>
      Math.ceil((5 * resource * unitUpgradeCostModifier ** (level - 1)) / 5) *
      5,
  );
};

export const calculateUnitUpgradeDurationForLevel = (
  unitId: Unit['id'],
  level: number,
): number => {
  const { baseRecruitmentDuration } = getUnitDefinition(unitId);

  const unitUpgradeDurationModifier = 1.15;

  return (
    Math.ceil(
      (baseRecruitmentDuration * unitUpgradeDurationModifier ** (level - 1)) /
        10,
    ) * 10
  );
};

export const calculateSmithyImprovedUnitValue = ({
  baseValue,
  level,
  upkeep,
}: {
  baseValue: number;
  level: number;
  upkeep: number;
}): number => {
  if (level <= 0 || baseValue <= 0) {
    return baseValue;
  }

  return baseValue + (baseValue + (300 * upkeep) / 7) * (1.007 ** level - 1);
};

export const calculateUnitResearchCost = (
  unitId: Unit['id'],
): ResourceBundle => {
  const { baseRecruitmentCost, category, tier } = getUnitDefinition(unitId);

  const unitResearchCostModifier = (() => {
    if (tier === 'scout' || category === 'infantry') {
      return 10;
    }

    if (category === 'cavalry') {
      return 7;
    }

    if (category === 'siege') {
      return 5;
    }

    return 1.5;
  })();

  return mapResourceBundle(
    baseRecruitmentCost,
    (resource) => Math.ceil((resource * unitResearchCostModifier) / 5) * 5,
  );
};

export const calculateUnitResearchDuration = (unitId: Unit['id']): number => {
  const { baseRecruitmentDuration, tier, category } = getUnitDefinition(unitId);

  const unitResearchDurationModifier = (() => {
    if (tier === 'scout' || category === 'infantry') {
      return 8;
    }

    if (category === 'cavalry') {
      return 5;
    }

    if (category === 'siege') {
      return 3;
    }

    return 2;
  })();

  return (
    Math.ceil((baseRecruitmentDuration * unitResearchDurationModifier) / 5) * 5
  );
};
