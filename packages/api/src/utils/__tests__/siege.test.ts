import { describe, expect, test } from 'vitest';
import { z } from 'zod';
import {
  createTestVillage,
  prepareTestDatabase,
  setTestBuildingLevel,
} from '@pillage-first/api/testing';
import {
  createBuildingLevelChangeEventMock,
  createTroopMovementAttackEventMock,
  createTroopMovementRaidEventMock,
} from '@pillage-first/mocks/event';
import type { BuildingId } from '@pillage-first/types/models/building';
import type { CatapultTarget } from '@pillage-first/types/models/game-event';
import type { TroopAmounts } from '@pillage-first/types/models/troop';
import type { DbFacade } from '@pillage-first/utils/facades/database';
import { createOffensiveMovementRules } from '../offensive-movements';
import {
  attack,
  getBattle,
  getReports,
  getUnoccupiedOasisTileId,
  NPC_ID,
  raid,
  setupVillages,
} from './battle-helpers';
import { insertEventFixture } from './event-resolver-helpers';

const catapults: TroopAmounts = { ROMAN_CATAPULT: 1000, LEGIONNAIRE: 1000 };

const getBuildings = (database: DbFacade, villageId: number) => {
  return database.selectObjects({
    sql: `
      SELECT bf.field_id AS fieldId, bi.building AS buildingId, bf.level
      FROM building_fields bf JOIN building_ids bi ON bi.id = bf.building_id
      WHERE bf.village_id = $village_id ORDER BY bf.field_id;
    `,
    bind: { $village_id: villageId },
    schema: z.strictObject({
      fieldId: z.number(),
      buildingId: z.string(),
      level: z.number(),
    }),
  });
};

const getConstructions = (database: DbFacade, villageId: number) => {
  return database.selectObjects({
    sql: `
      SELECT
        type,
        meta ->> '$.buildingFieldId' AS fieldId,
        meta ->> '$.previousLevel' AS previousLevel,
        meta ->> '$.level' AS level
      FROM events
      WHERE village_id = $village_id AND type LIKE 'building%'
      ORDER BY id;
    `,
    bind: { $village_id: villageId },
    schema: z.strictObject({
      type: z.string(),
      fieldId: z.number(),
      previousLevel: z.number(),
      level: z.number(),
    }),
  });
};

const getScheduledUpgrades = (database: DbFacade, villageId: number) => {
  return database.selectObjects({
    sql: `
      SELECT building_field_id AS fieldId, level
      FROM scheduled_building_upgrades WHERE village_id = $village_id
      ORDER BY queue_position, id;
    `,
    bind: { $village_id: villageId },
    schema: z.strictObject({ fieldId: z.number(), level: z.number() }),
  });
};

const scheduleUpgrade = (
  database: DbFacade,
  villageId: number,
  buildingId: BuildingId,
  buildingFieldId: number,
  level: number,
) => {
  database.exec({
    sql: `
      INSERT INTO scheduled_building_upgrades (building_id, village_id, building_field_id, level, queue_position)
      VALUES (
        (SELECT id FROM building_ids WHERE building = $building_id),
        $village_id, $building_field_id, $level, $level
      );
    `,
    bind: {
      $building_id: buildingId,
      $village_id: villageId,
      $building_field_id: buildingFieldId,
      $level: level,
    },
  });
};

const getPopulation = (database: DbFacade, tileId: number) => {
  return database.selectValue({
    sql: `
      SELECT -e.value
      FROM effects e
        JOIN effect_ids ei ON ei.id = e.effect_id
        JOIN effect_source_ids esi ON esi.id = e.source_id
      WHERE e.tile_id = $tile_id AND ei.effect = 'wheatProduction' AND esi.source = 'building'
        AND e.source_specifier = 0;
    `,
    bind: { $tile_id: tileId },
    schema: z.number(),
  })!;
};

