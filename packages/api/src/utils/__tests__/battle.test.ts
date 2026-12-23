import { describe, expect, test } from 'vitest';
import { z } from 'zod';
import {
  createTestVillage,
  prepareTestDatabase,
  removeTestTroops,
  setTestBuildingLevel,
  setTestIdleTroops,
} from '@pillage-first/api/testing';
import { PLAYER_ID } from '@pillage-first/game-assets/player';
import { getItemByName } from '@pillage-first/game-assets/utils/items';
import type { UnitId } from '@pillage-first/types/models/unit';
import type { DbFacade } from '@pillage-first/utils/facades/database';
import { addHeroInventoryItem, getHeroIdByPlayerId } from '../hero';
import { equipItem } from '../hero-items';
import { occupyOasisForVillage } from '../oasis';
import { addTroops } from '../troops';
import {
  attack,
  getBattle,
  getHero,
  getReports,
  getReturnMovement,
  getTroops,
  getTroopUpkeep,
  getUnoccupiedOasisTileId,
  RESOLVES_AT,
  raid,
  setHero,
  setTroopUpkeep,
  setupVillages,
} from './battle-helpers';

const getTotal = (amounts: readonly number[]) => {
  let total = 0;

  for (const amount of amounts) {
    total += amount;
  }

  return total;
};

const getWoundedTroops = (database: DbFacade, villageId: number) => {
  return database.selectObjects({
    sql: `
      SELECT ui.unit AS unitId, wt.amount
      FROM wounded_troops wt JOIN unit_ids ui ON ui.id = wt.unit_id
      WHERE wt.village_id = $village_id ORDER BY ui.unit;
    `,
    bind: { $village_id: villageId },
    schema: z.strictObject({ unitId: z.string(), amount: z.number() }),
  });
};

