import { describe, expect, test } from 'vitest';
import { z } from 'zod';
import {
  createTestVillage,
  prepareTestDatabase,
  setTestBuildingLevel,
  setTestIdleTroops,
} from '@pillage-first/api/testing';
import { PLAYER_ID } from '@pillage-first/game-assets/player';
import {
  createHeroRevivalEventMock,
  createResourceTransferEventMock,
  createTroopMovementFindNewVillageEventMock,
  createTroopMovementReinforcementsEventMock,
  createTroopMovementRelocationEventMock,
} from '@pillage-first/mocks/event';
import type { TroopAmounts } from '@pillage-first/types/models/troop';
import type { DbFacade } from '@pillage-first/utils/facades/database';
import { getReports as getReportListings } from '../../http/controllers/report-controllers';
import { getEventResolver } from '../../http/events/resolver-registry';
import { createEvents } from '../create-event';
import { occupyOasisForVillage } from '../oasis';
import { insertTradeReport, insertUnitResearchReport } from '../report';
import { addTroops } from '../troops';
import { destroyVillage, isVillageDestroyed } from '../village-destruction';
import {
  attack,
  getBattle,
  getReports,
  getReturnMovement,
  getTroops,
  getTroopUpkeep,
  getUnoccupiedOasisTileId,
  NPC_ID,
  RESOLVES_AT,
  raid,
  setTroopUpkeep,
  setupVillages,
} from './battle-helpers';
import { insertEventFixture } from './event-resolver-helpers';

const catapults: TroopAmounts = { ROMAN_CATAPULT: 1000, LEGIONNAIRE: 1000 };

const count = (database: DbFacade, sql: string, id: number) => {
  return database.selectValue({
    sql,
    bind: { $id: id },
    schema: z.number(),
  })!;
};

const getListings = (database: DbFacade) => {
  return getReportListings(database, {
    context: { playerId: PLAYER_ID },
    query: { scope: 'global' },
  } as unknown as Parameters<typeof getReportListings>[1]);
};

const getResources = (database: DbFacade, tileId: number) => {
  return database.selectObject({
    sql: 'SELECT wood, clay, iron, wheat FROM resource_sites WHERE tile_id = $tile_id;',
    bind: { $tile_id: tileId },
    schema: z.strictObject({
      wood: z.number(),
      clay: z.number(),
      iron: z.number(),
      wheat: z.number(),
    }),
  });
};

// The village founded first keeps the player in the game.
const setupPlayerVillages = (database: DbFacade) => {
  const { player: home, npc } = setupVillages(database);
  const outpost = createTestVillage(database, 'Outpost', {
    resourceSite: { updatedAt: RESOLVES_AT },
  });

  return { home, npc, outpost };
};

describe(isVillageDestroyed, () => {
  test('needs nothing left for catapults to hit and another village to live in', async () => {
    using database = await prepareTestDatabase();
    const { home, outpost } = setupPlayerVillages(database);

    setTestBuildingLevel(database, outpost.id, 'WAREHOUSE', 1, 21);
    setTestBuildingLevel(database, outpost.id, 'CRANNY', 10, 22);
    setTestBuildingLevel(database, outpost.id, 'TRAPPER', 10, 23);
    setTestBuildingLevel(database, outpost.id, 'GAUL_WALL', 10, 40);
    expect(isVillageDestroyed(database, outpost.id)).toBe(false);

    setTestBuildingLevel(database, outpost.id, 'WAREHOUSE', 0, 21);
    expect(isVillageDestroyed(database, outpost.id)).toBe(true);

    destroyVillage(database, createEvents, outpost.id, RESOLVES_AT);
    database.exec({
      sql: 'UPDATE building_fields SET level = 0 WHERE village_id = $id;',
      bind: { $id: home.id },
    });
    expect(isVillageDestroyed(database, home.id)).toBe(false);
    expect(() => {
      destroyVillage(database, createEvents, home.id, RESOLVES_AT);
    }).toThrow('The last village of a player cannot be destroyed');
  });
});

