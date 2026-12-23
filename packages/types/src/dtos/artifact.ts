import { z } from 'zod';
import { coordinatesSchema } from '../models/coordinates';
import { heroItemSchema } from '../models/hero-item';
import { villageSchema } from '../models/village';

export const capturableArtifactDtoSchema = z.strictObject({
  itemId: heroItemSchema.shape.id,
  distance: z.number(),
  village: z.strictObject({
    name: villageSchema.shape.name,
    coordinates: coordinatesSchema,
  }),
  player: z.strictObject({
    name: z.string(),
    slug: z.string(),
  }),
});

export type CapturableArtifactDto = z.infer<typeof capturableArtifactDtoSchema>;

export const treasuryArtifactDtoSchema = z.strictObject({
  itemId: heroItemSchema.shape.id,
  villageId: villageSchema.shape.id,
  // Artifacts that are already active don't have to wait for anything.
  activatesAt: z.number().nullable(),
});

export type TreasuryArtifactDto = z.infer<typeof treasuryArtifactDtoSchema>;
