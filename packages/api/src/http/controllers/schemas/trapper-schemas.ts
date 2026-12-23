import { z } from 'zod';
import { villageSchema } from '@pillage-first/types/models/village';
import { numberSchema } from '../../../utils/zod/primitive-schemas';

export const trapperCageStatsDtoSchema = z.strictObject({
  total: numberSchema,
  free: numberSchema,
  occupied: numberSchema,
});

// The other village: where prisoners come from, or where captives are held.
export const trappedTroopsRequestSchema = z.strictObject({
  villageId: villageSchema.shape.id,
});
