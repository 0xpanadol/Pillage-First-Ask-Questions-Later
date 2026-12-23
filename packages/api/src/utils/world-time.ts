import type { DbFacade } from '@pillage-first/utils/facades/database';
import { triggerKick } from '../http/events/scheduler/scheduler-signal';
import {
  selectWorldPausedAtQuery,
  shiftTimestampQueries,
  updateWorldPausedAtQuery,
} from '../queries/world-time-queries';
import { nullableNumberSchema } from './zod/primitive-schemas';

export const getWorldPausedAt = (database: DbFacade): number | null => {
  return (
    database.selectValue({
      sql: selectWorldPausedAtQuery,
      schema: nullableNumberSchema,
    }) ?? null
  );
};

// Moving everything at once keeps the order of events and the time between
// them, so the game world can't tell that anything happened.
const shiftWorldTime = (database: DbFacade, offset: number): void => {
  for (const sql of shiftTimestampQueries) {
    database.exec({ sql, bind: { $offset: offset } });
  }
};

export const pauseWorld = (database: DbFacade, timestamp: number): void => {
  if (getWorldPausedAt(database) !== null) {
    throw new Error('Game world is already paused');
  }

  database.exec({
    sql: updateWorldPausedAtQuery,
    bind: { $paused_at: timestamp },
  });

  triggerKick();
};

// The game world continues from the moment it was paused.
export const resumeWorld = (database: DbFacade, timestamp: number): void => {
  const pausedAt = getWorldPausedAt(database);

  if (pausedAt === null) {
    throw new Error('Game world is not paused');
  }

  database.transaction((tx) => {
    // Clocks of devices may be set back in the meantime.
    shiftWorldTime(tx, Math.max(0, timestamp - pausedAt));
    tx.exec({ sql: updateWorldPausedAtQuery, bind: { $paused_at: null } });
  });

  triggerKick();
};

// Whatever would've happened by then is due now, so the scheduler catches up
// just like it does after the game was closed for that long.
export const skipWorldTime = (database: DbFacade, duration: number): void => {
  database.transaction((tx) => {
    shiftWorldTime(tx, -duration);
  });

  triggerKick();
};
