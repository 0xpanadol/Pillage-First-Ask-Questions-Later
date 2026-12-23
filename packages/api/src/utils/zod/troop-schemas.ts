import { z } from 'zod';
import { troopAmountsSchema } from '@pillage-first/types/models/troop';

export const troopAmountsJsonSchema = z
  .string()
  .transform((value): unknown => JSON.parse(value))
  .pipe(troopAmountsSchema);
