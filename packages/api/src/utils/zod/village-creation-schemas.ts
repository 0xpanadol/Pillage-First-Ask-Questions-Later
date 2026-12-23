import { z } from 'zod';
import { resourceFieldCompositionSchema } from '@pillage-first/types/models/resource-field-composition';
import { tribeSchema } from '@pillage-first/types/models/tribe';

export const villageFoundationRowSchema = z.strictObject({
  tribe: tribeSchema,
  resourceFieldComposition: resourceFieldCompositionSchema,
});

export type VillageFoundation = z.infer<typeof villageFoundationRowSchema>;