describe('destroying a village in battle', () => {
  test('removes the village, but keeps it in reports', async () => {
    using database = await prepareTestDatabase();
    const { player, npc } = setupVillages(database);

    setTestBuildingLevel(database, npc.id, 'WAREHOUSE', 5, 21);
    setTestBuildingLevel(database, npc.id, 'CRANNY', 10, 22);
    setTestIdleTroops(database, 'PHALANX', 10, npc.tileId);
    attack(database, npc, player.tileId, { PHALANX: 1 });

    const result = attack(database, player, npc.tileId, catapults);

    expect(
      count(database, 'SELECT COUNT(*) FROM villages WHERE id = $id;', npc.id),
    ).toBe(0);
    expect(getResources(database, npc.tileId)).toBeUndefined();
    expect(getReturnMovement(database)?.troops).toMatchObject({
      LEGIONNAIRE: expect.any(Number),
    });
    expect(result.affectedTileIds).toContain(npc.tileId);

    const [defence, offence] = getReports(database);

    expect(getBattle(database, offence.id)).toMatchObject({
      defender: {
        player: { id: NPC_ID },
        village: { id: null, name: 'Npc village' },
      },
      outcome: { villageDestroyed: true },
    });
    expect(getBattle(database, defence.id).attacker).toMatchObject({
      player: { id: NPC_ID },
      village: { name: 'Npc village' },
    });
    expect(getListings(database)).toMatchObject([
      { summary: { originName: 'Npc village' } },
      { summary: { targetName: 'Npc village' } },
    ]);
  });

  test('spares a village without buildings from attacks without siege', async () => {
    using database = await prepareTestDatabase();
    const { player, npc } = setupVillages(database);

    attack(database, player, npc.tileId, { LEGIONNAIRE: 10 });
    raid(database, player, npc.tileId, catapults);

    expect(
      count(database, 'SELECT COUNT(*) FROM villages WHERE id = $id;', npc.id),
    ).toBe(1);
  });

  test('moves its report to the next village of a player', async () => {
    using database = await prepareTestDatabase();
    const { home, npc, outpost } = setupPlayerVillages(database);

    setTestBuildingLevel(database, outpost.id, 'WAREHOUSE', 5);
    addTroops(database, outpost.tileId, outpost.tileId, { PHALANX: 3 });

    attack(database, npc, outpost.tileId, {
      GAUL_CATAPULT: 1000,
      PHALANX: 1000,
    });

    const [report, ...otherReports] = getReports(database);

    expect(otherReports).toStrictEqual([]);
    expect(report).toMatchObject({
      villageId: home.id,
      outcome: 'defenderFullLoss',
    });

    // The player still sees everything that happened to the lost village.
    expect(getBattle(database, report.id)).toMatchObject({
      defender: {
        player: { id: PLAYER_ID },
        village: { name: 'Outpost' },
        troops: { units: [{ unitId: 'PHALANX', amountBefore: 3 }] },
      },
      outcome: { villageDestroyed: true },
    });
  });
});

