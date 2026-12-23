import { z } from 'zod';
import { factionOverviewDtoSchema } from '@pillage-first/types/dtos/faction';
import {
  nullableVillageIdSchema,
  villageSchema,
} from '@pillage-first/types/models/village';

export const getFactionOverviewsRowSchema = z.strictObject({
  faction: factionOverviewDtoSchema.shape.faction,
  player_count: factionOverviewDtoSchema.shape.playerCount,
  village_count: factionOverviewDtoSchema.shape.villageCount,
  population: factionOverviewDtoSchema.shape.population,
  village_id: nullableVillageIdSchema,
  tile_id: villageSchema.shape.tileId.nullable(),
  village_name: villageSchema.shape.name.nullable(),
  coordinates_x: villageSchema.shape.coordinates.shape.x.nullable(),
  coordinates_y: villageSchema.shape.coordinates.shape.y.nullable(),
});
