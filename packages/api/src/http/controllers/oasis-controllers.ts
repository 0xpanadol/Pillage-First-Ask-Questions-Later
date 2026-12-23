import { z } from 'zod';
import { tileIdSchema } from '@pillage-first/types/models/tile';
import { villageSchema } from '@pillage-first/types/models/village';
import { selectVillageIdByTileIdQuery } from '../../queries/village-queries';
import { createEvents } from '../../utils/create-event';
import { abandonOasisOfVillage } from '../../utils/oasis';
import { createController } from '../controller';

export const abandonOasis = createController(
  '/tiles/:tileId/oasis/:oasisTileId',
  'delete',
  {
    summary: 'Abandon oasis',
    requestParams: {
      path: z.strictObject({
        tileId: z.coerce.number().pipe(tileIdSchema),
        oasisTileId: z.coerce.number().pipe(tileIdSchema),
      }),
    },
  },
)(({ database, path: { oasisTileId, tileId } }) => {
  database.transaction((db) => {
    const villageId = db.selectValue({
      sql: selectVillageIdByTileIdQuery,
      bind: {
        $tile_id: tileId,
      },
      schema: villageSchema.shape.id,
    })!;

    abandonOasisOfVillage(createEvents, db, villageId, oasisTileId, Date.now());
  });
});
