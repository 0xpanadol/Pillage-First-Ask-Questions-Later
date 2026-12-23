import { describe, expect, test } from 'vitest';
import type { NearbyTradeOffer } from '@pillage-first/types/models/trade-offer';
import {
  createTradeOfferFormSchema,
  getDeliveryObstacle,
  selectTradeOffers,
  type TradeOfferSort,
} from '../trade-offers';

const createOffer = (offer: Partial<NearbyTradeOffer>): NearbyTradeOffer => ({
  id: 1,
  offeredResource: 'wood',
  offeredAmount: 100,
  requestedResource: 'clay',
  requestedAmount: 100,
  villageName: 'Village',
  coordinates: { x: 1, y: 1 },
  duration: 1000,
  expiresAt: 1000,
  ...offer,
});

const offers = [
  createOffer({ id: 1, offeredAmount: 100, requestedAmount: 150 }),
  createOffer({ id: 2, offeredResource: 'iron', duration: 500 }),
  createOffer({
    id: 3,
    offeredAmount: 400,
    requestedResource: 'wheat',
    requestedAmount: 300,
    duration: 3000,
  }),
];

const noFilters = { offeredResources: [], requestedResources: [] };

const getIds = (selectedOffers: NearbyTradeOffer[]) => {
  return selectedOffers.map(({ id }) => id);
};

describe(selectTradeOffers, () => {
  test.each<[TradeOfferSort, number[]]>([
    ['trade-ratio-ascending', [3, 2, 1]],
    ['trade-ratio-descending', [1, 2, 3]],
    ['offered-amount-ascending', [1, 2, 3]],
    ['offered-amount-descending', [3, 1, 2]],
    ['requested-amount-ascending', [2, 1, 3]],
    ['requested-amount-descending', [3, 1, 2]],
    ['travel-time-ascending', [2, 1, 3]],
    ['travel-time-descending', [3, 1, 2]],
  ])('sorts by %s', (sortBy, expected) => {
    expect(getIds(selectTradeOffers(offers, noFilters, sortBy))).toStrictEqual(
      expected,
    );
  });

  test.each([
    { offeredResources: ['wood' as const], expected: [1, 3] },
    {
      offeredResources: ['wood' as const, 'iron' as const],
      expected: [1, 2, 3],
    },
    { requestedResources: ['wheat' as const], expected: [3] },
    {
      offeredResources: ['iron' as const],
      requestedResources: ['wheat' as const],
      expected: [],
    },
  ])('shows offers that match all filters', ({ expected, ...filters }) => {
    expect(
      getIds(
        selectTradeOffers(
          offers,
          { ...noFilters, ...filters },
          'offered-amount-ascending',
        ),
      ),
    ).toStrictEqual(expected);
  });
});

describe(getDeliveryObstacle, () => {
  const resources = { wood: 500, clay: 0, iron: 0, wheat: 0 };

  test.each([
    ['wood' as const, 500, 500, null],
    ['wood' as const, 501, 1000, 'Not enough resources'],
    ['wood' as const, 500, 499, 'Not enough merchants'],
    ['clay' as const, 1, 0, 'Not enough resources'],
  ])(
    'sending %s: %d with room for %d',
    (resource, amount, capacity, expected) => {
      expect(getDeliveryObstacle(resource, amount, resources, capacity)).toBe(
        expected,
      );
    },
  );
});

describe(createTradeOfferFormSchema, () => {
  const offer = {
    offeredResource: 'wood',
    offeredAmount: 500,
    requestedResource: 'clay',
    requestedAmount: 1000,
  };

  test.each([
    { reason: 'merchants can carry it', change: {}, isValid: true },
    {
      reason: 'merchants can not carry it',
      change: { offeredAmount: 501 },
      isValid: false,
    },
    {
      reason: 'it asks for the same resource',
      change: { requestedResource: 'wood' },
      isValid: false,
    },
    {
      reason: 'it asks for nothing in return',
      change: { requestedAmount: 0 },
      isValid: false,
    },
  ])('an offer is valid ($isValid) if $reason', ({ change, isValid }) => {
    const { success } = createTradeOfferFormSchema(500).safeParse({
      ...offer,
      ...change,
    });

    expect(success).toBe(isValid);
  });
});
