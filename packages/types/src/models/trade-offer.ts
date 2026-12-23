import { z } from 'zod';
import { resourceSchema } from './resource';
import { villageSchema } from './village';

const tradeTermsSchema = z.strictObject({
  offeredResource: resourceSchema,
  offeredAmount: z.int().positive(),
  requestedResource: resourceSchema,
  requestedAmount: z.int().positive(),
});

export const newTradeOfferSchema = tradeTermsSchema.refine(
  ({ offeredResource, requestedResource }) =>
    offeredResource !== requestedResource,
  {
    message: 'Resources can only be traded for a different one',
    path: ['requestedResource'],
  },
);

export const tradeOfferSchema = z.strictObject({
  id: z.number(),
  ...tradeTermsSchema.shape,
});

export const nearbyTradeOfferSchema = z.strictObject({
  ...tradeOfferSchema.shape,
  villageName: villageSchema.shape.name,
  coordinates: villageSchema.shape.coordinates,
  // How long it takes for the merchants of the village to arrive.
  duration: z.number(),
  expiresAt: z.number(),
});

export type NewTradeOffer = z.infer<typeof newTradeOfferSchema>;
export type TradeOffer = z.infer<typeof tradeOfferSchema>;
export type NearbyTradeOffer = z.infer<typeof nearbyTradeOfferSchema>;
