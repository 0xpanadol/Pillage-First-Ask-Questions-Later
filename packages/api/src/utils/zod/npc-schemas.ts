import { z } from 'zod';
import { coordinatesSchema } from '@pillage-first/types/models/coordinates';
import { mapSizeSchema } from '@pillage-first/types/models/server';
import { tribeSchema } from '@pillage-first/types/models/tribe';
import { troopAmountsSchema } from '@pillage-first/types/models/troop';
import { villageSchema } from '@pillage-first/types/models/village';
import { numberSchema } from './primitive-schemas';

export const troopAmountsJsonSchema = z
  .string()
  .transform((value) => troopAmountsSchema.parse(JSON.parse(value)));

export const playerVillageRowSchema = z.strictObject({
  id: villageSchema.shape.id,
  tileId: villageSchema.shape.tileId,
  ...coordinatesSchema.shape,
  population: numberSchema,
});

export type PlayerVillage = z.infer<typeof playerVillageRowSchema>;

export const factionReputationRowSchema = z.strictObject({
  factionId: numberSchema,
  reputation: numberSchema,
});

export const npcNeighbourRowSchema = z.strictObject({
  ...playerVillageRowSchema.shape,
  ...factionReputationRowSchema.shape,
});

export const npcVillageRowSchema = z.strictObject({
  tileId: villageSchema.shape.tileId,
  ...coordinatesSchema.shape,
  tribe: tribeSchema,
  resourceFieldComposition: villageSchema.shape.resourceFieldComposition,
  seed: z.string(),
  mapSize: mapSizeSchema,
});

export type NpcVillage = z.infer<typeof npcVillageRowSchema>;

export const allyToRecallRowSchema = z.strictObject({
  hostVillageId: villageSchema.shape.id,
  hostTileId: villageSchema.shape.tileId,
  homeTileId: villageSchema.shape.tileId,
  troops: troopAmountsJsonSchema,
});
