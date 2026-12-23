import { describe, expect, test } from 'vitest';
import { z } from 'zod';
import {
  createTestVillage,
  prepareTestDatabase,
  setTestBuildingLevel,
  setTestVillageResources,
} from '@pillage-first/api/testing';
import {
  NPC_NEARBY_TRADE_OFFER_AMOUNT,
  NPC_TRADE_OFFER_MAX_DURATION,
  NPC_TRADE_OFFER_MIN_DURATION,
  npcTradeRatios,
} from '@pillage-first/game-assets/npc';
import type { ReputationLevel } from '@pillage-first/types/models/reputation';
import type { Resources } from '@pillage-first/types/models/resource';
import type { NewTradeOffer } from '@pillage-first/types/models/trade-offer';
import type { DbFacade } from '@pillage-first/utils/facades/database';
import { createEvents } from '../create-event';
import { getPlayerVillages } from '../npc-neighbours';
import {
  acceptNpcTradeOffer,
  buyFromPlayer,
  getNearbyTradeOffers,
} from '../npc-trade';
import { calculateResourceSiteResourcesAt } from '../resource-site';
import {
  createTradeOffer,
  getVillageTradeOffers,
  insertTradeOffers,
} from '../trade-offers';
import { destroyVillage } from '../village-destruction';
import {
  getEvents,
  mockRandom,
  NOW,
  setFaction,
  setupNeighbours,
} from './npc-helpers';

const HOUR = 60 * 60 * 1000;

const offer: NewTradeOffer = {
  offeredResource: 'wood',
  offeredAmount: 300,
  requestedResource: 'iron',
  requestedAmount: 200,
};

const setStock = (database: DbFacade, tileId: number, stock: number) => {
  setTestVillageResources(
    database,
    tileId,
    { wood: stock, clay: stock, iron: stock, wheat: stock },
    NOW,
  );
};

const getStock = (
  database: DbFacade,
  tileId: number,
): Omit<Resources, 'clay' | 'wheat'> => {
  const { currentWood, currentIron } = calculateResourceSiteResourcesAt(
    database,
    tileId,
    NOW,
  );

  return { wood: currentWood, iron: currentIron };
};

const getOfferCount = (database: DbFacade) => {
  return database.selectValue({
    sql: 'SELECT COUNT(*) FROM trade_offers;',
    schema: z.number(),
  });
};

// Only the ally and the enemy are able to trade.
const setupMarket = (database: DbFacade) => {
  const neighbours = setupNeighbours(database);
  const { home, ally, enemy } = neighbours;

  database.exec({
    sql: "UPDATE building_fields SET level = 0 WHERE building_id = (SELECT id FROM building_ids WHERE building = 'MARKETPLACE');",
  });

  for (const { id, tileId } of [home, ally, enemy]) {
    setTestBuildingLevel(database, id, 'MARKETPLACE', 5, 32);
    setStock(database, tileId, 700);
  }

  const [village] = getPlayerVillages(database);

  return { ...neighbours, village };
};

const setAllyReputation = (
  database: DbFacade,
  playerId: number,
  level: ReputationLevel,
) => {
  const factions = {
    neutral: 'npc5',
    friendly: 'npc4',
    respected: 'npc3',
    honored: 'npc2',
    ecstatic: 'npc1',
    unfriendly: 'npc6',
    hostile: 'npc7',
    hated: 'npc8',
    player: 'player',
  } as const;

  setFaction(database, playerId, factions[level]);
};

const postOffer = (
  database: DbFacade,
  villageId: number,
  expiresAt = NOW + HOUR,
) => {
  insertTradeOffers(database, [{ ...offer, villageId, expiresAt }]);

  return database.selectValue({
    sql: 'SELECT MAX(id) FROM trade_offers;',
    schema: z.number(),
  })!;
};