describe('siege', () => {
  test('destroys the selected building and leaves the others alone', async () => {
    using database = await prepareTestDatabase();
    const { player, npc } = setupVillages(database);

    setTestBuildingLevel(database, npc.id, 'MARKETPLACE', 5, 20);
    setTestBuildingLevel(database, npc.id, 'WAREHOUSE', 5, 21);

    attack(database, player, npc.tileId, catapults, {
      catapultTargets: ['MARKETPLACE'],
    });

    const [{ id }] = getReports(database);

    expect(getBuildings(database, npc.id)).toStrictEqual([
      { fieldId: 21, buildingId: 'WAREHOUSE', level: 5 },
    ]);
    expect(getBattle(database, id).siegeResults).toStrictEqual([
      {
        requestedBuildingId: 'MARKETPLACE',
        targeting: 'selected',
        buildingId: 'MARKETPLACE',
        fieldId: 20,
        levelBefore: 5,
        levelAfter: 0,
        outcome: 'destroyed',
        reason: null,
      },
    ]);
  });

  test('only damages a building if there is not enough power left', async () => {
    using database = await prepareTestDatabase();
    const { player, npc } = setupVillages(database);

    setTestBuildingLevel(database, npc.id, 'WAREHOUSE', 20, 21);

    attack(
      database,
      player,
      npc.tileId,
      { ROMAN_CATAPULT: 20, LEGIONNAIRE: 100 },
      { catapultTargets: ['WAREHOUSE'] },
    );

    const [{ id }] = getReports(database);
    const [siegeResult] = getBattle(database, id).siegeResults!;
    const [{ level }] = getBuildings(database, npc.id);

    expect(siegeResult).toMatchObject({ outcome: 'damaged', levelBefore: 20 });
    expect(level).toBe(siegeResult.levelAfter);
    expect(level).toBeGreaterThan(0);
    expect(level).toBeLessThan(20);
  });

  test('keeps destroyed resource fields in place and lowers the population', async () => {
    using database = await prepareTestDatabase();
    const { player } = setupVillages(database);
    const target = database.selectObject({
      sql: `
        SELECT v.id, v.tile_id AS tileId, bf.field_id AS fieldId, bi.building AS buildingId
        FROM villages v
          JOIN building_fields bf ON bf.village_id = v.id AND bf.level > 0
          JOIN building_ids bi ON bi.id = bf.building_id AND bi.building = 'WOODCUTTER'
        WHERE v.player_id <> 1 ORDER BY v.id, bf.field_id LIMIT 1;
      `,
      schema: z.strictObject({
        id: z.number(),
        tileId: z.number(),
        fieldId: z.number(),
        buildingId: z.literal('WOODCUTTER'),
      }),
    })!;

    database.exec({
      sql: 'DELETE FROM troops WHERE tile_id = $tile_id;',
      bind: { $tile_id: target.tileId },
    });

    const populationBefore = getPopulation(database, target.tileId);

    attack(database, player, target.tileId, catapults, {
      catapultTargets: ['WOODCUTTER'],
    });

    const [siegeResult] = getBattle(database, getReports(database)[0].id)
      .siegeResults!;

    expect(siegeResult).toMatchObject({
      buildingId: 'WOODCUTTER',
      outcome: 'destroyed',
    });
    expect(getBuildings(database, target.id)).toContainEqual({
      fieldId: siegeResult.fieldId,
      buildingId: 'WOODCUTTER',
      level: 0,
    });
    expect(getPopulation(database, target.tileId)).toBeLessThan(
      populationBefore,
    );
  });

  test('hits a random building if the selected one is not in the village', async () => {
    using database = await prepareTestDatabase();
    const { player, npc } = setupVillages(database);

    setTestBuildingLevel(database, npc.id, 'WAREHOUSE', 20, 21);
    setTestBuildingLevel(database, npc.id, 'CRANNY', 5, 22);

    attack(
      database,
      player,
      npc.tileId,
      { ROMAN_CATAPULT: 20, LEGIONNAIRE: 1000 },
      { catapultTargets: ['ACADEMY'] },
    );

    const [{ id }] = getReports(database);

    expect(getBuildings(database, npc.id)).toStrictEqual([
      { fieldId: 21, buildingId: 'WAREHOUSE', level: expect.any(Number) },
      { fieldId: 22, buildingId: 'CRANNY', level: 5 },
    ]);
    expect(getBattle(database, id).siegeResults).toMatchObject([
      {
        requestedBuildingId: 'ACADEMY',
        buildingId: 'WAREHOUSE',
        targeting: 'fallback',
        outcome: 'damaged',
      },
    ]);
  });

  test('aims at a random building by default', async () => {
    using database = await prepareTestDatabase();
    const { player, npc } = setupVillages(database);

    setTestBuildingLevel(database, npc.id, 'WAREHOUSE', 5, 21);
    setTestBuildingLevel(database, npc.id, 'CRANNY', 5, 22);

    attack(database, player, npc.tileId, catapults);

    const [{ id }] = getReports(database);

    expect(getBattle(database, id).siegeResults).toMatchObject([
      {
        requestedBuildingId: null,
        buildingId: 'WAREHOUSE',
        targeting: 'random',
      },
    ]);
  });

  test('rams tear down the wall', async () => {
    using database = await prepareTestDatabase();
    const { player, npc } = setupVillages(database);

    setTestBuildingLevel(database, npc.id, 'GAUL_WALL', 5, 40);
    setTestBuildingLevel(database, npc.id, 'WAREHOUSE', 5, 22);

    attack(database, player, npc.tileId, {
      ROMAN_RAM: 1000,
      LEGIONNAIRE: 1000,
    });

    const [{ id }] = getReports(database);

    expect(getBuildings(database, npc.id)).toStrictEqual([
      { fieldId: 22, buildingId: 'WAREHOUSE', level: 5 },
      { fieldId: 40, buildingId: 'GAUL_WALL', level: 0 },
    ]);
    expect(getBattle(database, id).siegeResults).toMatchObject([
      { buildingId: 'GAUL_WALL', levelBefore: 5, levelAfter: 0 },
    ]);
  });

  test('raids leave all buildings standing', async () => {
    using database = await prepareTestDatabase();
    const { player, npc } = setupVillages(database);

    setTestBuildingLevel(database, npc.id, 'WAREHOUSE', 5, 21);
    setTestBuildingLevel(database, npc.id, 'GAUL_WALL', 5, 40);

    const buildings = getBuildings(database, npc.id);

    raid(database, player, npc.tileId, { ...catapults, ROMAN_RAM: 100 });

    const [{ id }] = getReports(database);

    expect(getBuildings(database, npc.id)).toStrictEqual(buildings);
    expect(getBattle(database, id).siegeResults).toStrictEqual([]);
  });

  describe('constructions', () => {
    test('continue from the level that is left', async () => {
      using database = await prepareTestDatabase();
      const { player, npc } = setupVillages(database);

      setTestBuildingLevel(database, npc.id, 'WAREHOUSE', 20, 21);
      insertEventFixture(
        database,
        createBuildingLevelChangeEventMock({
          villageId: npc.id,
          buildingId: 'WAREHOUSE',
          buildingFieldId: 21,
          previousLevel: 20,
          level: 21,
          startsAt: 5000,
          duration: 1_000_000,
        }),
      );
      scheduleUpgrade(database, npc.id, 'WAREHOUSE', 21, 22);

      attack(
        database,
        player,
        npc.tileId,
        { ROMAN_CATAPULT: 20, LEGIONNAIRE: 100 },
        { catapultTargets: ['WAREHOUSE'] },
      );

      const [{ level }] = getBuildings(database, npc.id);

      expect(level).toBeLessThan(20);
      expect(getConstructions(database, npc.id)).toStrictEqual([
        {
          type: 'buildingLevelChange',
          fieldId: 21,
          previousLevel: level,
          level: level + 1,
        },
      ]);
      expect(getScheduledUpgrades(database, npc.id)).toStrictEqual([
        { fieldId: 21, level: level + 2 },
      ]);
    });

    test('are lost with the building', async () => {
      using database = await prepareTestDatabase();
      const { player, npc } = setupVillages(database);

      setTestBuildingLevel(database, npc.id, 'WAREHOUSE', 5, 21);
      setTestBuildingLevel(database, npc.id, 'ACADEMY', 5, 22);
      insertEventFixture(
        database,
        createBuildingLevelChangeEventMock({
          villageId: npc.id,
          buildingId: 'WAREHOUSE',
          buildingFieldId: 21,
          previousLevel: 5,
          level: 6,
          startsAt: 5000,
          duration: 1_000_000,
        }),
      );
      scheduleUpgrade(database, npc.id, 'WAREHOUSE', 21, 7);

      attack(database, player, npc.tileId, catapults, {
        catapultTargets: ['WAREHOUSE'],
      });

      expect(getConstructions(database, npc.id)).toStrictEqual([]);
      expect(getScheduledUpgrades(database, npc.id)).toStrictEqual([]);
    });

    test('downgrades that catapults already finished are dropped', async () => {
      using database = await prepareTestDatabase();
      const { player, npc } = setupVillages(database);

      setTestBuildingLevel(database, npc.id, 'WAREHOUSE', 20, 21);

      for (const level of [19, 1]) {
        insertEventFixture(
          database,
          createBuildingLevelChangeEventMock({
            villageId: npc.id,
            buildingId: 'WAREHOUSE',
            buildingFieldId: 21,
            previousLevel: 20,
            level,
            startsAt: 5000,
            duration: 1_000_000,
          }),
        );
      }

      attack(
        database,
        player,
        npc.tileId,
        { ROMAN_CATAPULT: 20, LEGIONNAIRE: 100 },
        { catapultTargets: ['WAREHOUSE'] },
      );

      const [{ level }] = getBuildings(database, npc.id);

      expect(getConstructions(database, npc.id)).toStrictEqual([
        {
          type: 'buildingLevelChange',
          fieldId: 21,
          previousLevel: level,
          level: 1,
        },
      ]);
    });
  });
});

