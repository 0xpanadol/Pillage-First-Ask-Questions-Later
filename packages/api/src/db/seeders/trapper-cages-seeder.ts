import { z } from 'zod';
import { calculateTrapperCapacity } from '@pillage-first/game-assets/utils/trapper';
import { buildingFieldSchema } from '@pillage-first/types/models/building-field';
import { villageSchema } from '@pillage-first/types/models/village';
import type { DbFacade } from '@pillage-first/utils/facades/database';
import { batchInsert } from '../utils/batch-insert';

export const trapperCagesSeeder = (database: DbFacade): void => {
  const trappers = database.selectObjects({
    sql: `
      SELECT bf.village_id AS villageId, bf.level
      FROM
        building_fields bf
          JOIN building_ids bi ON bi.id = bf.building_id
      WHERE
        bi.building = 'TRAPPER'
        AND bf.level > 0;
    `,
    schema: z.strictObject({
      villageId: villageSchema.shape.id,
      level: buildingFieldSchema.shape.level,
    }),
  });

  batchInsert(
    database,
    'trapper_cages',
    ['village_id', 'amount'],
    trappers.map(({ villageId, level }) => [
      villageId,
      calculateTrapperCapacity(level),
    ]),
  );
};
