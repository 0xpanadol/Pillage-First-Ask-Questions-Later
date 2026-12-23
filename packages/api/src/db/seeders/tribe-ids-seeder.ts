import { TRIBES } from '@pillage-first/types/models/tribe';
import type { DbFacade } from '@pillage-first/utils/facades/database';
import { batchInsert } from '../utils/batch-insert';

export const tribeIdsSeeder = (database: DbFacade): void => {
  batchInsert(
    database,
    'tribe_ids',
    ['tribe'],
    TRIBES.map((tribe) => [tribe]),
  );
};
