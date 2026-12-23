import { z } from 'zod';
import { coordinatesSchema } from '@pillage-first/types/models/coordinates';
import {
  nearbyTradeOfferSchema,
  tradeOfferSchema,
} from '@pillage-first/types/models/trade-offer';
import { villageSchema } from '@pillage-first/types/models/village';
import { merchantMovementStatsSchema } from '../marketplace';
import { factionReputationRowSchema } from './npc-schemas';

export const tradeOfferRowSchema = z.strictObject({
  ...tradeOfferSchema.shape,
  villageId: villageSchema.shape.id,
  tileId: villageSchema.shape.tileId,
  ...coordinatesSchema.shape,
});

export type TradeOfferRow = z.infer<typeof tradeOfferRowSchema>;

export const nearbyTradeOfferRowSchema = z.strictObject({
  ...nearbyTradeOfferSchema.omit({ coordinates: true, duration: true }).shape,
  ...coordinatesSchema.shape,
  tileId: villageSchema.shape.tileId,
  ...merchantMovementStatsSchema.shape,
});

export const nearbyTraderRowSchema = z.strictObject({
  id: villageSchema.shape.id,
  tileId: villageSchema.shape.tileId,
  ...coordinatesSchema.shape,
  reputation: factionReputationRowSchema.shape.reputation,
});