describe(destroyVillage, () => {
  test('sends guests home and removes its own troops everywhere', async () => {
    using database = await prepareTestDatabase();
    const { home, npc, outpost } = setupPlayerVillages(database);

    addTroops(database, outpost.tileId, outpost.tileId, { PHALANX: 10 });
    addTroops(database, outpost.tileId, home.tileId, { LEGIONNAIRE: 20 });
    addTroops(database, home.tileId, outpost.tileId, { PHALANX: 5 });
    setTroopUpkeep(database, outpost.tileId, 30);
    setTroopUpkeep(database, home.tileId, 5);

    const { affectedTileIds, affectedVillageIds } = destroyVillage(
      database,
      createEvents,
      outpost.id,
      RESOLVES_AT,
    );

    expect(getTroops(database, outpost.tileId)).toStrictEqual({});
    expect(getTroops(database, home.tileId, outpost.tileId)).toStrictEqual({});
    expect(getReturnMovement(database)).toMatchObject({
      villageId: home.id,
      originTileId: outpost.tileId,
      targetTileId: home.tileId,
      startsAt: RESOLVES_AT,
      troops: { LEGIONNAIRE: 20 },
    });
    expect(getTroopUpkeep(database, home.tileId)).toBe(20);
    expect(affectedVillageIds).toContain(home.id);
    expect(affectedTileIds).toContain(home.tileId);
    expect(affectedVillageIds).not.toContain(npc.id);
  });

  test('frees its oases', async () => {
    using database = await prepareTestDatabase();
    const { outpost } = setupPlayerVillages(database);
    const oasisTileId = getUnoccupiedOasisTileId(database);

    occupyOasisForVillage(database, outpost.id, oasisTileId, 1000);
    addTroops(database, oasisTileId, outpost.tileId, { PHALANX: 5 });

    const { affectedTileIds } = destroyVillage(
      database,
      createEvents,
      outpost.id,
      RESOLVES_AT,
    );

    expect(affectedTileIds).toContain(oasisTileId);
    expect(getTroops(database, oasisTileId, outpost.tileId)).toStrictEqual({});
    expect(
      count(
        database,
        'SELECT COUNT(*) FROM oasis WHERE tile_id = $id AND village_id IS NOT NULL;',
        oasisTileId,
      ),
    ).toBe(0);
    expect(
      count(
        database,
        "SELECT COUNT(*) FROM events WHERE type = 'oasisRepopulation' AND meta ->> '$.oasisTileId' = $id;",
        oasisTileId,
      ),
    ).toBe(1);
  });

  test('turns merchants around with their resources', async () => {
    using database = await prepareTestDatabase();
    const { home, outpost } = setupPlayerVillages(database);

    database.exec({
      sql: 'UPDATE resource_sites SET wood = 0, clay = 0, iron = 0, wheat = 0, updated_at = $now WHERE tile_id = $tile_id;',
      bind: { $now: RESOLVES_AT, $tile_id: home.tileId },
    });
    insertEventFixture(
      database,
      createResourceTransferEventMock({
        villageId: home.id,
        originTileId: home.tileId,
        targetVillageId: outpost.id,
        targetTileId: outpost.tileId,
        resources: { wood: 10, clay: 20, iron: 30, wheat: 40 },
        startsAt: 5000,
        duration: 1_000_000,
      }),
    );

    destroyVillage(database, createEvents, outpost.id, RESOLVES_AT);

    expect(getResources(database, home.tileId)).toMatchObject({
      wood: 10,
      clay: 20,
      iron: 30,
      wheat: 40,
    });
    expect(
      count(
        database,
        "SELECT COUNT(*) FROM events WHERE type = 'resourceTransfer' AND village_id = $id;",
        home.id,
      ),
    ).toBe(0);
  });

  describe('hero', () => {
    const settleHero = (
      database: DbFacade,
      village: { id: number; tileId: number },
      health: number,
    ) => {
      database.exec({
        sql: 'UPDATE heroes SET village_id = $village_id, health = $health WHERE player_id = $player_id;',
        bind: {
          $village_id: village.id,
          $health: health,
          $player_id: PLAYER_ID,
        },
      });
    };

    const getHeroVillageId = (database: DbFacade) => {
      return database.selectValue({
        sql: 'SELECT village_id FROM heroes WHERE player_id = $player_id;',
        bind: { $player_id: PLAYER_ID },
        schema: z.number(),
      });
    };

    test('finds a new home', async () => {
      using database = await prepareTestDatabase();
      const { home, outpost } = setupPlayerVillages(database);

      settleHero(database, outpost, 60);
      addTroops(database, outpost.tileId, outpost.tileId, { HERO: 1 });

      destroyVillage(database, createEvents, outpost.id, RESOLVES_AT);

      expect(getHeroVillageId(database)).toBe(home.id);
      expect(getTroops(database, home.tileId)).toStrictEqual({ HERO: 1 });
    });

    test('is still revived if it is already under way', async () => {
      using database = await prepareTestDatabase();
      const { home, outpost } = setupPlayerVillages(database);

      settleHero(database, outpost, 0);
      insertEventFixture(
        database,
        createHeroRevivalEventMock({ villageId: outpost.id }),
      );

      destroyVillage(database, createEvents, outpost.id, RESOLVES_AT);

      expect(getHeroVillageId(database)).toBe(home.id);
      expect(getTroops(database, home.tileId)).toStrictEqual({});
      expect(
        count(
          database,
          "SELECT COUNT(*) FROM events WHERE type = 'heroRevival' AND village_id = $id;",
          home.id,
        ),
      ).toBe(1);
    });

    test('stays home if another village is destroyed', async () => {
      using database = await prepareTestDatabase();
      const { home, outpost } = setupPlayerVillages(database);

      settleHero(database, home, 60);
      addTroops(database, home.tileId, home.tileId, { HERO: 1 });

      destroyVillage(database, createEvents, outpost.id, RESOLVES_AT);

      expect(getHeroVillageId(database)).toBe(home.id);
      expect(getTroops(database, home.tileId)).toStrictEqual({ HERO: 1 });
    });
  });

  test('keeps only the reports that still matter', async () => {
    using database = await prepareTestDatabase();
    const { home, outpost } = setupPlayerVillages(database);

    insertUnitResearchReport(database, {
      villageId: outpost.id,
      timestamp: 1000,
      unitId: 'PRAETORIAN',
    });
    insertTradeReport(database, {
      villageId: outpost.id,
      timestamp: 2000,
      outcome: 'incomingMerchantsArrived',
      originTileId: home.tileId,
      targetTileId: outpost.tileId,
      resources: { wood: 1, clay: 1, iron: 1, wheat: 1 },
    });

    destroyVillage(database, createEvents, outpost.id, RESOLVES_AT);
    createTestVillage(database, 'New neighbour', { playerId: NPC_ID });

    expect(getListings(database)).toMatchObject([
      {
        type: 'trade',
        villageId: home.id,
        summary: { targetName: 'Outpost' },
      },
    ]);
  });

  test('leaves unique items to a neighbouring village', async () => {
    using database = await prepareTestDatabase();
    const { npc } = setupVillages(database);

    database.exec({ sql: 'DELETE FROM world_items;' });
    database.exec({
      sql: 'INSERT INTO world_items (item_id, amount, tile_id) VALUES (1, 1, $tile_id);',
      bind: { $tile_id: npc.tileId },
    });

    destroyVillage(database, createEvents, npc.id, RESOLVES_AT);

    expect(
      database.selectValues({
        sql: 'SELECT v.player_id <> 1 FROM world_items wi JOIN villages v ON v.tile_id = wi.tile_id;',
        schema: z.number(),
      }),
    ).toStrictEqual([1]);
  });

  test('makes room for a new village with a slug of its own', async () => {
    using database = await prepareTestDatabase();
    const { home, outpost } = setupPlayerVillages(database);
    const colony = createTestVillage(database, 'Colony');

    for (const [slug, id] of [
      ['v-2', outpost.id],
      ['v-3', colony.id],
    ] as const) {
      database.exec({
        sql: 'UPDATE villages SET slug = $slug WHERE id = $id;',
        bind: { $slug: slug, $id: id },
      });
    }

    destroyVillage(database, createEvents, outpost.id, RESOLVES_AT);
    getEventResolver('troopMovementFindNewVillage').resolve(
      database,
      createTroopMovementFindNewVillageEventMock({
        villageId: home.id,
        originTileId: home.tileId,
        targetTileId: outpost.tileId,
      }),
      createEvents,
    );

    expect(
      database.selectValues({
        sql: 'SELECT slug FROM villages WHERE player_id = $player_id ORDER BY slug;',
        bind: { $player_id: PLAYER_ID },
        schema: z.string(),
      }),
    ).toStrictEqual(['v-1', 'v-3', 'v-4']);
  });

  test.for([
    {
      type: 'troopMovementReinforcements' as const,
      createEventMock: createTroopMovementReinforcementsEventMock,
    },
    {
      type: 'troopMovementRelocation' as const,
      createEventMock: createTroopMovementRelocationEventMock,
    },
  ])('turns back approaching $type', async ({ type, createEventMock }) => {
    using database = await prepareTestDatabase();
    const { home, outpost } = setupPlayerVillages(database);

    destroyVillage(database, createEvents, outpost.id, RESOLVES_AT);

    getEventResolver(type).resolve(
      database,
      createEventMock({
        villageId: home.id,
        originTileId: home.tileId,
        targetTileId: outpost.tileId,
        startsAt: 5000,
        duration: 1000,
        troops: { LEGIONNAIRE: 7 },
      }),
      createEvents,
    );

    expect(getTroops(database, outpost.tileId, home.tileId)).toStrictEqual({});
    expect(getReturnMovement(database)).toMatchObject({
      villageId: home.id,
      targetTileId: home.tileId,
      startsAt: 6000,
      troops: { LEGIONNAIRE: 7 },
    });
  });
});
