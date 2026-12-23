import { describe, expect, test } from 'vitest';
import { z } from 'zod';
import {
  createTestVillage,
  getTestVillage,
  prepareTestDatabase,
} from '@pillage-first/api/testing';
import { artifacts, silverItem } from '@pillage-first/game-assets/items';
import { PLAYER_ID } from '@pillage-first/game-assets/player';
import { getItemByName } from '@pillage-first/game-assets/utils/items';
import {
  createHeroRevivalEventMock,
  createTroopMovementAdventureEventMock,
} from '@pillage-first/mocks/event';
import type { HeroItem } from '@pillage-first/types/models/hero-item';
import type { HeroLoadoutSlot } from '@pillage-first/types/models/hero-loadout';
import type { DbFacade } from '@pillage-first/utils/facades/database';
import { getPlayerHeroAdventureStateAt } from '../adventures';
import {
  addHeroInventoryItem,
  getHeroIdByPlayerId,
  getHeroInventoryAmount,
  getHeroVillage,
  onHeroDeath,
} from '../hero';
import { consumeItem, equipItem, unequipItem } from '../hero-items';
import { insertEvents } from '../insert-events';
import { adjustLoyalty, getLoyalty } from '../loyalty';
import { trapTroops } from '../trapper';

const itemId = (name: HeroItem['name']) => getItemByName(name).id;

const giveItem = (database: DbFacade, name: HeroItem['name'], amount = 1) => {
  addHeroInventoryItem(
    database,
    getHeroIdByPlayerId(database, PLAYER_ID),
    itemId(name),
    amount,
  );
};

const getOwnedAmount = (database: DbFacade, name: HeroItem['name']) => {
  return getHeroInventoryAmount(
    database,
    getHeroIdByPlayerId(database, PLAYER_ID),
    itemId(name),
  );
};

const getEquippedItem = (database: DbFacade, slot: HeroLoadoutSlot) => {
  return database.selectObject({
    sql: 'SELECT item_id AS itemId, amount FROM hero_equipped_items WHERE slot = $slot;',
    bind: { $slot: slot },
    schema: z.strictObject({ itemId: z.number(), amount: z.number() }),
  });
};

const getHeroStats = (database: DbFacade) => {
  return database.selectObject({
    sql: `
      SELECT
        health,
        experience,
        speed,
        base_attack_power AS attackPower,
        damage_reduction AS damageReduction
      FROM heroes
      WHERE player_id = $player_id;
    `,
    bind: { $player_id: PLAYER_ID },
    schema: z.strictObject({
      health: z.number(),
      experience: z.number(),
      speed: z.number(),
      attackPower: z.number(),
      damageReduction: z.number(),
    }),
  })!;
};

const getHeroProductionEffects = (database: DbFacade) => {
  return Object.fromEntries(
    database
      .selectObjects({
        sql: `
          SELECT ei.effect, e.value
          FROM effects e
            JOIN effect_ids ei ON ei.id = e.effect_id
          WHERE e.source_id = (SELECT id FROM effect_source_ids WHERE source = 'hero')
            AND e.tile_id = $tile_id;
        `,
        bind: { $tile_id: getHeroVillage(database, PLAYER_ID).tileId },
        schema: z.strictObject({ effect: z.string(), value: z.number() }),
      })
      .map(({ effect, value }) => [effect, value]),
  );
};

const getStationedHeroCount = (database: DbFacade) => {
  return database.selectValue({
    sql: `
      SELECT COALESCE(SUM(amount), 0)
      FROM troops
      WHERE unit_id = (SELECT id FROM unit_ids WHERE unit = 'HERO');
    `,
    schema: z.number(),
  });
};

const setHeroHealth = (database: DbFacade, health: number) => {
  database.exec({
    sql: 'UPDATE heroes SET health = $health, next_health_regeneration_at = NULL WHERE player_id = $player_id;',
    bind: { $health: health, $player_id: PLAYER_ID },
  });
};

const killHero = (database: DbFacade) => {
  setHeroHealth(database, 0);
  database.exec({
    sql: "DELETE FROM troops WHERE unit_id = (SELECT id FROM unit_ids WHERE unit = 'HERO');",
  });
  onHeroDeath(database, Date.now());
};

const sendHeroOnAdventure = (database: DbFacade) => {
  const village = getTestVillage(database);

  insertEvents(database, [
    createTroopMovementAdventureEventMock({
      villageId: village.id,
      originTileId: village.tileId,
      targetTileId: village.tileId,
      startsAt: Date.now(),
      duration: 60_000,
      troops: { HERO: 1 },
    }),
  ]);
};

