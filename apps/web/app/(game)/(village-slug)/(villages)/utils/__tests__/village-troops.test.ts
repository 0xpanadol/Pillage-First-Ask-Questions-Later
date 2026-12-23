import { describe, expect, test } from 'vitest';
import { getTroopAmountAt } from '../village-troops';

describe(getTroopAmountAt, () => {
  test.each([
    { location: 'all', amount: 111 },
    { location: 'home', amount: 100 },
    { location: 'away', amount: 11 },
  ] as const)(
    'counts $amount troops for "$location"',
    ({ location, amount }) => {
      expect(
        getTroopAmountAt(
          { unitId: 'PHALANX', atHome: 100, inTransit: 10, stationedAway: 1 },
          location,
        ),
      ).toBe(amount);
    },
  );
});
