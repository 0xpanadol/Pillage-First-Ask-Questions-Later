import { z } from 'zod';
import { playerBreweryDtoSchema } from '@pillage-first/types/dtos/brewery';
import { brewSchema } from '@pillage-first/types/models/celebration';
import { getPlayerBrewery, startBreweryCelebration } from '../../utils/brewery';
import { createController } from '../controller';
import { celebrationPathSchema } from './schemas/celebration-schemas';

export const getBrewery = createController('/me/brewery', {
  summary: 'Get the Brewery level and the active Brewery celebration',
  response: playerBreweryDtoSchema,
})(({ database, context: { playerId } }) => {
  return getPlayerBrewery(database, playerId, Date.now());
});

export const startVillageBreweryCelebration = createController(
  '/villages/:villageId/brewery-celebration',
  'post',
  {
    summary: 'Start a Brewery celebration',
    requestParams: { path: celebrationPathSchema },
    requestBody: z.strictObject({ brew: brewSchema }),
  },
)(
  ({
    database,
    context: { playerId },
    path: { villageId },
    body: { brew },
  }) => {
    database.transaction((tx) => {
      startBreweryCelebration(tx, playerId, villageId, brew, Date.now());
    });
  },
);
