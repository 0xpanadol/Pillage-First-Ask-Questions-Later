import { describe, expect, test } from 'vitest';
import type { VillageResourceDto } from '@pillage-first/types/dtos/village';
import {
  getVillageResourceAt,
  sumVillageResourcesAt,
} from '../village-resources';

const hour = 3_600_000;
const now = 2_000_000_000_000;

const createResource = (
  overrides: Partial<VillageResourceDto> = {},
): VillageResourceDto => ({
  resource: 'wood',
  amount: 400,
  updatedAt: now,
  capacity: 1000,
  hourlyProduction: 100,
  incoming: { gathering: 0, marketplace: 0, troops: 0 },
  fullAt: now + 6 * hour,
  emptyAt: null,
  ...overrides,
});

describe(getVillageResourceAt, () => {
  test('grows the stored amount until the storage is full', () => {
    const resource = createResource();

    expect(getVillageResourceAt(resource, now + 2 * hour)).toMatchObject({
      amount: 600,
      percentage: 60,
      isDepleting: false,
      isFull: false,
      isEmpty: false,
      limitAt: now + 6 * hour,
    });
    expect(getVillageResourceAt(resource, now + 9 * hour)).toMatchObject({
      amount: 1000,
      percentage: 100,
      isFull: true,
    });
  });

  test('counts down to an empty granary, when a village eats more than it produces', () => {
    const resource = createResource({
      resource: 'wheat',
      hourlyProduction: -100,
      fullAt: null,
      emptyAt: now + 4 * hour,
    });

    expect(getVillageResourceAt(resource, now + hour)).toMatchObject({
      amount: 300,
      isDepleting: true,
      isFull: false,
      isEmpty: false,
      limitAt: now + 4 * hour,
    });
    expect(getVillageResourceAt(resource, now + 5 * hour)).toMatchObject({
      amount: 0,
      percentage: 0,
      isEmpty: true,
    });
  });

  test('does not call a full granary full, while it is depleting', () => {
    expect(
      getVillageResourceAt(
        createResource({ amount: 1000, hourlyProduction: -100 }),
        now,
      ).isFull,
    ).toBe(false);
  });

  test('adds up everything that is on its way', () => {
    expect(
      getVillageResourceAt(
        createResource({
          incoming: { gathering: 10, marketplace: 200, troops: 3000 },
        }),
        now,
      ).incomingAmount,
    ).toBe(3210);
  });

  test('stays at 0% without any storage', () => {
    expect(
      getVillageResourceAt(createResource({ amount: 0, capacity: 0 }), now)
        .percentage,
    ).toBe(0);
  });
});

describe(sumVillageResourcesAt, () => {
  test('sums live amounts and production of each resource', () => {
    const clay = createResource({ resource: 'clay', hourlyProduction: 0 });

    expect(
      sumVillageResourcesAt(
        [
          { resources: [createResource(), clay] },
          { resources: [createResource({ amount: 990 }), clay] },
        ],
        now + hour,
      ),
    ).toStrictEqual([
      // The second village has no space for its whole production.
      { resource: 'wood', amount: 1500, hourlyProduction: 200 },
      { resource: 'clay', amount: 800, hourlyProduction: 0 },
    ]);
  });
});
