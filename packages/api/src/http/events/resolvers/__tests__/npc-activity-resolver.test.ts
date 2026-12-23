import { describe, expect, test, vi } from 'vitest';
import { z } from 'zod';
import {
  prepareTestDatabase,
  setTestBuildingLevel,
  setTestVillageResources,
} from '@pillage-first/api/testing';
import {
  BEGINNERS_PROTECTION_DURATION,
  NPC_ACTIVITY_MAX_INTERVAL,
  NPC_ACTIVITY_MIN_INTERVAL,
} from '@pillage-first/game-assets/npc';
import { createGameEventMock } from '@pillage-first/mocks/event';
import type { DbFacade } from '@pillage-first/utils/facades/database';
import { getCreationRules } from '../../../../utils/__tests__/event-resolver-helpers';
import {
  getEvents,
  mockRandom,
  setAggression,
  setupNeighbours,
} from '../../../../utils/__tests__/npc-helpers';
import { createEvents } from '../../../../utils/create-event';
import { getGameplaySettings } from '../../../../utils/gameplay-settings';
import {
  createTradeOffer,
  getVillageTradeOffers,
} from '../../../../utils/trade-offers';
import { resolveEvent } from '../../resolve-event';

const HOUR = 60 * 60 * 1000;

const getNpcActivity = (database: DbFacade) => {
  const [activity] = getEvents(database, 'npcActivity');

  return activity;
};

const selectNextEvent = (database: DbFacade) => {
  return database.selectObject({
    sql: 'SELECT id, resolves_at AS resolvesAt FROM events ORDER BY resolves_at, id LIMIT 1;',
    schema: z.strictObject({ id: z.number(), resolvesAt: z.number() }),
  });
};

describe('npcActivity', () => {
  test('starts long before the player is no longer protected', async () => {
    using database = await prepareTestDatabase();

    const { createdAt, speed } = database.selectObject({
      sql: 'SELECT created_at AS createdAt, speed FROM servers;',
      schema: z.strictObject({ createdAt: z.number(), speed: z.number() }),
    })!;

    expect(getGameplaySettings(database)).toMatchObject({
      npcAggression: 'normal',
      protectionEndsAt: createdAt + BEGINNERS_PROTECTION_DURATION / speed,
    });
    expect(getEvents(database, 'npcActivity')).toMatchObject([
      {
        villageId: null,
        resolvesAt: createdAt + NPC_ACTIVITY_MAX_INTERVAL / speed,
      },
    ]);
  });

  test('only happens once at a time', async () => {
    using database = await prepareTestDatabase();

    expect(() => {
      createEvents<'npcActivity'>(database, {
        type: 'npcActivity',
        villageId: null,
      });
    }).toThrow('NPC players are already active');
    expect(getEvents(database, 'npcActivity')).toHaveLength(1);
  });

  test.each([1, 3, 10])(
    'takes less time on a game world with speed %i',
    async (speed) => {
      using database = await prepareTestDatabase();
      database.exec({
        sql: 'UPDATE servers SET speed = $speed;',
        bind: { $speed: speed },
      });

      const rules = getCreationRules(
        database,
        createGameEventMock('npcActivity', { villageId: null }),
      );

      {
        using _random = mockRandom(0);
        expect(rules.duration(0)).toBe(NPC_ACTIVITY_MIN_INTERVAL / speed);
      }

      {
        using _random = mockRandom(0.999_999_999_9);
        expect(rules.duration(0)).toBe(NPC_ACTIVITY_MAX_INTERVAL / speed);
      }
    },
  );

  test('schedules the next activity and reports whom it affects', async () => {
    using database = await prepareTestDatabase();
    const { home } = setupNeighbours(database);
    const activity = getNpcActivity(database);

    // Nobody sends a gift, but the village is raided.
    using _random = mockRandom(0.99, 0, 0, 0.99, 0.99, 0, 0.99);

    const notify = vi.fn<NonNullable<Parameters<typeof resolveEvent>[2]>>();

    resolveEvent(database, activity.id, notify);

    expect(notify).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        eventKey: 'event:success',
        affectedVillageIds: [home.id],
        affectedTileIds: [home.tileId],
      }),
    );

    const nextActivity = getNpcActivity(database);

    expect(nextActivity.startsAt).toBe(activity.resolvesAt);
    expect(nextActivity.duration).toBeGreaterThanOrEqual(
      NPC_ACTIVITY_MIN_INTERVAL,
    );
    expect(getEvents(database, 'troopMovementRaid')).toMatchObject([
      { targetTileId: home.tileId, startsAt: activity.resolvesAt },
    ]);
  });

  test('lets NPC players buy what the player offers', async () => {
    using database = await prepareTestDatabase();
    const { home, ally } = setupNeighbours(database);
    const { id, resolvesAt } = getNpcActivity(database);
    const resources = { wood: 700, clay: 700, iron: 700, wheat: 700 };

    setAggression(database, 'peaceful');

    for (const { id: villageId, tileId } of [home, ally]) {
      setTestBuildingLevel(database, villageId, 'MARKETPLACE', 1, 32);
      setTestVillageResources(database, tileId, resources, resolvesAt);
    }

    createTradeOffer(database, home.id, {
      offeredResource: 'wood',
      offeredAmount: 500,
      requestedResource: 'clay',
      requestedAmount: 100,
    });

    // Nobody is in the mood for gifts, but everyone wants a bargain.
    using _random = mockRandom(0.99, 0);

    const notify = vi.fn<NonNullable<Parameters<typeof resolveEvent>[2]>>();

    resolveEvent(database, id, notify);

    expect(notify).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        affectedVillageIds: [home.id],
        affectedTileIds: [home.tileId],
      }),
    );
    expect(getEvents(database, 'resourceTransfer')).toMatchObject([
      { targetVillageId: home.id, tradeOfferVillageId: home.id },
      { villageId: home.id, tradeOfferVillageId: home.id },
    ]);
    expect(getVillageTradeOffers(database, home.id)).toStrictEqual([]);
  });

  test('keeps going for weeks without the player', async () => {
    using database = await prepareTestDatabase();
    setupNeighbours(database);
    setAggression(database, 'aggressive');

    vi.useFakeTimers({ now: getNpcActivity(database).resolvesAt });

    try {
      const endsAt = Date.now() + 30 * 24 * HOUR;
      let resolvedEvents = 0;
      let nextEvent = selectNextEvent(database);

      while (nextEvent && nextEvent.resolvesAt <= endsAt) {
        vi.setSystemTime(nextEvent.resolvesAt);

        resolveEvent(database, nextEvent.id);
        resolvedEvents += 1;
        nextEvent = selectNextEvent(database);
      }

      expect(resolvedEvents).toBeGreaterThan(300);
      expect(getEvents(database, 'npcActivity')).toHaveLength(1);
      expect(
        database.selectValue({
          sql: "SELECT COUNT(*) FROM reports WHERE type_id = (SELECT id FROM report_type_ids WHERE report_type = 'battle');",
          schema: z.number(),
        }),
      ).toBeGreaterThan(0);
    } finally {
      vi.useRealTimers();
    }
    // Resolves hundreds of events, which takes a while on busy machines.
  }, 30_000);
});
