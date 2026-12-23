import { expect, test } from 'vitest';
import {
  calculateBrewAttackBonus,
  calculateBreweryCelebrationDuration,
} from '../brewery';

test.each([
  ['war', 1, 1],
  ['war', 20, 20],
  ['siege', 1, 0.5],
  ['siege', 20, 10],
  ['conquest', 1, 0.25],
  ['conquest', 20, 5],
] as const)(
  'brew of %s at level %i strengthens attacks by %f%%',
  (brew, breweryLevel, expectedBonus) => {
    expect(calculateBrewAttackBonus(brew, breweryLevel)).toBe(expectedBonus);
  },
);

test.each([
  [1, 72],
  [3, 24],
  [10, 7.2],
] as const)('at %ix speed, celebrations last %f hours', (speed, hours) => {
  expect(calculateBreweryCelebrationDuration(speed)).toBe(
    hours * 60 * 60 * 1000,
  );
});
