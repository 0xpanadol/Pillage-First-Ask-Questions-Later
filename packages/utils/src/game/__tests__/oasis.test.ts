import { describe, expect, test } from 'vitest';
import { calculateOasisLoyaltyReduction, getOasisSlotCount } from '../oasis';

describe('getOasisSlotCount', () => {
  test.each([
    [0, 0],
    [9, 0],
    [10, 1],
    [14, 1],
    [15, 2],
    [19, 2],
    [20, 3],
  ])(
    "should give a village with a level %i Hero's Mansion %i slots",
    (herosMansionLevel, expected) => {
      expect(getOasisSlotCount(herosMansionLevel)).toBe(expected);
    },
  );
});

describe('calculateOasisLoyaltyReduction', () => {
  test.each([
    [1, 34],
    [2, 50],
    [3, 100],
  ])(
    'should lower loyalty of an oasis whose village occupies %i of them',
    (occupiedOasisCount, expected) => {
      expect(calculateOasisLoyaltyReduction(occupiedOasisCount)).toBe(expected);
    },
  );
});
