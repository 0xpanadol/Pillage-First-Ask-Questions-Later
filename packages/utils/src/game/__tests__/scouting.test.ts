import { describe, expect, test } from 'vitest';
import { getUnitDefinition } from '@pillage-first/game-assets/utils/units';
import type { UnitId } from '@pillage-first/types/models/unit';
import {
  calculateScoutingLossRate,
  isScout,
  type ScoutingTroop,
} from '../scouting';

const createTroop = (
  unitId: UnitId,
  amount: number,
  smithyImprovementLevel = 0,
): ScoutingTroop => ({
  definition: getUnitDefinition(unitId),
  amount,
  smithyImprovementLevel,
});

describe(isScout, () => {
  test('accepts scouts and rejects animals that share their tier', () => {
    expect(isScout(getUnitDefinition('GAUL_SCOUT'))).toBe(true);
    expect(isScout(getUnitDefinition('PHALANX'))).toBe(false);
    expect(isScout(getUnitDefinition('WOLF'))).toBe(false);
  });
});

describe(calculateScoutingLossRate, () => {
  test('loses nobody when the target has no scouts', () => {
    expect(
      calculateScoutingLossRate(
        [createTroop('ROMAN_SCOUT', 1)],
        [createTroop('PHALANX', 1000), createTroop('WOLF', 1000)],
      ),
    ).toBe(0);
  });

  test('loses a share of scouts to a weaker counter-espionage', () => {
    expect(
      calculateScoutingLossRate(
        [createTroop('ROMAN_SCOUT', 100)],
        [createTroop('GAUL_SCOUT', 50)],
      ),
    ).toBeCloseTo((1000 / 3500) ** 1.5);
  });

  test('loses every scout to a stronger counter-espionage', () => {
    expect(
      calculateScoutingLossRate(
        [createTroop('ROMAN_SCOUT', 10)],
        [createTroop('GAUL_SCOUT', 50)],
      ),
    ).toBe(1);
  });

  test('improves scouts with their smithy level', () => {
    const defenders = [createTroop('GAUL_SCOUT', 50)];

    expect(
      calculateScoutingLossRate(
        [createTroop('ROMAN_SCOUT', 100, 20)],
        defenders,
      ),
    ).toBeLessThan(
      calculateScoutingLossRate([createTroop('ROMAN_SCOUT', 100)], defenders),
    );
  });
});
