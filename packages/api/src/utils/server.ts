import { speedSchema } from '@pillage-first/types/models/server';
import type { DbFacade } from '@pillage-first/utils/facades/database';

export const getServerSpeed = (database: DbFacade) => {
  return database.selectValue({
    sql: 'SELECT speed FROM servers;',
    schema: speedSchema,
  })!;
};