describe(getNearbyTradeOffers, () => {
  test('fills the market with offers the player can pay for', async () => {
    using database = await prepareTestDatabase();
    const [village] = getPlayerVillages(database);

    setTestBuildingLevel(database, village.id, 'MARKETPLACE', 1, 32);

    const offers = getNearbyTradeOffers(database, village, NOW);

    expect(offers).toHaveLength(NPC_NEARBY_TRADE_OFFER_AMOUNT);

    for (const nearbyOffer of offers) {
      const { offeredAmount, requestedAmount, expiresAt } = nearbyOffer;

      expect(nearbyOffer.offeredResource).not.toBe(
        nearbyOffer.requestedResource,
      );
      expect(offeredAmount).toBeGreaterThan(0);
      expect(requestedAmount).toBeGreaterThan(0);
      expect(requestedAmount).toBeLessThanOrEqual(750);
      expect(nearbyOffer.duration).toBeGreaterThan(0);
      expect(expiresAt).toBeGreaterThanOrEqual(
        NOW + NPC_TRADE_OFFER_MIN_DURATION,
      );
      expect(expiresAt).toBeLessThanOrEqual(NOW + NPC_TRADE_OFFER_MAX_DURATION);
    }
  });

  test('keeps offers until they expire', async () => {
    using database = await prepareTestDatabase();
    const { village } = setupMarket(database);

    const [firstOffer] = getNearbyTradeOffers(database, village, NOW);

    expect(
      getNearbyTradeOffers(database, village, firstOffer.expiresAt - 1),
    ).toStrictEqual([firstOffer]);

    const [nextOffer] = getNearbyTradeOffers(
      database,
      village,
      firstOffer.expiresAt,
    );

    expect(nextOffer.id).not.toBe(firstOffer.id);
  });

  test.each([...npcTradeRatios.keys()])(
    'asks for a fair price if the reputation is %s',
    async (level) => {
      using database = await prepareTestDatabase();
      const { ally, village } = setupMarket(database);
      const [min, max] = npcTradeRatios.get(level)!;

      setAllyReputation(database, ally.playerId, level);

      const [{ offeredAmount, requestedAmount }] = getNearbyTradeOffers(
        database,
        village,
        NOW,
      );

      // Amounts are rounded, so prices are slightly off.
      expect((requestedAmount + 5) / offeredAmount).toBeGreaterThan(min);
      expect(requestedAmount / offeredAmount).toBeLessThanOrEqual(max);
    },
  );

  test.each(['unfriendly', 'hostile', 'hated'] as const)(
    'has no offers of factions that are %s',
    async (level) => {
      using database = await prepareTestDatabase();
      const { ally, village } = setupMarket(database);

      postOffer(database, ally.id);
      setAllyReputation(database, ally.playerId, level);

      expect(getNearbyTradeOffers(database, village, NOW)).toStrictEqual([]);
    },
  );

  test.each(['resourceTransfer', 'npcRecovery'])(
    'has no offers of villages that are busy with %s',
    async (type) => {
      using database = await prepareTestDatabase();
      const { ally, village } = setupMarket(database);

      postOffer(database, ally.id);
      database.exec({
        sql: 'INSERT INTO events (type, starts_at, duration, village_id) VALUES ($type, $now, 1000, $village_id);',
        bind: { $type: type, $now: NOW, $village_id: ally.id },
      });

      expect(getNearbyTradeOffers(database, village, NOW)).toStrictEqual([]);
    },
  );

  test('offers no more than half of the stock', async () => {
    using database = await prepareTestDatabase();
    const { ally, village } = setupMarket(database);

    setStock(database, ally.tileId, 500);

    using _random = mockRandom(0.999_999);

    expect(getNearbyTradeOffers(database, village, NOW)).toMatchObject([
      { offeredResource: 'wheat', offeredAmount: 245 },
    ]);
  });

  test('has nothing to offer without a marketplace', async () => {
    using database = await prepareTestDatabase();
    const { home, village } = setupMarket(database);

    setTestBuildingLevel(database, home.id, 'MARKETPLACE', 0, 32);

    expect(getNearbyTradeOffers(database, village, NOW)).toStrictEqual([]);
  });

  test('does not list offers of the player', async () => {
    using database = await prepareTestDatabase();
    const { ally, village } = setupMarket(database);

    setAllyReputation(database, ally.playerId, 'hated');
    createTradeOffer(database, village.id, offer);

    expect(getNearbyTradeOffers(database, village, NOW)).toStrictEqual([]);
    expect(getVillageTradeOffers(database, village.id)).toHaveLength(1);
  });

  test('disappears along with its village', async () => {
    using database = await prepareTestDatabase();
    const { ally } = setupMarket(database);

    postOffer(database, ally.id);
    createTestVillage(database, 'Shelter', { playerId: ally.playerId });
    destroyVillage(database, createEvents, ally.id, NOW);

    expect(getOfferCount(database)).toBe(0);
  });
});

