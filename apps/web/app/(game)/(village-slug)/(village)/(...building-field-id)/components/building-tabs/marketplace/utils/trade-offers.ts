import type { Resource, Resources } from '@pillage-first/types/models/resource';
import {
  type NearbyTradeOffer,
  type NewTradeOffer,
  newTradeOfferSchema,
} from '@pillage-first/types/models/trade-offer';

type Comparator = (a: NearbyTradeOffer, b: NearbyTradeOffer) => number;

// How much has to be paid for every resource on offer.
export const getTradeRatio = ({
  offeredAmount,
  requestedAmount,
}: Pick<NewTradeOffer, 'offeredAmount' | 'requestedAmount'>): number => {
  return requestedAmount / offeredAmount;
};

const ascending = (
  getValue: (offer: NearbyTradeOffer) => number,
): Comparator => {
  return (a, b) => getValue(a) - getValue(b);
};

const descending = (
  getValue: (offer: NearbyTradeOffer) => number,
): Comparator => {
  return (a, b) => getValue(b) - getValue(a);
};

const tradeOfferComparators = {
  'trade-ratio-ascending': ascending(getTradeRatio),
  'trade-ratio-descending': descending(getTradeRatio),
  'offered-amount-ascending': ascending((offer) => offer.offeredAmount),
  'offered-amount-descending': descending((offer) => offer.offeredAmount),
  'requested-amount-ascending': ascending((offer) => offer.requestedAmount),
  'requested-amount-descending': descending((offer) => offer.requestedAmount),
  'travel-time-ascending': ascending((offer) => offer.duration),
  'travel-time-descending': descending((offer) => offer.duration),
} satisfies Record<string, Comparator>;

export type TradeOfferSort = keyof typeof tradeOfferComparators;

export type TradeOfferFilters = {
  offeredResources: Resource[];
  requestedResources: Resource[];
};

const isResourceVisible = (resource: Resource, filters: Resource[]) => {
  return filters.length === 0 || filters.includes(resource);
};

// Filters without any resources let everything through.
export const selectTradeOffers = (
  offers: NearbyTradeOffer[],
  { offeredResources, requestedResources }: TradeOfferFilters,
  sortBy: TradeOfferSort,
): NearbyTradeOffer[] => {
  return offers
    .filter(({ offeredResource, requestedResource }) => {
      return (
        isResourceVisible(offeredResource, offeredResources) &&
        isResourceVisible(requestedResource, requestedResources)
      );
    })
    .toSorted(tradeOfferComparators[sortBy]);
};

// t('Not enough resources')
// t('Not enough merchants')

export const getDeliveryObstacle = (
  resource: Resource,
  amount: number,
  availableResources: Resources,
  availableCapacity: number,
): 'Not enough resources' | 'Not enough merchants' | null => {
  if (amount > availableResources[resource]) {
    return 'Not enough resources';
  }

  if (amount > availableCapacity) {
    return 'Not enough merchants';
  }

  return null;
};

export const createTradeOfferFormSchema = (totalCapacity: number) => {
  return newTradeOfferSchema.refine(
    ({ offeredAmount }) => offeredAmount <= totalCapacity,
    { message: 'Not enough merchant capacity', path: ['offeredAmount'] },
  );
};