describe('attacking a village', () => {
  test('kills all defenders and sends the survivors home with loot', async () => {
    using database = await prepareTestDatabase();
    const { player, npc } = setupVillages(database);

    setTestIdleTroops(database, 'LEGIONNAIRE', 50, npc.tileId);
    setTroopUpkeep(database, npc.tileId, 50);
    setTroopUpkeep(database, player.tileId, 100);

    const result = attack(database, player, npc.tileId, { IMPERIAN: 100 });
    const returnMovement = getReturnMovement(database)!;

    expect(getTroops(database, npc.tileId)).toStrictEqual({});
    expect(returnMovement.startsAt).toBe(RESOLVES_AT);
    expect(returnMovement.troops).toStrictEqual({ IMPERIAN: 87 });
    expect(returnMovement.loot).toStrictEqual([100, 100, 100, 100]);

    expect(getTroopUpkeep(database, npc.tileId)).toBe(0);
    expect(getTroopUpkeep(database, player.tileId)).toBe(87);

    expect(getReports(database)).toMatchObject([
      { villageId: player.id, outcome: 'attackerSomeLoss' },
    ]);
    expect(result).toStrictEqual({
      affectedVillageIds: [player.id, npc.id],
      affectedTileIds: [player.tileId, npc.tileId],
    });
  });

  test('loses the whole army without a return movement or loot', async () => {
    using database = await prepareTestDatabase();
    const { player, npc } = setupVillages(database);

    setTestIdleTroops(database, 'PRAETORIAN', 500, npc.tileId);
    setTroopUpkeep(database, player.tileId, 10);

    attack(database, player, npc.tileId, { LEGIONNAIRE: 10 });

    expect(getReturnMovement(database)).toBeUndefined();
    expect(getTroops(database, npc.tileId)).toStrictEqual({ PRAETORIAN: 499 });
    expect(getTroopUpkeep(database, player.tileId)).toBe(0);

    const [report] = getReports(database);
    expect(report.outcome).toBe('attackerFullLoss');

    const battle = getBattle(database, report.id);
    expect(battle.outcome.loot).toStrictEqual([0, 0, 0, 0]);
    expect(battle.statistics.defender).toBeNull();
  });

  test('leaves survivors on both sides of a raid', async () => {
    using database = await prepareTestDatabase();
    const { player, npc } = setupVillages(database);

    setTestIdleTroops(database, 'PRAETORIAN', 100, npc.tileId);

    raid(database, player, npc.tileId, { IMPERIAN: 100 });

    const { PRAETORIAN: defenders } = getTroops(database, npc.tileId);
    const { IMPERIAN: attackers } = getReturnMovement(database)!.troops;

    expect(defenders).toBeGreaterThan(0);
    expect(defenders).toBeLessThan(100);
    expect(attackers).toBeGreaterThan(0);
    expect(attackers).toBeLessThan(100);
  });

  test('carries only as much loot as the survivors can', async () => {
    using database = await prepareTestDatabase();
    const { player, npc } = setupVillages(database);

    setTestIdleTroops(database, 'LEGIONNAIRE', 4, npc.tileId);

    attack(database, player, npc.tileId, { IMPERIAN: 6 });

    const { troops, loot } = getReturnMovement(database)!;
    const survivors = troops.IMPERIAN!;

    expect(survivors).toBeLessThan(6);
    expect(getTotal(loot!)).toBe(survivors * 50);
  });

  test('credits enemy casualties and completes kill quests', async () => {
    using database = await prepareTestDatabase();
    const { player, npc } = setupVillages(database);

    setTestIdleTroops(database, 'LEGIONNAIRE', 50, npc.tileId);
    database.exec({ sql: 'DELETE FROM quests WHERE village_id IS NULL;' });
    database.exec({
      sql: `
        INSERT INTO quests (player_id, quest_id, village_id)
        SELECT $player_id, value, NULL
        FROM json_each('["killCount-10", "killCount-100"]');
      `,
      bind: { $player_id: PLAYER_ID },
    });

    attack(database, player, npc.tileId, { IMPERIAN: 200 });

    expect(
      database.selectValue({
        sql: `
          SELECT amount FROM enemy_casualty_totals
          WHERE player_id = $player_id
            AND unit_id = (SELECT id FROM unit_ids WHERE unit = 'LEGIONNAIRE');
        `,
        bind: { $player_id: PLAYER_ID },
        schema: z.number(),
      }),
    ).toBe(50);
    expect(
      database.selectValues({
        sql: 'SELECT quest_id FROM quests WHERE village_id IS NULL AND completed_at = $timestamp;',
        bind: { $timestamp: RESOLVES_AT },
        schema: z.string(),
      }),
    ).toStrictEqual(['killCount-10']);
  });

  test.each([
    { name: 'the target was destroyed', isOwn: false },
    { name: 'the target now belongs to the attacker', isOwn: true },
  ])('sends troops home without a battle when $name', async ({ isOwn }) => {
    using database = await prepareTestDatabase();
    const { player } = setupVillages(database);
    const target = createTestVillage(database, 'Second');

    if (!isOwn) {
      database.exec({
        sql: 'DELETE FROM villages WHERE id = $village_id;',
        bind: { $village_id: target.id },
      });
    }

    attack(database, player, target.tileId, { IMPERIAN: 10 });

    expect(getReturnMovement(database)!.troops).toStrictEqual({ IMPERIAN: 10 });
    expect(getReports(database)).toStrictEqual([]);
  });

  test('resolves the battle even if battle reports are turned off', async () => {
    using database = await prepareTestDatabase();
    const { player, npc } = setupVillages(database);

    setTestIdleTroops(database, 'LEGIONNAIRE', 5, npc.tileId);
    database.exec({
      sql: "INSERT INTO report_generation_settings (player_id, filter) VALUES ($player_id, 'battle');",
      bind: { $player_id: PLAYER_ID },
    });

    attack(database, player, npc.tileId, { IMPERIAN: 100 });

    expect(getReports(database)).toStrictEqual([]);
    expect(getTroops(database, npc.tileId)).toStrictEqual({});
  });
});

describe('crannies', () => {
  test.each([
    { tribe: 'gauls', unitId: 'SWORDSMAN', item: null, loot: 300 },
    { tribe: 'teutons', unitId: 'AXEMAN', item: null, loot: 320 },
    {
      tribe: 'gauls',
      unitId: 'SWORDSMAN',
      item: 'RARE_THIEFS_POUCH',
      loot: 320,
    },
    {
      tribe: 'teutons',
      unitId: 'AXEMAN',
      item: 'COMMON_THIEFS_POUCH',
      loot: 330,
    },
  ] as const)(
    'hides resources from a hero of $tribe with $item',
    async ({ tribe, unitId, item, loot }) => {
      using database = await prepareTestDatabase();
      const { player, npc } = setupVillages(database);

      if (item !== null) {
        const { id: itemId } = getItemByName(item);

        addHeroInventoryItem(
          database,
          getHeroIdByPlayerId(database, PLAYER_ID),
          itemId,
          1,
        );
        equipItem(database, PLAYER_ID, itemId, 1);
      }

      database.exec({
        sql: `
          UPDATE players SET tribe_id = (SELECT id FROM tribe_ids WHERE tribe = $tribe)
          WHERE id = $player_id;
        `,
        bind: { $tribe: tribe, $player_id: PLAYER_ID },
      });
      database.exec({
        sql: `
          INSERT INTO effects (effect_id, value, type_id, scope_id, source_id, tile_id, source_specifier)
          VALUES (
            (SELECT id FROM effect_ids WHERE effect = 'crannyCapacity'),
            100,
            (SELECT id FROM effect_type_ids WHERE type = 'base'),
            (SELECT id FROM effect_scope_ids WHERE scope = 'village'),
            (SELECT id FROM effect_source_ids WHERE source = 'building'),
            $tile_id,
            19
          );
        `,
        bind: { $tile_id: npc.tileId },
      });

      attack(database, player, npc.tileId, { [unitId]: 100, HERO: 1 });

      expect(getTotal(getReturnMovement(database)!.loot!)).toBe(loot);
    },
  );
});

