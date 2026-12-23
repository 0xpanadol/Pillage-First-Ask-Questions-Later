import { describe, expect, test } from 'vitest';
import { PLAYABLE_TRIBES } from '@pillage-first/types/models/tribe';
import {
  egyptianUnits,
  gaulUnits,
  hunUnits,
  natarianUnits,
  natureUnits,
  romanUnits,
  spartanUnits,
  teutonUnits,
} from '../../units';
import {
  calculateMaxUnits,
  calculateSmithyImprovedUnitValue,
  calculateUnitResearchCost,
  calculateUnitResearchDuration,
  calculateUnitTrainingCost,
  calculateUnitUpgradeCostForLevel,
  calculateUnitUpgradeDurationForLevel,
  getRequiredTrainingBuildingLevel,
  getSmithyUpgradeableUnitsByTribe,
  getTrainingBuildingIds,
  getUnitByTribeAndTier,
  getUnitDefinition,
  getUnitsByTribe,
  isSmithyUpgradeableUnit,
} from '../units';

describe('units', () => {
  const mockUnitId = 'PRAETORIAN';
  const mockUnit = romanUnits.find((u) => u.id === mockUnitId)!;

  test.each(PLAYABLE_TRIBES)('%s can train one unit of every tier', (tribe) => {
    const units = getUnitsByTribe(tribe);

    expect(units.map(({ tier }) => tier).toSorted()).toStrictEqual(
      romanUnits.map(({ tier }) => tier).toSorted(),
    );

    for (const { id, baseRecruitmentCost, baseRecruitmentDuration } of units) {
      expect(Math.min(...baseRecruitmentCost), id).toBeGreaterThan(0);
      expect(baseRecruitmentDuration, id).toBeGreaterThan(0);
    }
  });

  test('getUnitData returns unit by id', () => {
    expect(getUnitDefinition(mockUnitId)).toStrictEqual(mockUnit);
  });

  test('getUnitsByTribe returns correct units for each tribe', () => {
    expect(getUnitsByTribe('romans')).toStrictEqual(romanUnits);
    expect(getUnitsByTribe('gauls')).toStrictEqual(gaulUnits);
    expect(getUnitsByTribe('huns')).toStrictEqual(hunUnits);
    expect(getUnitsByTribe('teutons')).toStrictEqual(teutonUnits);
    expect(getUnitsByTribe('egyptians')).toStrictEqual(egyptianUnits);
    expect(getUnitsByTribe('natars')).toStrictEqual(natarianUnits);
    expect(getUnitsByTribe('nature')).toStrictEqual(natureUnits);
    expect(getUnitsByTribe('spartans')).toStrictEqual(spartanUnits);
  });

  test('getUnitByTribeAndTier returns correct unit', () => {
    const unit = getUnitByTribeAndTier('romans', mockUnit.tier);

    expect(unit.tier).toBe(mockUnit.tier);
    expect(getUnitsByTribe('romans')).toContain(unit);
  });

  test('isSmithyUpgradeableUnit excludes administration units', () => {
    expect(isSmithyUpgradeableUnit(getUnitDefinition('ROMAN_CHIEF'))).toBe(
      false,
    );
    expect(isSmithyUpgradeableUnit(mockUnit)).toBe(true);
  });

  test('getSmithyUpgradeableUnitsByTribe excludes administration units', () => {
    const smithyUnits = getSmithyUpgradeableUnitsByTribe('romans');

    expect(smithyUnits).not.toContain(getUnitDefinition('ROMAN_CHIEF'));
    expect(smithyUnits).toContain(mockUnit);
  });

  test('calculateMaxUnits returns correct max number of units', () => {
    const resources = { wood: 1000, clay: 1000, iron: 1000, wheat: 1000 };
    const costs = [100, 200, 300, 400];
    const result = calculateMaxUnits(resources, costs);

    expect(result).toBe(2);
  });

  test('calculateMaxUnits returns 0 if resources are zero', () => {
    const resources = { wood: 0, clay: 0, iron: 0, wheat: 0 };
    const costs = [1, 1, 1, 1];

    expect(calculateMaxUnits(resources, costs)).toBe(0);
  });

  test('calculateUnitUpgradeCostForLevel returns correct cost at level 2', () => {
    const result = calculateUnitUpgradeCostForLevel(mockUnitId, 2);

    expect(result).toStrictEqual([600, 780, 960, 420]);
  });

  test('calculateUnitUpgradeDurationForLevel returns correct duration at level 2', () => {
    const result = calculateUnitUpgradeDurationForLevel(mockUnitId, 2);

    expect(result).toBe(2_024_000);
  });

  test('upgrade cost increases consistently with level', () => {
    const level2 = calculateUnitUpgradeCostForLevel(mockUnitId, 2);
    const level3 = calculateUnitUpgradeCostForLevel(mockUnitId, 3);

    for (const [level, cost] of level3.entries()) {
      expect(cost).toBeGreaterThan(level2[level]);
    }
  });

  test('upgrade duration increases with level', () => {
    const level2 = calculateUnitUpgradeDurationForLevel(mockUnitId, 2);
    const level3 = calculateUnitUpgradeDurationForLevel(mockUnitId, 3);

    expect(level3).toBeGreaterThan(level2);
  });

  test('calculateSmithyImprovedUnitValue returns unit attribute value for upgrade level', () => {
    expect(
      calculateSmithyImprovedUnitValue({
        baseValue: mockUnit.attack,
        level: 2,
        upkeep: mockUnit.unitWheatConsumption,
      }),
    ).toBeCloseTo(31.02, 2);
  });

  test('calculateUnitResearchCost returns correct values', () => {
    const result = calculateUnitResearchCost(mockUnitId);

    expect(result).toStrictEqual([1000, 1300, 1600, 700]);
  });

  test('calculateUnitResearchDuration returns correct value', () => {
    const result = calculateUnitResearchDuration(mockUnitId);

    expect(result).toBe(14_080_000);
  });
});

