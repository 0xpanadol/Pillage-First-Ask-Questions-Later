import { describe, expect, test } from 'vitest';
import {
  getTroopAmountAt,
  getTroopWheatConsumptionAt,
} from '../village-troops';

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

describe(getTroopWheatConsumptionAt, () => {
  test.each([
    { location: 'all', wheatConsumption: 110 },
    { location: 'home', wheatConsumption: 100 },
    { location: 'away', wheatConsumption: 10 },
  ] as const)(
    'returns $wheatConsumption wheat for "$location"',
    ({ location, wheatConsumption }) => {
      expect(
        getTroopWheatConsumptionAt({ home: 100, away: 10 }, location),
      ).toBe(wheatConsumption);
    },
  );
});