describe('hero', () => {
  test('loses health and gains experience for the wheat upkeep of killed units', async () => {
    using database = await prepareTestDatabase();
    const { player, npc } = setupVillages(database);

    setHero(database, { health: 80, experience: 100, attackPower: 500 });
    setTestIdleTroops(database, 'LEGIONNAIRE', 50, npc.tileId);

    attack(database, player, npc.tileId, { HERO: 1, IMPERIAN: 100 });

    const hero = getHero(database);
    expect(hero.health).toBeLessThan(80);
    expect(hero.health).toBeGreaterThan(0);
    expect(hero.experience).toBe(150);
    expect(hero.nextHealthRegenerationAt).toBeGreaterThan(RESOLVES_AT);
    expect(getReturnMovement(database)!.troops.HERO).toBe(1);

    const [report] = getReports(database);
    expect(getBattle(database, report.id).attacker.troops.hero).toMatchObject({
      healthBefore: 80,
      healthAfter: hero.health,
      experienceGained: 50,
    });
  });

  test('dies with the army and stops contributing to its village', async () => {
    using database = await prepareTestDatabase();
    const { player, npc } = setupVillages(database);

    setHero(database, { health: 100, experience: 0, attackPower: 100 });
    setTestIdleTroops(database, 'PRAETORIAN', 1000, npc.tileId);

    attack(database, player, npc.tileId, { HERO: 1, LEGIONNAIRE: 10 });

    expect(getHero(database)).toMatchObject({
      health: 0,
      nextHealthRegenerationAt: null,
    });
    expect(getReturnMovement(database)).toBeUndefined();
    expect(
      database.selectValue({
        sql: `
          SELECT COUNT(*) FROM effects WHERE tile_id = $tile_id
            AND source_id = (SELECT id FROM effect_source_ids WHERE source = 'hero');
        `,
        bind: { $tile_id: player.tileId },
        schema: z.number(),
      }),
    ).toBe(0);
  });

  test('is removed from the village it dies defending', async () => {
    using database = await prepareTestDatabase();
    const { player, npc } = setupVillages(database);

    setHero(database, { health: 100, experience: 0, attackPower: 100 });
    setTestIdleTroops(database, 'HERO', 1, player.tileId);

    attack(database, npc, player.tileId, { IMPERIAN: 1000 });

    expect(getHero(database).health).toBe(0);
    expect(getTroops(database, player.tileId)).toStrictEqual({});
  });

  describe('world items', () => {
    const setWorldItem = (database: DbFacade, tileId: number) => {
      database.exec({ sql: 'DELETE FROM world_items;' });
      database.exec({
        sql: 'INSERT INTO world_items (item_id, amount, tile_id) VALUES (1021, 3, $tile_id);',
        bind: { $tile_id: tileId },
      });
    };

    const getItemAmounts = (database: DbFacade) => {
      return database.selectObject({
        sql: `
          SELECT
            (SELECT COUNT(*) FROM world_items) AS onMap,
            (SELECT COALESCE(SUM(amount), 0) FROM hero_inventory WHERE item_id = 1021) AS inInventory;
        `,
        schema: z.strictObject({ onMap: z.number(), inInventory: z.number() }),
      });
    };

    test('are carried off from a defeated village', async () => {
      using database = await prepareTestDatabase();
      const { player, npc } = setupVillages(database);

      setWorldItem(database, npc.tileId);
      setTestIdleTroops(database, 'LEGIONNAIRE', 10, npc.tileId);
      attack(database, player, npc.tileId, { HERO: 1, IMPERIAN: 100 });

      expect(getItemAmounts(database)).toStrictEqual({
        onMap: 0,
        inInventory: 3,
      });

      const [report] = getReports(database);
      expect(getBattle(database, report.id).outcome.stolenItems).toStrictEqual([
        { itemId: 1021, amount: 3 },
      ]);
    });

    test('stay in the village without a hero to carry them', async () => {
      using database = await prepareTestDatabase();
      const { player, npc } = setupVillages(database);

      setWorldItem(database, npc.tileId);
      attack(database, player, npc.tileId, { IMPERIAN: 100 });

      expect(getItemAmounts(database)).toStrictEqual({
        onMap: 1,
        inInventory: 0,
      });
    });

    test('stay in the village while somebody defends it', async () => {
      using database = await prepareTestDatabase();
      const { player, npc } = setupVillages(database);

      setWorldItem(database, npc.tileId);
      setTestIdleTroops(database, 'LEGIONNAIRE', 100, npc.tileId);
      raid(database, player, npc.tileId, { HERO: 1, IMPERIAN: 100 });

      expect(getTroops(database, npc.tileId)).not.toStrictEqual({});
      expect(getItemAmounts(database)).toStrictEqual({
        onMap: 1,
        inInventory: 0,
      });
    });
  });
});