describe(acceptNpcTradeOffer, () => {
  test('sends merchants of both villages on their way', async () => {
    using database = await prepareTestDatabase();
    const { ally, home, village } = setupMarket(database);
    const offerId = postOffer(database, ally.id);

    expect(
      acceptNpcTradeOffer(database, createEvents, village, offerId, NOW),
    ).toStrictEqual({ isAccepted: true });

    expect(getEvents(database, 'resourceTransfer')).toMatchObject([
      {
        villageId: home.id,
        targetVillageId: ally.id,
        resources: { wood: 0, clay: 0, iron: 200, wheat: 0 },
        tradeOfferVillageId: ally.id,
        startsAt: NOW,
      },
      {
        villageId: ally.id,
        targetVillageId: home.id,
        resources: { wood: 300, clay: 0, iron: 0, wheat: 0 },
        tradeOfferVillageId: ally.id,
        startsAt: NOW,
      },
    ]);
    expect(getStock(database, home.tileId)).toStrictEqual({
      wood: 700,
      iron: 500,
    });
    expect(getStock(database, ally.tileId)).toStrictEqual({
      wood: 400,
      iron: 700,
    });
    expect(getOfferCount(database)).toBe(0);
  });

  test('fails if the player can not pay', async () => {
    using database = await prepareTestDatabase();
    const { ally, home, village } = setupMarket(database);
    const offerId = postOffer(database, ally.id);

    setStock(database, home.tileId, 199);

    expect(() => {
      acceptNpcTradeOffer(database, createEvents, village, offerId, NOW);
    }).toThrow('Not enough resources');
  });

  test('fails if all merchants are away', async () => {
    using database = await prepareTestDatabase();
    const { ally, home, village } = setupMarket(database);
    const offerId = postOffer(database, ally.id);

    setTestBuildingLevel(database, home.id, 'MARKETPLACE', 0, 32);

    expect(() => {
      acceptNpcTradeOffer(database, createEvents, village, offerId, NOW);
    }).toThrow('Not enough free merchants');
  });

  test('removes offers that can no longer be fulfilled', async () => {
    using database = await prepareTestDatabase();
    const { ally, village } = setupMarket(database);
    const offerId = postOffer(database, ally.id);

    setStock(database, ally.tileId, 299);

    expect(
      acceptNpcTradeOffer(database, createEvents, village, offerId, NOW),
    ).toStrictEqual({ isAccepted: false });
    expect(getOfferCount(database)).toBe(0);
    expect(getEvents(database, 'resourceTransfer')).toStrictEqual([]);
  });

  test('ignores expired offers and offers of the player', async () => {
    using database = await prepareTestDatabase();
    const { ally, village } = setupMarket(database);
    const expiredOfferId = postOffer(database, ally.id, NOW);

    createTradeOffer(database, village.id, offer);
    const [{ id: ownOfferId }] = getVillageTradeOffers(database, village.id);

    for (const offerId of [expiredOfferId, ownOfferId]) {
      expect(
        acceptNpcTradeOffer(database, createEvents, village, offerId, NOW),
      ).toStrictEqual({ isAccepted: false });
    }

    expect(getVillageTradeOffers(database, village.id)).toHaveLength(1);
  });
});

describe(buyFromPlayer, () => {
  const setupOffer = (
    database: DbFacade,
    level: ReputationLevel,
    terms: Partial<NewTradeOffer> = {},
  ) => {
    const market = setupMarket(database);

    setAllyReputation(database, market.ally.playerId, level);
    createTradeOffer(database, market.village.id, { ...offer, ...terms });

    return market;
  };

  test('buys what the player has to offer', async () => {
    using database = await prepareTestDatabase();
    const { ally, home } = setupOffer(database, 'friendly');

    // The price could hardly be any worse, but 1.5 is still worth it.
    using _random = mockRandom(0, 0.79);

    expect(buyFromPlayer(database, createEvents, NOW)).toStrictEqual([
      { id: home.id, tileId: home.tileId },
    ]);
    expect(getEvents(database, 'resourceTransfer')).toMatchObject([
      {
        villageId: ally.id,
        targetVillageId: home.id,
        resources: { wood: 0, clay: 0, iron: 200, wheat: 0 },
        tradeOfferVillageId: home.id,
      },
      {
        villageId: home.id,
        targetVillageId: ally.id,
        resources: { wood: 300, clay: 0, iron: 0, wheat: 0 },
        tradeOfferVillageId: home.id,
      },
    ]);
    expect(getVillageTradeOffers(database, home.id)).toStrictEqual([]);
  });

  test.each([
    { reason: 'it is too expensive', level: 'friendly', random: 0.81 },
    { reason: 'nobody likes the player', level: 'unfriendly', random: 0 },
  ] as const)('leaves the offer if $reason', async ({ level, random }) => {
    using database = await prepareTestDatabase();
    const { home } = setupOffer(database, level);

    using _random = mockRandom(0, random);

    expect(buyFromPlayer(database, createEvents, NOW)).toStrictEqual([]);
    expect(getEvents(database, 'resourceTransfer')).toStrictEqual([]);
    expect(getVillageTradeOffers(database, home.id)).toHaveLength(1);
  });

  test.each(['home', 'ally'] as const)(
    'leaves the offer if resources are missing: %s',
    async (village) => {
      using database = await prepareTestDatabase();
      const market = setupOffer(database, 'ecstatic');

      setStock(database, market[village].tileId, 100);

      expect(buyFromPlayer(database, createEvents, NOW)).toStrictEqual([]);
      expect(getEvents(database, 'resourceTransfer')).toStrictEqual([]);
    },
  );

  test('only fulfils as many offers as there are resources for', async () => {
    using database = await prepareTestDatabase();
    const { home } = setupOffer(database, 'ecstatic', { offeredAmount: 500 });

    createTradeOffer(database, home.id, { ...offer, offeredAmount: 500 });

    expect(buyFromPlayer(database, createEvents, NOW)).toHaveLength(1);
    expect(getVillageTradeOffers(database, home.id)).toHaveLength(1);
    expect(getStock(database, home.tileId).wood).toBe(200);
  });
});
