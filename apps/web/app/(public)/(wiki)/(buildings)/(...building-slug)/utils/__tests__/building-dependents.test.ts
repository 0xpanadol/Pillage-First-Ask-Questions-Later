import { describe, expect, test } from 'vitest';
import { PLAYABLE_TRIBES } from '@pillage-first/types/models/tribe';
import {
  getDependentBuildings,
  getDependentUnits,
  getTrainedUnits,
} from 'app/(public)/(wiki)/(buildings)/(...building-slug)/utils/building-dependents';

describe(getDependentBuildings, () => {
  test('returns buildings that require the building, along with its level', () => {
    expect(getDependentBuildings('BARRACKS')).toStrictEqual([
      { buildingId: 'ACADEMY', level: 3 },
      { buildingId: 'GREAT_BARRACKS', level: 20 },
    ]);
  });

  test('includes buildings that accept it as one of several options', () => {
    expect(getDependentBuildings('GREAT_WAREHOUSE')).toContainEqual({
      buildingId: 'MARKETPLACE',
      level: 1,
    });
  });

  test('returns nothing if no building requires it', () => {
    expect(getDependentBuildings('CRANNY')).toStrictEqual([]);
  });
});

describe(getTrainedUnits, () => {
  test('returns units of all playable tribes that are trained in the building', () => {
    const trainedUnits = getTrainedUnits('BARRACKS');

    expect(new Set(trainedUnits.map(({ unit }) => unit.tribe))).toStrictEqual(
      new Set(PLAYABLE_TRIBES),
    );
    expect(
      trainedUnits.every(({ unit }) => unit.category === 'infantry'),
    ).toBeTruthy();
  });

  test('returns the level at which a unit becomes available', () => {
    const levelByUnitId = new Map(
      getTrainedUnits('BARRACKS').map(({ unit, level }) => [unit.id, level]),
    );

    expect(levelByUnitId.get('PHALANX')).toBeNull();
    expect(levelByUnitId.get('SPEARMAN')).toBe(3);
  });

  test('returns nothing if the building does not train anyone', () => {
    expect(getTrainedUnits('CRANNY')).toStrictEqual([]);
  });
});

describe(getDependentUnits, () => {
  test('returns units that are trained elsewhere', () => {
    const dependentUnitIds = getDependentUnits('ACADEMY').map(
      ({ unit }) => unit.id,
    );

    expect(dependentUnitIds).toContain('SWORDSMAN');
    expect(dependentUnitIds).not.toContain('PHALANX');
  });

  test('leaves out units that are trained in the building itself', () => {
    expect(getDependentUnits('BARRACKS')).toStrictEqual([]);
  });
});
