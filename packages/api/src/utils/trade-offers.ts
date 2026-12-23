import { PLAYER_ID } from '@pillage-first/game-assets/player';
import type { Resource, Resources } from '@pillage-first/types/models/resource';
import {
  type NewTradeOffer,
  tradeOfferSchema,
} from '@pillage-first/types/models/trade-offer';
import type { Village } from '@pillage-first/types/models/village';
import type { DbFacade } from '@pillage-first/utils/facades/database';
import type { CreateEvents } from '../http/events/resolver';
import {
  deletePlayerTradeOfferQuery,
  deleteTradeOfferQuery,
  insertTradeOffersQuery,
  selectVillageTradeOffersQuery,
} from '../queries/trade-offer-queries';
import { getMerchantAmount, getVillageMerchantStats } from './marketplace';
import { calculateResourceSiteResourcesAt } from './resource-site';
import type { TradeOfferRow } from './zod/trade-offer-schemas';

export type TradingVillage = Pick<Village, 'id' | 'tileId'>;

type TradeOfferToInsert = NewTradeOffer & {
  villageId: number;
  expiresAt: number | null;
};

export const getTradableResources = (
  database: DbFacade,
  tileId: number,
  timestamp: number,
): Resources => {
  const { currentWood, currentClay, currentIron, currentWheat } =
    calculateResourceSiteResourcesAt(database, tileId, timestamp);

  return {
    wood: currentWood,
    clay: currentClay,
    iron: currentIron,
    wheat: currentWheat,
  };
};

export const insertTradeOffers = (
  database: DbFacade,
  offers: TradeOfferToInsert[],
): void => {
  database.exec({
    sql: insertTradeOffersQuery,
    bind: { $offers: JSON.stringify(offers) },
  });
};

// Nothing is set aside for an offer, so both sides have to be able to deliver
// at the time it's accepted.
export const canDeliver = (
  database: DbFacade,
  { id, tileId }: TradingVillage,
  resource: Resource,
  amount: number,
  timestamp: number,
): boolean => {
  const { merchant, marketplaceLevel, usedMerchantAmount } =
    getVillageMerchantStats(database, id);
  const capacity =
    (marketplaceLevel - usedMerchantAmount) * merchant.merchantCapacity;

  return (
    amount <= capacity &&
    amount <= getTradableResources(database, tileId, timestamp)[resource]
  );
};

const sendTradedResource = (
  database: DbFacade,
  createEvents: CreateEvents,
  {
    origin,
    target,
    resource,
    amount,
    tradeOfferVillageId,
    timestamp,
  }: {
    origin: TradingVillage;
    target: TradingVillage;
    resource: Resource;
    amount: number;
    tradeOfferVillageId: number;
    timestamp: number;
  },
): void => {
  const { merchant } = getVillageMerchantStats(database, origin.id);
  const resources = { wood: 0, clay: 0, iron: 0, wheat: 0, [resource]: amount };

  createEvents<'resourceTransfer'>(database, {
    type: 'resourceTransfer',
    villageId: origin.id,
    targetVillageId: target.id,
    originTileId: origin.tileId,
    targetTileId: target.tileId,
    resources,
    merchantAmount: getMerchantAmount(resources, merchant.merchantCapacity),
    repeatRemaining: 0,
    repeatResources: resources,
    tradeOfferVillageId,
    startsAt: timestamp,
  });
};

export const deleteTradeOffer = (database: DbFacade, offerId: number): void => {
  database.exec({
    sql: deleteTradeOfferQuery,
    bind: { $offer_id: offerId },
  });
};

export const fulfilTradeOffer = (
  database: DbFacade,
  createEvents: CreateEvents,
  offer: TradeOfferRow,
  buyer: TradingVillage,
  timestamp: number,
): void => {
  const {
    villageId: tradeOfferVillageId,
    offeredResource,
    offeredAmount,
    requestedResource,
    requestedAmount,
  } = offer;
  const seller = { id: tradeOfferVillageId, tileId: offer.tileId };

  sendTradedResource(database, createEvents, {
    origin: buyer,
    target: seller,
    resource: requestedResource,
    amount: requestedAmount,
    tradeOfferVillageId,
    timestamp,
  });
  sendTradedResource(database, createEvents, {
    origin: seller,
    target: buyer,
    resource: offeredResource,
    amount: offeredAmount,
    tradeOfferVillageId,
    timestamp,
  });

  deleteTradeOffer(database, offer.id);
};

export const getVillageTradeOffers = (
  database: DbFacade,
  villageId: number,
) => {
  return database.selectObjects({
    sql: selectVillageTradeOffersQuery,
    bind: { $village_id: villageId },
    schema: tradeOfferSchema,
  });
};

export const createTradeOffer = (
  database: DbFacade,
  villageId: number,
  offer: NewTradeOffer,
): void => {
  const { merchant, marketplaceLevel } = getVillageMerchantStats(
    database,
    villageId,
  );

  if (offer.offeredAmount > marketplaceLevel * merchant.merchantCapacity) {
    throw new Error('Not enough merchants');
  }

  if (getVillageTradeOffers(database, villageId).length >= marketplaceLevel) {
    throw new Error('Not enough room for another trade offer');
  }

  insertTradeOffers(database, [{ ...offer, villageId, expiresAt: null }]);
};

export const withdrawTradeOffer = (
  database: DbFacade,
  offerId: number,
): void => {
  const deletedOfferId = database.selectValue({
    sql: deletePlayerTradeOfferQuery,
    bind: { $offer_id: offerId, $player_id: PLAYER_ID },
    schema: tradeOfferSchema.shape.id,
  });

  if (deletedOfferId === undefined) {
    throw new Error('Trade offer does not exist');
  }
};