describe('wounded troops', () => {
  test.each([
    { buildingId: 'HOSPITAL', legionnaires: 40, imperians: 4 },
    { buildingId: 'ASCLEPEION', legionnaires: 60, imperians: 6 },
  ] as const)(
    'treats a share of lost attackers in the $buildingId',
    async ({ buildingId, legionnaires, imperians }) => {
      using database = await prepareTestDatabase();
      const { player, npc } = setupVillages(database);

      setTestBuildingLevel(database, player.id, buildingId, 1);
      setTestIdleTroops(database, 'PRAETORIAN', 5000, npc.tileId);

      attack(database, player, npc.tileId, {
        LEGIONNAIRE: 100,
        IMPERIAN: 11,
        ROMAN_CATAPULT: 10,
      });

      expect(getWoundedTroops(database, player.id)).toStrictEqual([
        { unitId: 'IMPERIAN', amount: imperians },
        { unitId: 'LEGIONNAIRE', amount: legionnaires },
      ]);

      const [report] = getReports(database);
      const { units } = getBattle(database, report.id).attacker.troops;
      expect(
        units.find(({ unitId }) => unitId === 'LEGIONNAIRE'),
      ).toMatchObject({ amountAfter: 0, amountHospitalized: legionnaires });
    },
  );

  test('adds to already wounded troops after applying their decay', async () => {
    using database = await prepareTestDatabase();
    const { player, npc } = setupVillages(database);
    const dayInMilliseconds = 24 * 60 * 60 * 1000;

    setTestBuildingLevel(database, player.id, 'HOSPITAL', 1);
    setTestIdleTroops(database, 'PRAETORIAN', 5000, npc.tileId);
    database.exec({
      sql: `
        INSERT INTO wounded_troops (village_id, unit_id, amount, updated_at)
        SELECT $village_id, id, 100, $updated_at FROM unit_ids WHERE unit = 'LEGIONNAIRE';
      `,
      bind: {
        $village_id: player.id,
        $updated_at: RESOLVES_AT - dayInMilliseconds,
      },
    });

    attack(database, player, npc.tileId, { LEGIONNAIRE: 100 });

    expect(getWoundedTroops(database, player.id)).toStrictEqual([
      { unitId: 'LEGIONNAIRE', amount: 130 },
    ]);
  });

  test('needs a hospital in the village the troops come from', async () => {
    using database = await prepareTestDatabase();
    const { player, npc } = setupVillages(database);

    setTestBuildingLevel(database, npc.id, 'HOSPITAL', 20);
    setTestIdleTroops(database, 'PRAETORIAN', 5000, npc.tileId);

    attack(database, player, npc.tileId, { LEGIONNAIRE: 100 });

    expect(getWoundedTroops(database, player.id)).toStrictEqual([]);
    expect(getWoundedTroops(database, npc.id)).toStrictEqual([]);
  });
});

