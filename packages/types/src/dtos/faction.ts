import { z } from 'zod';
import { factionSchema } from '../models/faction';
import { villageSchema } from '../models/village';

export const factionOverviewDtoSchema = z.strictObject({
  faction: factionSchema.exclude(['player']),
  playerCount: z.int().nonnegative(),
  villageCount: z.int().nonnegative(),
  population: z.int().nonnegative(),
  // Factions without any players don't have villages either.
  closestVillage: z
    .strictObject({
      id: villageSchema.shape.id,
      tileId: villageSchema.shape.tileId,
      name: villageSchema.shape.name,
      coordinates: villageSchema.shape.coordinates,
    })
    .nullable(),
});

export type FactionOverviewDto = z.infer<typeof factionOverviewDtoSchema>;
