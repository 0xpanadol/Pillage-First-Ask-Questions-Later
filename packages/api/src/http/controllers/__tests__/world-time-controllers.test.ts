import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { prepareTestDatabase } from '@pillage-first/api/testing';
import { MAX_TIME_SKIP_DURATION } from '@pillage-first/types/dtos/world-time';
import { getGameplaySettings } from '../../../utils/gameplay-settings';
import { matchRoute } from '../../route-matcher';
import {
  pauseWorld,
  resumeWorld,
  skipWorldTime,
} from '../world-time-controllers';
import { createControllerArgs } from './utils/controller-args';

const now = 1_000_000;
const hour = 3_600_000;

describe('world-time-controllers', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  test('pauseWorld and resumeWorld should keep the time that was left', async () => {
    using database = await prepareTestDatabase();
    const settings = getGameplaySettings(database);

    pauseWorld(database, createControllerArgs<'/server/pause', 'post'>({}));

    expect(getGameplaySettings(database)).toStrictEqual({
      ...settings,
      pausedAt: now,
    });

    vi.setSystemTime(now + hour);
    resumeWorld(database, createControllerArgs<'/server/resume', 'post'>({}));

    expect(getGameplaySettings(database)).toStrictEqual({
      ...settings,
      protectionEndsAt: settings.protectionEndsAt + hour,
    });
  });

  test('skipWorldTime should shorten the time that is left', async () => {
    using database = await prepareTestDatabase();
    const { protectionEndsAt } = getGameplaySettings(database);

    skipWorldTime(
      database,
      createControllerArgs<'/server/skip-time', 'post'>({
        body: { duration: hour },
      }),
    );

    expect(getGameplaySettings(database).protectionEndsAt).toBe(
      protectionEndsAt - hour,
    );
  });

  test.each([-hour, 0, 1.5, MAX_TIME_SKIP_DURATION + 1])(
    'skipWorldTime should refuse to skip %d ms',
    (duration) => {
      expect(() => {
        matchRoute('/server/skip-time', 'POST', { duration }, { playerId: 1 });
      }).toThrow();
    },
  );
});
