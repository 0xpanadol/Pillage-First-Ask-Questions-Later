import { describe, expect, test } from 'vitest';
import {
  createTestVillage,
  prepareTestDatabase,
  setTestBuildingLevel,
  setTestIdleTroops,
} from '@pillage-first/api/testing';
import { PLAYER_ID } from '@pillage-first/game-assets/player';
import type { GameEvent } from '@pillage-first/types/models/game-event';
import type { DbFacade } from '@pillage-first/utils/facades/database';
import { createEvents } from '../create-event';
import {
  changeTrapperCageAmount,
  disbandCaptives,
  getTrapperCageStats,
  releasePrisoners,
  removeExcessTrapperCages,
} from '../trapper';
import { destroyVillage } from '../village-destruction';
import {
  baseEventRowSchema,
  mapEventRowToTypedEvent,
} from '../zod/event-schemas';
import {
  attack,
  getBattle,
  getHero,
  getReports,
  getTroops,
  getTroopUpkeep,
  RESOLVES_AT,
  raid,
  setHero,
  setTroopUpkeep,
  setupPlayerVillages,
  setupVillages,
} from './battle-helpers';

type Village = { id: number; tileId: number };

// Level 10 has room for 154 cages.
const setTraps = (database: DbFacade, { id }: Village, amount: number) => {
  setTestBuildingLevel(database, id, 'TRAPPER', 10);
  changeTrapperCageAmount(database, id, amount);
};

const setupTraps = (database: DbFacade, amount: number) => {
  const villages = setupVillages(database);

  setTraps(database, villages.npc, amount);

  return villages;
};

const getReturnMovements = (database: DbFacade) => {
  return database
    .selectObjects({
      sql: "SELECT id, type, starts_at, duration, resolves_at, meta, village_id FROM events WHERE type = 'troopMovementReturn' ORDER BY id;",
      schema: baseEventRowSchema,
    })
    .map((row) => {
      const { villageId, originTileId, targetTileId, startsAt, troops } =
        mapEventRowToTypedEvent(row) as GameEvent<'troopMovementReturn'>;

      return { villageId, originTileId, targetTileId, startsAt, troops };
    });
};

const getLastBattle = (database: DbFacade) => {
  return getBattle(database, getReports(database).at(-1)!.id);
};

describe('capturing attackers', () => {
  test('happens before the fight and lets the others carry on', async () => {
    using database = await prepareTestDatabase();
    const { player, npc } = setupTraps(database, 40);
    setTroopUpkeep(database, player.tileId, 100);

    raid(database, player, npc.tileId, { LEGIONNAIRE: 100 });

    expect(getTrapperCageStats(database, npc.id)).toStrictEqual({
      total: 40,
      free: 0,
      occupied: 40,
    });
    expect(getReturnMovements(database)).toMatchObject([
      { villageId: player.id, troops: { LEGIONNAIRE: 60 } },
    ]);
    // Captives are still fed by their own village.
    expect(getTroopUpkeep(database, player.tileId)).toBe(100);
    expect(getLastBattle(database)).toMatchObject({
      attacker: {
        troops: {
          units: [
            {
              unitId: 'LEGIONNAIRE',
              amountBefore: 100,
              amountAfter: 60,
              amountImprisoned: 40,
            },
          ],
        },
      },
      outcome: { trapsDestroyed: 0, rescuedUnits: [] },
    });
  });

  test('can stop an entire army without a fight', async () => {
    using database = await prepareTestDatabase();
    const { player, npc } = setupTraps(database, 40);
    setTestIdleTroops(database, 'PHALANX', 1, npc.tileId);

    attack(database, player, npc.tileId, { LEGIONNAIRE: 30, PRAETORIAN: 10 });

    expect(getTrapperCageStats(database, npc.id).free).toBe(0);
    expect(getReturnMovements(database)).toStrictEqual([]);
    expect(getTroops(database, npc.tileId)).toStrictEqual({ PHALANX: 1 });
    expect(getReports(database)).toMatchObject([
      { outcome: 'attackerFullLoss' },
    ]);
  });

  test('adds up over several raids', async () => {
    using database = await prepareTestDatabase();
    const { player, npc } = setupTraps(database, 40);

    raid(database, player, npc.tileId, { LEGIONNAIRE: 15 });
    raid(database, player, npc.tileId, { LEGIONNAIRE: 15 });
    raid(database, player, npc.tileId, { LEGIONNAIRE: 15 });

    expect(getTrapperCageStats(database, npc.id).occupied).toBe(40);
    expect(getReturnMovements(database)).toMatchObject([
      { troops: { LEGIONNAIRE: 5 } },
    ]);
  });

  test('includes the hero, who is not hurt', async () => {
    using database = await prepareTestDatabase();
    const { player, npc } = setupTraps(database, 40);
    setHero(database, { health: 80, experience: 0, attackPower: 100 });

    raid(database, player, npc.tileId, { HERO: 1 });

    expect(getTrapperCageStats(database, npc.id).occupied).toBe(1);
    expect(getHero(database)).toMatchObject({ health: 80, experience: 0 });
    expect(getReturnMovements(database)).toStrictEqual([]);
  });

  test('does not affect scouting parties', async () => {
    using database = await prepareTestDatabase();
    const { player, npc } = setupTraps(database, 40);

    raid(
      database,
      player,
      npc.tileId,
      { ROMAN_SCOUT: 5 },
      { scoutingTarget: 'resources' },
    );

    expect(getTrapperCageStats(database, npc.id).occupied).toBe(0);
  });
});

