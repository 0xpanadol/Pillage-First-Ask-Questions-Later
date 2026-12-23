import type { z } from 'zod';
import type { FactionOverviewDto } from '@pillage-first/types/dtos/faction';
import type { getFactionOverviewsRowSchema } from '../schemas/faction-schemas';

export const mapFactionOverviewRowToDto = (
  row: z.infer<typeof getFactionOverviewsRowSchema>,
): FactionOverviewDto => ({
  faction: row.faction,
  playerCount: row.player_count,
  villageCount: row.village_count,
  population: row.population,
  closestVillage:
    row.village_id === null
      ? null
      : {
          id: row.village_id,
          tileId: row.tile_id!,
          name: row.village_name!,
          coordinates: { x: row.coordinates_x!, y: row.coordinates_y! },
        },
});
