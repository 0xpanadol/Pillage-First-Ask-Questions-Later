import { describe, expect, test } from 'vitest';
import type { TroopLike } from '@pillage-first/types/models/troop';
import {
  calculateTotalCarryCapacity,
  calculateTotalUnitWheatConsumption,
} from '../troops';

describe(calculateTotalUnitWheatConsumption, () => {
  test('returns 0 for empty troop selection', () => {
    expect(calculateTotalUnitWheatConsumption([])).toBe(0);
  });

  test('sums wheat consumption across troop types', () => {
    expect(
      calculateTotalUnitWheatConsumption([
        { unitId: 'LEGIONNAIRE', amount: 10 },
        { unitId: 'EQUITES_CAESARIS', amount: 3 },
      ]),
    ).toBe(10 + 3 * 4);
  });

  test('exempts animals from wheat upkeep in mixed groups', () => {
    const troops: TroopLike[] = [
      { unitId: 'WILD_BOAR', amount: 3 },
      { unitId: 'LEGIONNAIRE', amount: 4 },
    ];

    expect(calculateTotalUnitWheatConsumption(troops)).toBe(4);
  });

  test.each([
    { level: 9, upkeep: 9 },
    { level: 10, upkeep: 8 },
    { level: 15, upkeep: 7 },
    { level: 20, upkeep: 6 },
  ])(
    'lowers it to $upkeep with a Horse Drinking Trough of level $level',
    ({ level, upkeep }) => {
      expect(
        calculateTotalUnitWheatConsumption(
          { ROMAN_SCOUT: 1, EQUITES_IMPERATORIS: 1, EQUITES_CAESARIS: 1 },
          level,
        ),
      ).toBe(upkeep);
    },
  );

  test('ignores the Horse Drinking Trough for everyone else', () => {
    expect(
      calculateTotalUnitWheatConsumption(
        { LEGIONNAIRE: 1, ROMAN_CATAPULT: 1, WILD_BOAR: 1 },
        20,
      ),
    ).toBe(7);
  });

  test('includes hero wheat consumption', () => {
    expect(
      calculateTotalUnitWheatConsumption([
        { unitId: 'HERO', amount: 1 },
        { unitId: 'PRAETORIAN', amount: 5 },
      ]),
    ).toBe(5);
  });
});

describe(calculateTotalCarryCapacity, () => {
  test('returns 0 for empty troop selection', () => {
    expect(calculateTotalCarryCapacity({})).toBe(0);
  });

  test('sums carry capacity across troop types', () => {
    expect(
      calculateTotalCarryCapacity({ LEGIONNAIRE: 10, EQUITES_IMPERATORIS: 3 }),
    ).toBe(10 * 50 + 3 * 100);
  });

  test('includes units with no carry capacity', () => {
    expect(
      calculateTotalCarryCapacity({ ROMAN_RAM: 5, ROMAN_CATAPULT: 2 }),
    ).toBe(0);
  });
});
