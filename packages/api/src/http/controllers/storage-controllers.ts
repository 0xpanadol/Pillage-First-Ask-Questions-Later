import { z } from 'zod';
import { villageStorageDtoSchema } from '@pillage-first/types/dtos/village';
import { calculateVillageStorageAt } from '../../utils/storage';
import { getVillageTileId } from '../../utils/village';
import { createController } from '../controller';

export const getVillageStorage = createController(
  '/villages/:villageId/storage',
  {
    summary: 'Get village storage and incoming resource forecasts',
    requestParams: { path: z.strictObject({ villageId: z.coerce.number() }) },
    response: villageStorageDtoSchema,
  },
)(({ database, path: { villageId } }) => {
  const calculatedAt = Date.now();
  const tileId = getVillageTileId(database, villageId);
  const resources = calculateVillageStorageAt(
    database,
    { id: villageId, tileId },
    calculatedAt,
  );

  return {
    calculatedAt,
    resources: resources.map(({ resource, incoming, fullAt, emptyAt }) => ({
      resource,
      incoming,
      fullAt,
      emptyAt,
    })),
  };
});
