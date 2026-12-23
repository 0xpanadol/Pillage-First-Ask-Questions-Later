import { celebrationSchema } from '@pillage-first/types/models/celebration';
import type { DbFacade } from '@pillage-first/utils/facades/database';
import { celebrationSettingsRowSchema } from './zod/celebration-schemas';

export const getCelebrationSettings = (database: DbFacade) => {
  return database.selectObject({
    sql: `
      SELECT s.speed, d.is_free_celebrations_enabled AS isFree,
        d.is_instant_celebrations_enabled AS isInstant
      FROM servers s CROSS JOIN developer_settings d
      LIMIT 1;
    `,
    schema: celebrationSettingsRowSchema,
  })!;
};

export const getActiveCelebration = (
  database: DbFacade,
  villageId: number,
  now: number,
) => {
  return (
    database.selectObject({
      sql: `
      SELECT celebration_type AS celebrationType, celebration_ends_at AS endsAt
      FROM villages
      WHERE id = $village_id AND celebration_ends_at > $now;
    `,
      bind: { $village_id: villageId, $now: now },
      schema: celebrationSchema,
    }) ?? null
  );
};