describe(equipItem, () => {
  test.each([
    ['COMMON_HELMET', 'head'],
    ['COMMON_PLATE_BODY_ARMOR', 'torso'],
    ['COMMON_LEG_GUARDS', 'legs'],
    ['COMMON_BOOTS', 'boots'],
    ['COMMON_SWORD', 'right-hand'],
    ['COMMON_SHIELD', 'left-hand'],
    ['COMMON_HORSE', 'horse'],
    ['ANIMAL_CAGE', 'consumable'],
  ] satisfies [HeroItem['name'], HeroLoadoutSlot][])(
    'moves %s from inventory to the %s slot',
    async (name, slot) => {
      using database = await prepareTestDatabase();
      giveItem(database, name);

      equipItem(database, PLAYER_ID, itemId(name), 1);

      expect(getEquippedItem(database, slot)).toEqual({
        itemId: itemId(name),
        amount: 1,
      });
      expect(getOwnedAmount(database, name)).toBe(0);
    },
  );

  test('applies the bonuses of equipped items and removes them when unequipped', async () => {
    using database = await prepareTestDatabase();
    const initialStats = getHeroStats(database);
    giveItem(database, 'COMMON_SWORD');
    giveItem(database, 'COMMON_SHIELD');
    giveItem(database, 'COMMON_BOOTS');

    equipItem(database, PLAYER_ID, itemId('COMMON_SWORD'), 1);
    equipItem(database, PLAYER_ID, itemId('COMMON_SHIELD'), 1);
    equipItem(database, PLAYER_ID, itemId('COMMON_BOOTS'), 1);

    expect(getHeroStats(database)).toEqual({
      ...initialStats,
      attackPower: initialStats.attackPower + 150,
      damageReduction: initialStats.damageReduction + 2,
      speed: initialStats.speed + 3,
    });

    unequipItem(database, PLAYER_ID, 'right-hand');
    unequipItem(database, PLAYER_ID, 'left-hand');
    unequipItem(database, PLAYER_ID, 'boots');

    expect(getHeroStats(database)).toEqual(initialStats);
  });

  test('returns the replaced item to inventory', async () => {
    using database = await prepareTestDatabase();
    giveItem(database, 'COMMON_HORSE');
    giveItem(database, 'RARE_HORSE');

    equipItem(database, PLAYER_ID, itemId('COMMON_HORSE'), 1);
    equipItem(database, PLAYER_ID, itemId('RARE_HORSE'), 1);

    expect(getEquippedItem(database, 'horse')).toEqual({
      itemId: itemId('RARE_HORSE'),
      amount: 1,
    });
    expect(getOwnedAmount(database, 'COMMON_HORSE')).toBe(1);
    expect(getOwnedAmount(database, 'RARE_HORSE')).toBe(0);
  });

  test('never wears the same item twice', async () => {
    using database = await prepareTestDatabase();
    giveItem(database, 'COMMON_HORSE', 2);

    equipItem(database, PLAYER_ID, itemId('COMMON_HORSE'), 1);
    equipItem(database, PLAYER_ID, itemId('COMMON_HORSE'), 1);

    expect(getEquippedItem(database, 'horse')?.amount).toBe(1);
    expect(getOwnedAmount(database, 'COMMON_HORSE')).toBe(1);
  });

  test('adds to the equipped stack of consumables', async () => {
    using database = await prepareTestDatabase();
    giveItem(database, 'ANIMAL_CAGE', 10);

    equipItem(database, PLAYER_ID, itemId('ANIMAL_CAGE'), 5);
    equipItem(database, PLAYER_ID, itemId('ANIMAL_CAGE'), 3);

    expect(getEquippedItem(database, 'consumable')?.amount).toBe(8);
    expect(getOwnedAmount(database, 'ANIMAL_CAGE')).toBe(2);

    unequipItem(database, PLAYER_ID, 'consumable');

    expect(getEquippedItem(database, 'consumable')).toBeUndefined();
    expect(getOwnedAmount(database, 'ANIMAL_CAGE')).toBe(10);
  });

  test('rejects items the hero does not own', async () => {
    using database = await prepareTestDatabase();
    giveItem(database, 'ANIMAL_CAGE', 2);

    expect(() =>
      equipItem(database, PLAYER_ID, itemId('RARE_SWORD'), 1),
    ).toThrow('Not enough items in inventory');
    expect(() =>
      equipItem(database, PLAYER_ID, itemId('ANIMAL_CAGE'), 3),
    ).toThrow('Not enough items in inventory');
    expect(() => equipItem(database, PLAYER_ID, 999_999, 1)).toThrow(
      'Not enough items in inventory',
    );
  });

  test('rejects wearing several items in one slot', async () => {
    using database = await prepareTestDatabase();
    giveItem(database, 'COMMON_HORSE', 2);

    expect(() =>
      equipItem(database, PLAYER_ID, itemId('COMMON_HORSE'), 2),
    ).toThrow('Only one item can be worn per equipment slot');
  });

  test.each([artifacts[0].name, silverItem.name, 'HEALING_POTION'] as const)(
    'rejects equipping %s',
    async (name) => {
      using database = await prepareTestDatabase();
      giveItem(database, name);

      expect(() => equipItem(database, PLAYER_ID, itemId(name), 1)).toThrow(
        'Item cannot be equipped',
      );
    },
  );

  test('rejects equipment changes while hero is travelling', async () => {
    using database = await prepareTestDatabase();
    giveItem(database, 'COMMON_HORSE', 2);
    equipItem(database, PLAYER_ID, itemId('COMMON_HORSE'), 1);
    sendHeroOnAdventure(database);

    expect(() =>
      equipItem(database, PLAYER_ID, itemId('COMMON_HORSE'), 1),
    ).toThrow('Equipment cannot be changed while hero is travelling');
    expect(() => unequipItem(database, PLAYER_ID, 'horse')).toThrow(
      'Equipment cannot be changed while hero is travelling',
    );
  });
});