describe('catapult targets', () => {
  const targetsBuildingError = 'Catapults cannot target the selected building';

  test.for<{
    description: string;
    rallyPointLevel: number;
    catapultCount: number;
    catapultTargets: CatapultTarget[];
    errors: string[];
  }>([
    {
      description: 'random buildings with any rally point',
      rallyPointLevel: 1,
      catapultCount: 1,
      catapultTargets: ['random'],
      errors: [],
    },
    {
      description: 'no resource fields below level 5',
      rallyPointLevel: 4,
      catapultCount: 1,
      catapultTargets: ['WOODCUTTER'],
      errors: [targetsBuildingError],
    },
    {
      description: 'resource fields from level 5',
      rallyPointLevel: 5,
      catapultCount: 1,
      catapultTargets: ['WOODCUTTER'],
      errors: [],
    },
    {
      description: 'every building from level 10',
      rallyPointLevel: 10,
      catapultCount: 1,
      catapultTargets: ['MARKETPLACE'],
      errors: [],
    },
    {
      description: 'never a cranny',
      rallyPointLevel: 20,
      catapultCount: 1,
      catapultTargets: ['CRANNY'],
      errors: [targetsBuildingError],
    },
    {
      description: 'two buildings with 20 catapults and a level 20 rally point',
      rallyPointLevel: 20,
      catapultCount: 20,
      catapultTargets: ['MARKETPLACE', 'random'],
      errors: [],
    },
    {
      description: 'one building with fewer catapults',
      rallyPointLevel: 20,
      catapultCount: 19,
      catapultTargets: ['MARKETPLACE', 'random'],
      errors: ['Catapults cannot target that many buildings'],
    },
    {
      description: 'nothing without catapults',
      rallyPointLevel: 20,
      catapultCount: 0,
      catapultTargets: ['MARKETPLACE'],
      errors: ['Only attacks with catapults can target buildings'],
    },
  ])('allow $description', async (scenario) => {
    using database = await prepareTestDatabase();
    const { player, npc } = setupVillages(database);
    const { catapultCount, catapultTargets, rallyPointLevel } = scenario;

    setTestBuildingLevel(
      database,
      player.id,
      'RALLY_POINT',
      rallyPointLevel,
      39,
    );

    const errors = createOffensiveMovementRules(
      database,
      createTroopMovementAttackEventMock({
        villageId: player.id,
        originTileId: player.tileId,
        targetTileId: npc.tileId,
        troops: {
          LEGIONNAIRE: 1,
          ...(catapultCount > 0 && { ROMAN_CATAPULT: catapultCount }),
        },
        catapultTargets,
      }),
    ).validate();

    expect(errors).toStrictEqual(scenario.errors);
  });

  test('are only available when attacking a village', async () => {
    using database = await prepareTestDatabase();
    const { player } = setupVillages(database);
    const npc = createTestVillage(database, 'Other village', {
      playerId: NPC_ID,
    });

    const movement = {
      villageId: player.id,
      originTileId: player.tileId,
      troops: catapults,
      catapultTargets: ['random' as const],
    };

    expect(
      createOffensiveMovementRules(
        database,
        createTroopMovementRaidEventMock({
          ...movement,
          targetTileId: npc.tileId,
        }),
      ).validate(),
    ).toStrictEqual(['Only attacks with catapults can target buildings']);
    expect(
      createOffensiveMovementRules(
        database,
        createTroopMovementAttackEventMock({
          ...movement,
          targetTileId: getUnoccupiedOasisTileId(database),
        }),
      ).validate(),
    ).toStrictEqual(['Catapults can only target buildings in a village']);
  });
});
