import { z } from 'zod';
import { factionOverviewDtoSchema } from '@pillage-first/types/dtos/faction';
import { selectFactionOverviewsQuery } from '../../queries/faction-queries';
import { createController } from '../controller';
import { mapFactionOverviewRowToDto } from './mappers/faction-mapper';
import { getFactionOverviewsRowSchema } from './schemas/faction-schemas';

export const getFactionOverviews = createController(
  '/villages/:villageId/factions',
  {
    summary: 'Get all other factions and their villages closest to this one',
    requestParams: {
      path: z.strictObject({
        villageId: z.coerce.number(),
      }),
    },
    response: z.array(factionOverviewDtoSchema),
  },
)(({ database, context: { playerId }, path: { villageId } }) => {
  const rows = database.selectObjects({
    sql: selectFactionOverviewsQuery,
    bind: {
      $player_id: playerId,
      $village_id: villageId,
    },
    schema: getFactionOverviewsRowSchema,
  });

  return rows.map(mapFactionOverviewRowToDto);
});
