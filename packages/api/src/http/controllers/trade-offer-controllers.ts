import { z } from 'zod';
import {
  type NearbyTradeOffer,
  nearbyTradeOfferSchema,
  newTradeOfferSchema,
  tradeOfferSchema,
} from '@pillage-first/types/models/trade-offer';
import type { DbFacade } from '@pillage-first/utils/facades/database';
import { createEvents } from '../../utils/create-event';
import { getPlayerVillage } from '../../utils/npc-neighbours';
import {
  acceptNpcTradeOffer,
  getNearbyTradeOffers,
} from '../../utils/npc-trade';
import {
  createTradeOffer,
  getVillageTradeOffers,
  withdrawTradeOffer,
} from '../../utils/trade-offers';
import { createController } from '../controller';

const villagePathSchema = z.strictObject({
  villageId: z.coerce.number(),
});

const offerIdSchema = z.coerce.number();

const requirePlayerVillage = (database: DbFacade, villageId: number) => {
  const village = getPlayerVillage(database, villageId);

  if (!village) {
    throw new Error('Village does not belong to player');
  }

  return village;
};

export const listNearbyTradeOffers = createController(
  '/villages/:villageId/nearby-trade-offers',
  {
    summary: 'Get trade offers of nearby players',
    requestParams: { path: villagePathSchema },
    response: z.array(nearbyTradeOfferSchema),
  },
)(({ database, path: { villageId } }) => {
  let offers: NearbyTradeOffer[] = [];

  database.transaction((db) => {
    const village = requirePlayerVillage(db, villageId);

    offers = getNearbyTradeOffers(db, village, Date.now());
  });

  return offers;
});

export const acceptNearbyTradeOffer = createController(
  '/villages/:villageId/nearby-trade-offers/:offerId/accept',
  'post',
  {
    summary: 'Accept a trade offer of a nearby player',
    requestParams: {
      path: z.strictObject({
        ...villagePathSchema.shape,
        offerId: offerIdSchema,
      }),
    },
  },
)(({ database, path: { villageId, offerId } }) => {
  let isAccepted = false;

  database.transaction((db) => {
    const village = requirePlayerVillage(db, villageId);

    ({ isAccepted } = acceptNpcTradeOffer(
      db,
      createEvents,
      village,
      offerId,
      Date.now(),
    ));
  });

  // Offers that fell through are removed, so this can't be a part of the transaction.
  if (!isAccepted) {
    throw new Error('Trade offer is no longer available');
  }
});

export const listTradeOffers = createController(
  '/villages/:villageId/trade-offers',
  {
    summary: 'Get trade offers of a village',
    requestParams: { path: villagePathSchema },
    response: z.array(tradeOfferSchema),
  },
)(({ database, path: { villageId } }) => {
  const village = requirePlayerVillage(database, villageId);

  return getVillageTradeOffers(database, village.id);
});

export const postTradeOffer = createController(
  '/villages/:villageId/trade-offers',
  'post',
  {
    summary: 'Post a trade offer',
    requestParams: { path: villagePathSchema },
    requestBody: newTradeOfferSchema,
  },
)(({ database, path: { villageId }, body }) => {
  database.transaction((db) => {
    const village = requirePlayerVillage(db, villageId);

    createTradeOffer(db, village.id, body);
  });
});

export const deleteTradeOffer = createController(
  '/trade-offers/:offerId',
  'delete',
  {
    summary: 'Withdraw a trade offer',
    requestParams: { path: z.strictObject({ offerId: offerIdSchema }) },
  },
)(({ database, path: { offerId } }) => {
  withdrawTradeOffer(database, offerId);
});
