import { z } from 'zod';
import { resourcesSchema } from '@pillage-first/types/models/resource';
import { tileIdSchema } from '@pillage-first/types/models/tile';
import { troopAmountsSchema } from '@pillage-first/types/models/troop';
import {
  nullableVillageIdSchema,
  villageSchema,
} from '@pillage-first/types/models/village';

export const successorVillageRowSchema = z.strictObject({
  villageId: villageSchema.shape.id,
  tileId: villageSchema.shape.tileId,
});

export const separatedTroopsRowSchema = z.strictObject({
  tileId: tileIdSchema,
  homeTileId: tileIdSchema,
  hostVillageId: nullableVillageIdSchema,
  homeVillageId: nullableVillageIdSchema,
  troops: z
    .string()
    .transform((value): unknown => JSON.parse(value))
    .pipe(troopAmountsSchema),
});

export const incomingResourceTransferRowSchema = z.strictObject({
  villageId: villageSchema.shape.id,
  originTileId: tileIdSchema,
  ...resourcesSchema.shape,
});