describe('freeing captives by force', () => {
  test('costs a quarter of those caught in the same battle', async () => {
    using database = await prepareTestDatabase();
    const { player, npc } = setupTraps(database, 40);
    setTroopUpkeep(database, player.tileId, 1000);

    attack(database, player, npc.tileId, { LEGIONNAIRE: 1000 });

    expect(getTrapperCageStats(database, npc.id).total).toBe(0);
    expect(getReturnMovements(database)).toMatchObject([
      { troops: { LEGIONNAIRE: 990 } },
    ]);
    expect(getTroopUpkeep(database, player.tileId)).toBe(990);
    expect(getLastBattle(database).outcome.trapsDestroyed).toBe(40);
  });

  test('sends captives of every village of the attacker home', async () => {
    using database = await prepareTestDatabase();
    const { home, npc, outpost } = setupPlayerVillages(database);
    setTraps(database, npc, 30);
    setTroopUpkeep(database, outpost.tileId, 23);

    raid(database, outpost, npc.tileId, { LEGIONNAIRE: 20, PRAETORIAN: 3 });

    const { affectedVillageIds, affectedTileIds } = attack(
      database,
      home,
      npc.tileId,
      { LEGIONNAIRE: 1000 },
    );

    expect(getTrapperCageStats(database, npc.id).total).toBe(0);
    expect(getReturnMovements(database)).toStrictEqual(
      expect.arrayContaining([
        {
          villageId: outpost.id,
          originTileId: npc.tileId,
          targetTileId: outpost.tileId,
          startsAt: RESOLVES_AT,
          troops: { LEGIONNAIRE: 15, PRAETORIAN: 3 },
        },
        expect.objectContaining({
          villageId: home.id,
          troops: { LEGIONNAIRE: 999 },
        }),
      ]),
    );
    expect(getTroopUpkeep(database, outpost.tileId)).toBe(18);
    expect(affectedVillageIds).toContain(outpost.id);
    expect(affectedTileIds).toContain(outpost.tileId);
    expect(getLastBattle(database).outcome).toMatchObject({
      trapsDestroyed: 30,
      rescuedUnits: [
        { unitId: 'LEGIONNAIRE', amountFreed: 20, amountDied: 5 },
        { unitId: 'PRAETORIAN', amountFreed: 3, amountDied: 0 },
      ],
    });
  });

  test('never kills the hero', async () => {
    using database = await prepareTestDatabase();
    const { player, npc } = setupTraps(database, 1);
    setHero(database, { health: 80, experience: 0, attackPower: 100 });

    raid(database, player, npc.tileId, { HERO: 1 });
    attack(database, player, npc.tileId, { LEGIONNAIRE: 1000 });

    expect(getHero(database).health).toBe(80);
    expect(getReturnMovements(database)).toMatchObject([
      { troops: { HERO: 1 } },
      { troops: { LEGIONNAIRE: 1000 } },
    ]);
  });

  test('takes a victory in a regular attack', async () => {
    using database = await prepareTestDatabase();
    const { player, npc } = setupTraps(database, 20);

    raid(database, player, npc.tileId, { LEGIONNAIRE: 20 });
    raid(database, player, npc.tileId, { LEGIONNAIRE: 1000 });
    expect(getTrapperCageStats(database, npc.id).occupied).toBe(20);

    setTestIdleTroops(database, 'PHALANX', 1000, npc.tileId);
    attack(database, player, npc.tileId, { LEGIONNAIRE: 10 });
    expect(getTrapperCageStats(database, npc.id)).toStrictEqual({
      total: 20,
      free: 0,
      occupied: 20,
    });
  });

  test('leaves prisoners of other players behind', async () => {
    using database = await prepareTestDatabase();
    const { player, npc } = setupTraps(database, 20);
    const bystander = createTestVillage(database, 'Bystander village', {
      playerId: 3,
    });

    raid(database, bystander, npc.tileId, { PHALANX: 10 });
    attack(database, player, npc.tileId, { LEGIONNAIRE: 1000 });

    expect(getTrapperCageStats(database, npc.id)).toStrictEqual({
      total: 10,
      free: 0,
      occupied: 10,
    });
  });
});

