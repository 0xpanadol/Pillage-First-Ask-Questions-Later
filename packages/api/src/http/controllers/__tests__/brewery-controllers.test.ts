import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import {
  createTestVillage,
  getTestVillage,
  prepareTestDatabase,
  setTestBuildingLevel,
  setTestDeveloperSetting,
  setTestVillageResources,
} from '@pillage-first/api/testing';
import {
  BREWERY_CELEBRATION_COST,
  calculateBreweryCelebrationDuration,
} from '@pillage-first/game-assets/utils/brewery';
import type { Brew } from '@pillage-first/types/models/celebration';
import type { DbFacade } from '@pillage-first/utils/facades/database';
import { getResources, NPC_ID } from '../../../utils/__tests__/battle-helpers';
import {
  getBrewery,
  startVillageBreweryCelebration,
} from '../brewery-controllers';
import { createControllerArgs } from './utils/controller-args';

const now = 1_000_000;
const duration = calculateBreweryCelebrationDuration(1);

const get = (database: DbFacade) => {
  return getBrewery(database, createControllerArgs<'/me/brewery'>({}));
};

const start = (database: DbFacade, villageId: number, brew: Brew = 'war') => {
  startVillageBreweryCelebration(
    database,
    createControllerArgs<'/villages/:villageId/brewery-celebration', 'post'>({
      path: { villageId },
      body: { brew },
    }),
  );
};

const setupBrewery = (database: DbFacade, level = 5) => {
  const village = getTestVillage(database);
  const [wood, clay, iron, wheat] = BREWERY_CELEBRATION_COST;

  setTestBuildingLevel(database, village.id, 'BREWERY', level, 32);
  database.exec({
    sql: `
      INSERT INTO effects (effect_id, value, type_id, scope_id, source_id, tile_id, source_specifier)
      SELECT ei.id, 20000, eti.id, esi.id, eso.id, $tile_id, 33
      FROM effect_ids ei
        JOIN effect_type_ids eti ON eti.type = 'base'
        JOIN effect_scope_ids esi ON esi.scope = 'village'
        JOIN effect_source_ids eso ON eso.source = 'building'
      WHERE ei.effect IN ('warehouseCapacity', 'granaryCapacity');
    `,
    bind: { $tile_id: village.tileId },
  });
  setTestVillageResources(
    database,
    village.tileId,
    { wood: wood + 1, clay: clay + 2, iron: iron + 3, wheat: wheat + 4 },
    now,
  );

  return village;
};

beforeEach(() => {
  vi.useFakeTimers({ now });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('brewery', () => {
  test('is as good as the highest Brewery of all villages', async () => {
    using database = await prepareTestDatabase();

    expect(get(database)).toStrictEqual({ level: 0, celebration: null });

    setupBrewery(database, 5);
    const outpost = createTestVillage(database, 'Outpost');
    const npcVillage = createTestVillage(database, 'Npc village', {
      playerId: NPC_ID,
    });

    setTestBuildingLevel(database, outpost.id, 'BREWERY', 9);
    setTestBuildingLevel(database, npcVillage.id, 'BREWERY', 20);

    expect(get(database)).toStrictEqual({ level: 9, celebration: null });
  });
});

describe('brewery celebration', () => {
  test('is paid by the village and lasts for three days', async () => {
    using database = await prepareTestDatabase();
    const village = setupBrewery(database);

    start(database, village.id, 'siege');

    expect(duration).toBe(3 * 24 * 60 * 60 * 1000);
    expect(get(database).celebration).toStrictEqual({
      brew: 'siege',
      endsAt: now + duration,
    });
    expect(getResources(database, village.tileId)).toStrictEqual({
      wood: 1,
      clay: 2,
      iron: 3,
      wheat: 4,
    });

    vi.setSystemTime(now + duration);

    expect(get(database).celebration).toBeNull();
  });

  test('ends sooner in faster game worlds', async () => {
    using database = await prepareTestDatabase();
    const village = setupBrewery(database);

    database.exec({ sql: 'UPDATE servers SET speed = 3;' });
    start(database, village.id);

    expect(get(database).celebration?.endsAt).toBe(now + duration / 3);
  });

  test('has to end before any village can hold the next one', async () => {
    using database = await prepareTestDatabase();
    const village = setupBrewery(database);
    const outpost = createTestVillage(database, 'Outpost');

    setTestBuildingLevel(database, outpost.id, 'BREWERY', 1);
    setTestDeveloperSetting(database, 'is_free_celebrations_enabled', 1);
    start(database, village.id, 'war');

    for (const { id } of [village, outpost]) {
      expect(() => start(database, id, 'siege')).toThrow(
        'Another Brewery celebration is still going on',
      );
    }

    vi.setSystemTime(now + duration);
    start(database, outpost.id, 'siege');

    expect(get(database).celebration).toStrictEqual({
      brew: 'siege',
      endsAt: now + 2 * duration,
    });
  });

  test('needs a Brewery in a village of the player', async () => {
    using database = await prepareTestDatabase();
    const { id } = getTestVillage(database);
    const npcVillage = createTestVillage(database, 'Npc village', {
      playerId: NPC_ID,
    });

    setTestDeveloperSetting(database, 'is_free_celebrations_enabled', 1);
    setTestBuildingLevel(database, npcVillage.id, 'BREWERY', 20);

    expect(() => start(database, npcVillage.id)).toThrow(
      'Village does not belong to player',
    );
    expect(() => start(database, id)).toThrow('Brewery is required');

    // Its construction isn't finished yet.
    setTestBuildingLevel(database, id, 'BREWERY', 0);
    expect(() => start(database, id)).toThrow('Brewery is required');
    expect(get(database).celebration).toBeNull();
  });

  test('needs enough resources', async () => {
    using database = await prepareTestDatabase();
    const village = setupBrewery(database);
    const [wood, clay, iron, wheat] = BREWERY_CELEBRATION_COST;
    const resources = { wood, clay, iron, wheat: wheat - 1 };

    setTestVillageResources(database, village.tileId, resources, now);

    expect(() => start(database, village.id)).toThrow('Not enough resources');
    expect(get(database).celebration).toBeNull();
    expect(getResources(database, village.tileId)).toStrictEqual(resources);
  });

  test('can be free and replaced by developers', async () => {
    using database = await prepareTestDatabase();
    const village = setupBrewery(database);
    const resources = getResources(database, village.tileId);

    setTestDeveloperSetting(database, 'is_free_celebrations_enabled', 1);
    setTestDeveloperSetting(database, 'is_instant_celebrations_enabled', 1);
    start(database, village.id, 'war');
    vi.setSystemTime(now + 1);
    start(database, village.id, 'conquest');

    expect(get(database).celebration).toStrictEqual({
      brew: 'conquest',
      endsAt: now + 1 + duration,
    });
    expect(getResources(database, village.tileId)).toStrictEqual(resources);
  });
});
