import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { z } from 'zod';
import {
  getTestVillage,
  prepareTestDatabase,
} from '@pillage-first/api/testing';
import type { DbFacade } from '@pillage-first/utils/facades/database';
import {
  registerKickCallback,
  resetSchedulerSignalForTesting,
} from '../../http/events/scheduler/scheduler-signal';
import { timestampColumns } from '../../queries/world-time-queries';
import { calculateResourceSiteResourcesAt } from '../resource-site';
import {
  getWorldPausedAt,
  pauseWorld,
  resumeWorld,
  skipWorldTime,
} from '../world-time';
import { getEvents } from './npc-helpers';

const now = Date.now();
const hour = 3_600_000;

const getTimestamps = (database: DbFacade) => {
  return timestampColumns.map(([table, column]) => {
    return database.selectValues({
      sql: `SELECT ${column} FROM ${table} ORDER BY ${column};`,
      schema: z.number().nullable(),
    });
  });
};

const shift = (
  timestamps: ReturnType<typeof getTimestamps>,
  offset: number,
) => {
  return timestamps.map((values) => {
    return values.map((value) => (value === null ? null : value + offset));
  });
};

const kick = vi.fn();

beforeEach(() => {
  kick.mockReset();
  registerKickCallback(kick);
});

afterEach(() => {
  resetSchedulerSignalForTesting();
});

test('knows every timestamp of the database', async () => {
  using database = await prepareTestDatabase();

  const columns = database.selectObjects({
    sql: `
      SELECT m.name AS table_name, c.name AS column_name
      FROM sqlite_schema m JOIN pragma_table_info(m.name) c
      WHERE m.type = 'table' AND (c.name GLOB '*_at' OR c.name GLOB '*timestamp*');
    `,
    schema: z.strictObject({ table_name: z.string(), column_name: z.string() }),
  });

  const expectedColumns = [
    ...timestampColumns.map((column) => column.join('.')),
    // This one has nothing to do with time in the game world.
    'gameplay_settings.paused_at',
  ];

  expect(
    columns
      .map(({ table_name, column_name }) => `${table_name}.${column_name}`)
      .toSorted(),
  ).toStrictEqual(expectedColumns.toSorted());
});

describe(skipWorldTime, () => {
  test('brings everything closer by the same amount of time', async () => {
    using database = await prepareTestDatabase();
    const before = getTimestamps(database);

    skipWorldTime(database, hour);

    expect(getTimestamps(database)).toStrictEqual(shift(before, -hour));
    expect(kick).toHaveBeenCalledOnce();
  });

  test('lets villages produce resources in the meantime', async () => {
    using database = await prepareTestDatabase();
    const { tileId } = getTestVillage(database);
    const expected = calculateResourceSiteResourcesAt(
      database,
      tileId,
      now + hour,
    );

    skipWorldTime(database, hour);

    expect(
      calculateResourceSiteResourcesAt(database, tileId, now),
    ).toMatchObject({
      currentWood: expected.currentWood,
      currentWheat: expected.currentWheat,
    });
    expect(expected.currentWood).toBeGreaterThan(
      calculateResourceSiteResourcesAt(database, tileId, now - hour)
        .currentWood,
    );
  });
});

describe(pauseWorld, () => {
  test('remembers when the game world was paused', async () => {
    using database = await prepareTestDatabase();
    const before = getTimestamps(database);

    expect(getWorldPausedAt(database)).toBeNull();

    pauseWorld(database, now);

    expect(getWorldPausedAt(database)).toBe(now);
    expect(getTimestamps(database)).toStrictEqual(before);
    expect(kick).toHaveBeenCalledOnce();
  });

  test('fails if the game world is already paused', async () => {
    using database = await prepareTestDatabase();

    pauseWorld(database, now);

    expect(() => pauseWorld(database, now + hour)).toThrow(
      'Game world is already paused',
    );
    expect(getWorldPausedAt(database)).toBe(now);
  });
});

describe(resumeWorld, () => {
  test('continues right where the game world was paused', async () => {
    using database = await prepareTestDatabase();
    const before = getTimestamps(database);
    const [activity] = getEvents(database, 'npcActivity');

    pauseWorld(database, now);
    resumeWorld(database, now + 24 * hour);

    expect(getTimestamps(database)).toStrictEqual(shift(before, 24 * hour));
    expect(getEvents(database, 'npcActivity')).toMatchObject([
      { resolvesAt: activity.resolvesAt + 24 * hour },
    ]);
    expect(getWorldPausedAt(database)).toBeNull();
    expect(kick).toHaveBeenCalledTimes(2);
  });

  test('never goes back in time', async () => {
    using database = await prepareTestDatabase();
    const before = getTimestamps(database);

    pauseWorld(database, now);
    resumeWorld(database, now - hour);

    expect(getTimestamps(database)).toStrictEqual(before);
    expect(getWorldPausedAt(database)).toBeNull();
  });

  test('fails if the game world is not paused', async () => {
    using database = await prepareTestDatabase();

    expect(() => resumeWorld(database, now)).toThrow(
      'Game world is not paused',
    );
  });
});
