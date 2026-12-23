import {
  NPC_MAX_BUYERS_PER_TRADE_OFFER,
  NPC_MAX_TRADED_STOCK_SHARE,
  NPC_NEARBY_TRADE_OFFER_AMOUNT,
  NPC_TRADE_OFFER_MAX_DURATION,
  NPC_TRADE_OFFER_MIN_DURATION,
  npcTradeAmountShare,
  npcTradeRatios,
} from '@pillage-first/game-assets/npc';
import { PLAYER_ID } from '@pillage-first/game-assets/player';
import { reputationLevels } from '@pillage-first/game-assets/reputation';
import type { Coordinates } from '@pillage-first/types/models/coordinates';
import { resourceSchema } from '@pillage-first/types/models/resource';
import type {
  NearbyTradeOffer,
  NewTradeOffer,
} from '@pillage-first/types/models/trade-offer';
import type { DbFacade } from '@pillage-first/utils/facades/database';
import {
  calculateDistanceBetweenPoints,
  randomFloat,
  randomInt,
} from '@pillage-first/utils/math';
import {
  randomArrayElement,
  randomWeightedArrayElement,
} from '@pillage-first/utils/random';
import { getReputationLevel } from '@pillage-first/utils/reputation';
import type { CreateEvents } from '../http/events/resolver';
import {
  deleteStaleNpcTradeOffersQuery,
  selectNearbyTradeOfferCountQuery,
  selectNearbyTradeOffersQuery,
  selectNearbyTradersQuery,
  selectNpcTradeOfferQuery,
  selectPlayerTradeOffersQuery,
} from '../queries/trade-offer-queries';
import {
  calculateMerchantMovementDuration,
  getVillageMerchantStats,
} from './marketplace';
import { getNpcReachBindings } from './npc-neighbours';
import { getServerSpeed } from './server';
import {
  canDeliver,
  deleteTradeOffer,
  fulfilTradeOffer,
  getTradableResources,
  insertTradeOffers,
  type TradingVillage,
} from './trade-offers';
import type { PlayerVillage } from './zod/npc-schemas';
import { numberSchema } from './zod/primitive-schemas';
import {
  nearbyTradeOfferRowSchema,
  nearbyTraderRowSchema,
  tradeOfferRowSchema,
} from './zod/trade-offer-schemas';

const TRADED_AMOUNT_STEP = 5;

const lowestTradingReputation = Math.min(
  ...[...npcTradeRatios.keys()].map((level) => reputationLevels.get(level)!),
);

type Trader = ReturnType<typeof getNearbyTraders>[number];

const roundTradedAmount = (amount: number): number => {
  return Math.floor(amount / TRADED_AMOUNT_STEP) * TRADED_AMOUNT_STEP;
};

const getNearbyTraders = (database: DbFacade, { x, y }: Coordinates) => {
  const traders = database.selectObjects({
    sql: selectNearbyTradersQuery,
    bind: {
      ...getNpcReachBindings(database, { x, y }),
      $min_reputation: lowestTradingReputation,
    },
    schema: nearbyTraderRowSchema,
  });

  return traders.map(({ id, tileId, reputation, ...coordinates }) => ({
    id,
    tileId,
    distance: calculateDistanceBetweenPoints({ x, y }, coordinates),
    tradeRatio: npcTradeRatios.get(getReputationLevel(reputation))!,
  }));
};

const pickTraders = (traders: Trader[], amount: number): Trader[] => {
  const pickedTraders = new Set<Trader>();

  while (pickedTraders.size < Math.min(amount, traders.length)) {
    const trader = randomWeightedArrayElement(
      traders.filter((trader) => !pickedTraders.has(trader)),
      ({ distance }) => 1 / distance,
    )!;

    pickedTraders.add(trader);
  }

  return [...pickedTraders];
};

const planTradeOffer = (
  database: DbFacade,
  { id, tileId, tradeRatio }: Trader,
  buyerCapacity: number,
  timestamp: number,
): NewTradeOffer | null => {
  const { merchant, marketplaceLevel } = getVillageMerchantStats(database, id);
  const stock = getTradableResources(database, tileId, timestamp);

  // They'd rather give away what they have the most of.
  const offeredResource = randomWeightedArrayElement(
    resourceSchema.options,
    (resource) => stock[resource],
  )!;
  const requestedResource = randomArrayElement(
    resourceSchema.options.filter((resource) => resource !== offeredResource),
  );

  const ratio = randomFloat(...tradeRatio);
  const highestAmount = Math.min(
    stock[offeredResource] * NPC_MAX_TRADED_STOCK_SHARE,
    marketplaceLevel * merchant.merchantCapacity,
    // Offers that the player could never pay for are of no use to anyone.
    buyerCapacity / ratio,
  );
  const offeredAmount = roundTradedAmount(
    highestAmount * randomFloat(...npcTradeAmountShare),
  );
  const requestedAmount = roundTradedAmount(offeredAmount * ratio);

  if (offeredAmount === 0 || requestedAmount === 0) {
    return null;
  }

  return { offeredResource, offeredAmount, requestedResource, requestedAmount };
};