describe('equipment of a captured hero', () => {
  test('stays the way it is', async () => {
    using database = await prepareTestDatabase();
    const { tileId } = getTestVillage(database);
    const captor = createTestVillage(database, 'Captor', { playerId: 2 });

    giveItem(database, 'COMMON_HORSE');
    trapTroops(database, captor.id, tileId, { HERO: 1 });

    expect(() =>
      equipItem(database, PLAYER_ID, itemId('COMMON_HORSE'), 1),
    ).toThrow('Equipment cannot be changed while hero is imprisoned');
  });
});

describe(consumeItem, () => {
  test('rejects items the hero does not own', async () => {
    using database = await prepareTestDatabase();
    giveItem(database, 'EXPERIENCE_SCROLL', 2);

    expect(() =>
      consumeItem(database, PLAYER_ID, itemId('EXPERIENCE_SCROLL'), 3, 0),
    ).toThrow('Not enough items in inventory');
    expect(() => consumeItem(database, PLAYER_ID, 999_999, 1, 0)).toThrow(
      'Not enough items in inventory',
    );
  });

  test.each([
    artifacts[0].name,
    silverItem.name,
    'ANIMAL_CAGE',
    'COMMON_HORSE',
  ] as const)('rejects using %s', async (name) => {
    using database = await prepareTestDatabase();
    giveItem(database, name);

    expect(() =>
      consumeItem(database, PLAYER_ID, itemId(name), 1, Date.now()),
    ).toThrow('Item cannot be used');
    expect(getOwnedAmount(database, name)).toBe(1);
  });

  test('healing potions restore only missing health', async () => {
    using database = await prepareTestDatabase();
    giveItem(database, 'HEALING_POTION', 30);
    setHeroHealth(database, 85);

    consumeItem(database, PLAYER_ID, itemId('HEALING_POTION'), 30, Date.now());

    expect(getHeroStats(database).health).toBe(100);
    expect(getOwnedAmount(database, 'HEALING_POTION')).toBe(15);
  });

  test.each([
    [0, 'Healing potions cannot be used on a dead hero'],
    [100, 'Hero is already at full health'],
  ])('healing potions are not spent at %i health', async (health, error) => {
    using database = await prepareTestDatabase();
    giveItem(database, 'HEALING_POTION', 5);
    setHeroHealth(database, health);

    expect(() =>
      consumeItem(database, PLAYER_ID, itemId('HEALING_POTION'), 5, Date.now()),
    ).toThrow(error);
    expect(getHeroStats(database).health).toBe(health);
    expect(getOwnedAmount(database, 'HEALING_POTION')).toBe(5);
  });

  test('every used experience scroll grants experience', async () => {
    using database = await prepareTestDatabase();
    const { experience } = getHeroStats(database);
    giveItem(database, 'EXPERIENCE_SCROLL', 5);

    consumeItem(
      database,
      PLAYER_ID,
      itemId('EXPERIENCE_SCROLL'),
      4,
      Date.now(),
    );

    expect(getHeroStats(database).experience).toBe(experience + 40);
    expect(getOwnedAmount(database, 'EXPERIENCE_SCROLL')).toBe(1);
  });

  test('adventure maps add adventure points on top of the ones already earned', async () => {
    using database = await prepareTestDatabase();
    const timestamp = Date.now() + 7 * 24 * 60 * 60 * 1000;
    const before = getPlayerHeroAdventureStateAt(
      database,
      timestamp,
      PLAYER_ID,
    );
    giveItem(database, 'ADVENTURE_MAP', 3);

    consumeItem(database, PLAYER_ID, itemId('ADVENTURE_MAP'), 2, timestamp);

    const after = getPlayerHeroAdventureStateAt(database, timestamp, PLAYER_ID);

    expect(after.available).toBe(before.available + 2);
    expect(getOwnedAmount(database, 'ADVENTURE_MAP')).toBe(1);
  });

  test("loyalty seals restore only the missing loyalty of hero's home village", async () => {
    using database = await prepareTestDatabase();
    const timestamp = Date.now();
    const { tileId } = getHeroVillage(database, PLAYER_ID);
    adjustLoyalty(database, tileId, -7, timestamp);
    giveItem(database, 'LOYALTY_SEAL', 10);

    consumeItem(database, PLAYER_ID, itemId('LOYALTY_SEAL'), 3, timestamp);

    expect(getLoyalty(database, tileId, timestamp).loyalty).toBe(96);
    expect(getOwnedAmount(database, 'LOYALTY_SEAL')).toBe(7);

    consumeItem(database, PLAYER_ID, itemId('LOYALTY_SEAL'), 7, timestamp);

    expect(getLoyalty(database, tileId, timestamp).loyalty).toBe(100);
    expect(getOwnedAmount(database, 'LOYALTY_SEAL')).toBe(3);
    expect(() =>
      consumeItem(database, PLAYER_ID, itemId('LOYALTY_SEAL'), 1, timestamp),
    ).toThrow('Village loyalty is at maximum');
  });

  test('book of wisdom keeps equipment bonuses and the selected resource', async () => {
    using database = await prepareTestDatabase();
    const initialStats = getHeroStats(database);
    database.exec({
      sql: "UPDATE heroes SET resource_to_produce = 'iron', attack_bonus = 20;",
    });
    giveItem(database, 'COMMON_SWORD');
    giveItem(database, 'BOOK_OF_WISDOM', 2);
    equipItem(database, PLAYER_ID, itemId('COMMON_SWORD'), 1);
    database.exec({
      sql: 'UPDATE hero_selectable_attributes SET attack_power = 5, attack_bonus = 10;',
    });

    consumeItem(database, PLAYER_ID, itemId('BOOK_OF_WISDOM'), 1, Date.now());

    expect(getHeroStats(database).attackPower).toBe(
      initialStats.attackPower + 150,
    );
    expect(getHeroProductionEffects(database)).toEqual({
      woodProduction: 0,
      clayProduction: 0,
      ironProduction: 0,
      wheatProduction: 0,
    });
    expect(
      database.selectObject({
        sql: 'SELECT resource_to_produce AS resource, attack_bonus AS attackBonus FROM heroes;',
        schema: z.strictObject({
          resource: z.string(),
          attackBonus: z.number(),
        }),
      }),
    ).toEqual({ resource: 'iron', attackBonus: 0 });

    expect(() =>
      consumeItem(database, PLAYER_ID, itemId('BOOK_OF_WISDOM'), 1, Date.now()),
    ).toThrow('Hero has no attribute points to reset');
    expect(getOwnedAmount(database, 'BOOK_OF_WISDOM')).toBe(1);
  });

  test('revival potion revives a dead hero and cancels its pending revival', async () => {
    using database = await prepareTestDatabase();
    database.exec({ sql: "UPDATE heroes SET resource_to_produce = 'wood';" });
    const { villageId } = getHeroVillage(database, PLAYER_ID);
    giveItem(database, 'REVIVAL_POTION', 2);
    killHero(database);
    insertEvents(database, [createHeroRevivalEventMock({ villageId })]);

    consumeItem(database, PLAYER_ID, itemId('REVIVAL_POTION'), 1, Date.now());

    expect(getHeroStats(database).health).toBe(100);
    expect(getStationedHeroCount(database)).toBe(1);
    expect(getHeroProductionEffects(database)).toEqual({
      woodProduction: 120,
      clayProduction: 0,
      ironProduction: 0,
      wheatProduction: 0,
    });
    expect(
      database.selectValue({
        sql: "SELECT COUNT(*) FROM events WHERE type = 'heroRevival';",
        schema: z.number(),
      }),
    ).toBe(0);
    expect(getOwnedAmount(database, 'REVIVAL_POTION')).toBe(1);

    expect(() =>
      consumeItem(database, PLAYER_ID, itemId('REVIVAL_POTION'), 1, Date.now()),
    ).toThrow('Hero is already alive');
    expect(getStationedHeroCount(database)).toBe(1);
  });
});