describe(releasePrisoners, () => {
  test('sends prisoners of a village home and keeps the cages', async () => {
    using database = await prepareTestDatabase();
    const { home, npc, outpost } = setupPlayerVillages(database);
    setTraps(database, npc, 40);

    raid(database, home, npc.tileId, { LEGIONNAIRE: 10 });
    raid(database, outpost, npc.tileId, { LEGIONNAIRE: 5 });

    const affected = releasePrisoners(
      database,
      createEvents,
      npc.id,
      RESOLVES_AT + 1000,
      home.id,
    );

    expect(affected).toStrictEqual({
      affectedVillageIds: [home.id],
      affectedTileIds: [home.tileId],
    });
    expect(getTrapperCageStats(database, npc.id)).toStrictEqual({
      total: 40,
      free: 35,
      occupied: 5,
    });
    expect(getReturnMovements(database)).toStrictEqual([
      {
        villageId: home.id,
        originTileId: npc.tileId,
        targetTileId: home.tileId,
        startsAt: RESOLVES_AT + 1000,
        troops: { LEGIONNAIRE: 10 },
      },
    ]);
  });
});

describe(disbandCaptives, () => {
  test('gives up on troops of a single village', async () => {
    using database = await prepareTestDatabase();
    const { home, npc, outpost } = setupPlayerVillages(database);
    setTraps(database, npc, 40);
    setTroopUpkeep(database, home.tileId, 10);

    raid(database, home, npc.tileId, { LEGIONNAIRE: 10 });
    raid(database, outpost, npc.tileId, { LEGIONNAIRE: 5 });

    disbandCaptives(database, home.id, npc.id, RESOLVES_AT);

    expect(getTrapperCageStats(database, npc.id)).toStrictEqual({
      total: 40,
      free: 35,
      occupied: 5,
    });
    expect(getTroopUpkeep(database, home.tileId)).toBe(0);
    expect(getReturnMovements(database)).toStrictEqual([]);
  });

  test('kills the hero along with the troops', async () => {
    using database = await prepareTestDatabase();
    const { player, npc } = setupTraps(database, 40);
    setHero(database, { health: 80, experience: 0, attackPower: 100 });

    raid(database, player, npc.tileId, { HERO: 1, LEGIONNAIRE: 3 });
    disbandCaptives(database, player.id, npc.id, RESOLVES_AT);

    expect(getHero(database)).toMatchObject({
      health: 0,
      nextHealthRegenerationAt: null,
    });
    expect(getTrapperCageStats(database, npc.id).free).toBe(40);
  });
});

describe(removeExcessTrapperCages, () => {
  test('only loses cages nobody is held in', async () => {
    using database = await prepareTestDatabase();
    const { player, npc } = setupTraps(database, 40);

    raid(database, player, npc.tileId, { LEGIONNAIRE: 15 });

    setTestBuildingLevel(database, npc.id, 'TRAPPER', 2);
    removeExcessTrapperCages(database, npc.id);
    expect(getTrapperCageStats(database, npc.id).total).toBe(22);

    setTestBuildingLevel(database, npc.id, 'TRAPPER', 0);
    removeExcessTrapperCages(database, npc.id);
    expect(getTrapperCageStats(database, npc.id)).toStrictEqual({
      total: 15,
      free: 0,
      occupied: 15,
    });

    releasePrisoners(database, createEvents, npc.id, RESOLVES_AT);
    expect(getTrapperCageStats(database, npc.id).total).toBe(0);
  });
});

describe('losing a village', () => {
  test('lets its prisoners go', async () => {
    using database = await prepareTestDatabase();
    const { player, npc } = setupTraps(database, 40);

    raid(database, player, npc.tileId, { LEGIONNAIRE: 15 });

    const { affectedVillageIds } = destroyVillage(
      database,
      createEvents,
      npc.id,
      RESOLVES_AT,
    );

    expect(affectedVillageIds).toContain(player.id);
    expect(getReturnMovements(database)).toMatchObject([
      { villageId: player.id, troops: { LEGIONNAIRE: 15 } },
    ]);
  });

  test('leaves its captives without a home', async () => {
    using database = await prepareTestDatabase();
    const { home, npc, outpost } = setupPlayerVillages(database);
    setTraps(database, npc, 40);

    raid(database, outpost, npc.tileId, { LEGIONNAIRE: 15 });
    raid(database, home, npc.tileId, { LEGIONNAIRE: 5 });

    const { affectedVillageIds } = destroyVillage(
      database,
      createEvents,
      outpost.id,
      RESOLVES_AT,
    );

    expect(affectedVillageIds).toContain(npc.id);
    expect(getTrapperCageStats(database, npc.id)).toStrictEqual({
      total: 40,
      free: 35,
      occupied: 5,
    });
  });

  test('gives its hero another home, even if he was held captive', async () => {
    using database = await prepareTestDatabase();
    const { home, npc, outpost } = setupPlayerVillages(database);
    setTraps(database, npc, 40);
    setHero(database, { health: 80, experience: 0, attackPower: 100 });
    database.exec({
      sql: 'UPDATE heroes SET village_id = $village_id WHERE player_id = $player_id;',
      bind: { $village_id: outpost.id, $player_id: PLAYER_ID },
    });

    raid(database, outpost, npc.tileId, { HERO: 1 });
    destroyVillage(database, createEvents, outpost.id, RESOLVES_AT);

    expect(getTrapperCageStats(database, npc.id).occupied).toBe(0);
    expect(getTroops(database, home.tileId)).toStrictEqual({ HERO: 1 });
  });
});