const postNpcTradeOffers = (
  database: DbFacade,
  village: PlayerVillage,
  amount: number,
  timestamp: number,
): void => {
  const { merchant, marketplaceLevel } = getVillageMerchantStats(
    database,
    village.id,
  );
  const speed = getServerSpeed(database);
  const traders = pickTraders(getNearbyTraders(database, village), amount);

  const offers = traders.flatMap((trader) => {
    const offer = planTradeOffer(
      database,
      trader,
      marketplaceLevel * merchant.merchantCapacity,
      timestamp,
    );

    if (!offer) {
      return [];
    }

    const duration =
      randomInt(NPC_TRADE_OFFER_MIN_DURATION, NPC_TRADE_OFFER_MAX_DURATION) /
      speed;

    return {
      ...offer,
      villageId: trader.id,
      expiresAt: Math.ceil(timestamp + duration),
    };
  });

  insertTradeOffers(database, offers);
};

const removeStaleNpcTradeOffers = (
  database: DbFacade,
  timestamp: number,
): void => {
  database.exec({
    sql: deleteStaleNpcTradeOffersQuery,
    bind: {
      $now: timestamp,
      $player_id: PLAYER_ID,
      $min_reputation: lowestTradingReputation,
    },
  });
};

// Nobody needs to know about offers until the player looks for them.
export const getNearbyTradeOffers = (
  database: DbFacade,
  village: PlayerVillage,
  timestamp: number,
): NearbyTradeOffer[] => {
  removeStaleNpcTradeOffers(database, timestamp);

  const bind = getNpcReachBindings(database, village);
  const offerAmount = database.selectValue({
    sql: selectNearbyTradeOfferCountQuery,
    bind,
    schema: numberSchema,
  })!;

  if (offerAmount < NPC_NEARBY_TRADE_OFFER_AMOUNT) {
    postNpcTradeOffers(
      database,
      village,
      NPC_NEARBY_TRADE_OFFER_AMOUNT - offerAmount,
      timestamp,
    );
  }

  const offers = database.selectObjects({
    sql: selectNearbyTradeOffersQuery,
    bind,
    schema: nearbyTradeOfferRowSchema,
  });

  return offers.map(({ x, y, tileId, tribe, mapSize, speed, ...offer }) => ({
    ...offer,
    coordinates: { x, y },
    duration: calculateMerchantMovementDuration(
      { tribe, mapSize, speed },
      tileId,
      village.tileId,
    ),
  }));
};

export const acceptNpcTradeOffer = (
  database: DbFacade,
  createEvents: CreateEvents,
  buyer: TradingVillage,
  offerId: number,
  timestamp: number,
): { isAccepted: boolean } => {
  removeStaleNpcTradeOffers(database, timestamp);

  const offer = database.selectObject({
    sql: selectNpcTradeOfferQuery,
    bind: { $offer_id: offerId, $player_id: PLAYER_ID },
    schema: tradeOfferRowSchema,
  });

  if (!offer) {
    return { isAccepted: false };
  }

  const { villageId, tileId, offeredResource, offeredAmount } = offer;
  const seller = { id: villageId, tileId };

  if (
    !canDeliver(database, seller, offeredResource, offeredAmount, timestamp)
  ) {
    deleteTradeOffer(database, offerId);
    return { isAccepted: false };
  }

  fulfilTradeOffer(database, createEvents, offer, buyer, timestamp);

  return { isAccepted: true };
};

// NPC players look through the offers of the player as well.
export const buyFromPlayer = (
  database: DbFacade,
  createEvents: CreateEvents,
  timestamp: number,
): TradingVillage[] => {
  const offers = database.selectObjects({
    sql: selectPlayerTradeOffersQuery,
    bind: { $player_id: PLAYER_ID },
    schema: tradeOfferRowSchema,
  });
  const sellers: TradingVillage[] = [];

  // Offers of a village are all seen by the same players, each of whom only has
  // merchants for a single trade.
  const tradersBySellerId = new Map<number, Trader[]>();
  const buyerIds = new Set<number>();

  for (const offer of offers) {
    const {
      villageId,
      tileId,
      offeredResource,
      offeredAmount,
      requestedResource,
      requestedAmount,
    } = offer;
    const seller = { id: villageId, tileId };

    if (
      !canDeliver(database, seller, offeredResource, offeredAmount, timestamp)
    ) {
      continue;
    }

    const traders =
      tradersBySellerId.get(villageId) ?? getNearbyTraders(database, offer);
    tradersBySellerId.set(villageId, traders);

    const buyer = pickTraders(
      traders.filter(({ id }) => !buyerIds.has(id)),
      NPC_MAX_BUYERS_PER_TRADE_OFFER,
    ).find((trader) => {
      return (
        offeredAmount >= requestedAmount * randomFloat(...trader.tradeRatio) &&
        canDeliver(
          database,
          trader,
          requestedResource,
          requestedAmount,
          timestamp,
        )
      );
    });

    if (buyer) {
      fulfilTradeOffer(database, createEvents, offer, buyer, timestamp);
      buyerIds.add(buyer.id);
      sellers.push(seller);
    }
  }

  return sellers;
};