describe(getTrainingBuildingIds, () => {
  test('returns both sizes of the building that trains a unit', () => {
    expect(getTrainingBuildingIds(getUnitDefinition('PHALANX'))).toStrictEqual([
      'BARRACKS',
      'GREAT_BARRACKS',
    ]);
    expect(
      getTrainingBuildingIds(getUnitDefinition('THEUTATES_THUNDER')),
    ).toStrictEqual(['STABLE', 'GREAT_STABLE']);
  });

  test('returns nothing for a hero, who can not be trained', () => {
    expect(getTrainingBuildingIds(getUnitDefinition('HERO'))).toStrictEqual([]);
  });

  test('lets nobody but Huns train settlers and administrators in a Command Center', () => {
    for (const unitId of ['GAUL_SETTLER', 'ROMAN_CHIEF'] as const) {
      expect(getTrainingBuildingIds(getUnitDefinition(unitId))).toStrictEqual([
        'RESIDENCE',
      ]);
    }

    for (const unitId of ['HUN_SETTLER', 'HUN_CHIEF'] as const) {
      expect(getTrainingBuildingIds(getUnitDefinition(unitId))).toStrictEqual([
        'RESIDENCE',
        'COMMAND_CENTER',
      ]);
    }
  });
});

describe(getRequiredTrainingBuildingLevel, () => {
  test('is the first level for most units', () => {
    expect(
      getRequiredTrainingBuildingLevel(
        getUnitDefinition('PHALANX'),
        'GREAT_BARRACKS',
      ),
    ).toBe(1);
  });

  test('is higher for units with recruitment requirements', () => {
    expect(
      getRequiredTrainingBuildingLevel(
        getUnitDefinition('HUN_CHIEF'),
        'COMMAND_CENTER',
      ),
    ).toBe(10);
  });
});

describe(calculateUnitTrainingCost, () => {
  test('is the base cost of a unit in most buildings', () => {
    const unit = getUnitDefinition('PHALANX');

    expect(calculateUnitTrainingCost(unit, 'BARRACKS')).toStrictEqual(
      unit.baseRecruitmentCost,
    );
  });

  test('is three times as high in great buildings', () => {
    const unit = getUnitDefinition('PHALANX');
    const [wood, clay, iron, wheat] = unit.baseRecruitmentCost;

    expect(calculateUnitTrainingCost(unit, 'GREAT_BARRACKS')).toStrictEqual([
      wood * 3,
      clay * 3,
      iron * 3,
      wheat * 3,
    ]);
  });
});