describe('defending', () => {
  test('applies losses, upkeep and reports to every defending village', async () => {
    using database = await prepareTestDatabase();
    const { player, npc } = setupVillages(database);
    const ally = createTestVillage(database, 'Second', {
      resourceSite: { updatedAt: RESOLVES_AT },
    });

    setTestBuildingLevel(database, player.id, 'HOSPITAL', 1);
    setTestBuildingLevel(database, ally.id, 'HOSPITAL', 1);
    setTestIdleTroops(database, 'PHALANX', 100, player.tileId);
    addTroops(database, player.tileId, ally.tileId, { SWORDSMAN: 50 });
    setTroopUpkeep(database, player.tileId, 150);
    setTroopUpkeep(database, npc.tileId, 1000);

    const result = attack(database, npc, player.tileId, { IMPERIAN: 1000 });

    expect(getTroops(database, player.tileId)).toStrictEqual({});
    expect(getTroops(database, player.tileId, ally.tileId)).toStrictEqual({});
    expect(getTroopUpkeep(database, player.tileId)).toBe(0);
    expect(getWoundedTroops(database, player.id)).toStrictEqual([
      { unitId: 'PHALANX', amount: 40 },
    ]);
    expect(getWoundedTroops(database, ally.id)).toStrictEqual([]);

    expect(getReports(database)).toMatchObject([
      { villageId: player.id, outcome: 'defenderFullLoss' },
      { villageId: ally.id, outcome: 'defenderFullLoss' },
    ]);
    expect(result).toStrictEqual({
      affectedVillageIds: [npc.id, player.id, ally.id],
      affectedTileIds: [npc.tileId, player.tileId, ally.tileId],
    });
  });

  test('credits the attackers killed by the player', async () => {
    using database = await prepareTestDatabase();
    const { player, npc } = setupVillages(database);

    setTestIdleTroops(database, 'PHALANX', 1000, player.tileId);

    attack(database, npc, player.tileId, { LEGIONNAIRE: 30 });

    expect(getReports(database)).toMatchObject([
      { villageId: player.id, outcome: 'defenderSomeLoss' },
    ]);
    expect(
      database.selectValue({
        sql: 'SELECT SUM(amount) FROM enemy_casualty_totals WHERE player_id = $player_id;',
        bind: { $player_id: PLAYER_ID },
        schema: z.number(),
      }),
    ).toBe(30);
  });
});

describe('oases', () => {
  const hasScheduledRepopulation = (database: DbFacade, tileId: number) => {
    return (
      database.selectValue({
        sql: `
          SELECT COUNT(*) FROM events
          WHERE type = 'oasisRepopulation' AND meta ->> '$.oasisTileId' = $tile_id;
        `,
        bind: { $tile_id: tileId },
        schema: z.number(),
      }) === 1
    );
  };

  const setAnimals = (
    database: DbFacade,
    tileId: number,
    animals: Partial<Record<UnitId, number>>,
  ) => {
    removeTestTroops(database, tileId);
    addTroops(database, tileId, tileId, animals);
  };

  test('repopulates only after every animal is killed', async () => {
    using database = await prepareTestDatabase();
    const { player } = setupVillages(database);
    const oasisTileId = getUnoccupiedOasisTileId(database);

    setAnimals(database, oasisTileId, { RAT: 20, SPIDER: 10 });
    raid(database, player, oasisTileId, { IMPERIAN: 20 });

    expect(getTroops(database, oasisTileId)).not.toStrictEqual({});
    expect(hasScheduledRepopulation(database, oasisTileId)).toBe(false);

    attack(database, player, oasisTileId, { IMPERIAN: 500 });

    expect(getTroops(database, oasisTileId)).toStrictEqual({});
    expect(hasScheduledRepopulation(database, oasisTileId)).toBe(true);
  });

  test("feeds troops in the player's oasis from home and reports to its owner", async () => {
    using database = await prepareTestDatabase();
    const { player, npc } = setupVillages(database);
    const oasisTileId = getUnoccupiedOasisTileId(database);

    occupyOasisForVillage(database, player.id, oasisTileId, 1000);
    addTroops(database, oasisTileId, player.tileId, { PHALANX: 50 });
    setTroopUpkeep(database, player.tileId, 50);

    attack(database, npc, oasisTileId, { IMPERIAN: 1000 });

    expect(getTroops(database, oasisTileId, player.tileId)).toStrictEqual({});
    expect(getTroopUpkeep(database, player.tileId)).toBe(0);
    expect(hasScheduledRepopulation(database, oasisTileId)).toBe(false);

    const reports = getReports(database);
    expect(reports).toMatchObject([
      { villageId: player.id, outcome: 'defenderFullLoss' },
    ]);

    const { defender, statistics } = getBattle(database, reports[0].id);
    expect(defender.reinforcements[0].troops.units).toMatchObject([
      { unitId: 'PHALANX', amountBefore: 50, amountAfter: 0 },
    ]);
    expect(statistics.defender).not.toBeNull();
  });
});
