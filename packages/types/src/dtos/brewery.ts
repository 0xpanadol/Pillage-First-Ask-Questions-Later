import { z } from 'zod';
import { breweryCelebrationSchema } from '../models/celebration';

export const playerBreweryDtoSchema = z.strictObject({
  // The highest Brewery of all villages decides how strong the brews are.
  level: z.int().nonnegative(),
  celebration: breweryCelebrationSchema.nullable(),
});

export type PlayerBreweryDto = z.infer<typeof playerBreweryDtoSchema>;
