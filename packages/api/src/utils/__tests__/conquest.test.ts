import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { z } from 'zod';
import {
  createTestVillage,
  prepareTestDatabase,
  setTestBuildingLevel,
  setTestIdleTroops,
  setTestPlayerTribe,
  setTestVillageResources,
} from '@pillage-first/api/testing';
import { PLAYER_ID } from '@pillage-first/game-assets/player';
import {
  createTroopMovementAttackEventMock,
  createTroopMovementReinforcementsEventMock,
} from '@pillage-first/mocks/event';
import type { DbFacade } from '@pillage-first/utils/facades/database';
import {
  calculatePlayerCulturePointsAt,
  updatePlayerCulturePointsAt,
} from '../culture-points';
import { getLoyalty, lowerLoyalty } from '../loyalty';
import { occupyOasisForVillage } from '../oasis';
import {
  changeTrapperCageAmount,
  getTrapperCageStats,
  trapTroops,
} from '../trapper';
import { addTroops } from '../troops';
import {
  attack,
  count,
  getBattle,
  getListings,
  getReports,
  getResources,
  getReturnMovement,
  getTroops,
  getTroopUpkeep,
  getUnoccupiedOasisTileId,
  NPC_ID,
  occupyOasis,
  RESOLVES_AT,
  raid,
  setBrew,
  setHero,
  setTroopUpkeep,
  setupPlayerVillages,
  setupVillages,
} from './battle-helpers';
import { insertEventFixture } from './event-resolver-helpers';

const administrators = { ROMAN_CHIEF: 1, LEGIONNAIRE: 1000 };

const setCulturePoints = (database: DbFacade, culturePoints: number) => {
  database.exec({
    sql: 'UPDATE culture_points SET culture_points = $culture_points, culture_points_updated_at = $now;',
    bind: { $culture_points: culturePoints, $now: RESOLVES_AT },
  });
};

const setCelebration = (
  database: DbFacade,
  villageId: number,
  celebrationType: 'small' | 'large',
  endsAt: number,
) => {
  database.exec({
    sql: 'UPDATE villages SET celebration_type = $type, celebration_ends_at = $ends_at WHERE id = $village_id;',
    bind: {
      $type: celebrationType,
      $ends_at: endsAt,
      $village_id: villageId,
    },
  });
};

const setupConquest = (database: DbFacade) => {
  const villages = setupVillages(database);

  setCulturePoints(database, 1_000_000);

  return villages;
};

const getLoyaltyAfterBattle = (database: DbFacade, tileId: number) => {
  return getLoyalty(database, tileId, RESOLVES_AT).loyalty;
};

const getVillageOnTile = (database: DbFacade, tileId: number) => {
  return database.selectObject({
    sql: 'SELECT id, name, slug, player_id AS playerId FROM villages WHERE tile_id = $tile_id;',
    bind: { $tile_id: tileId },
    schema: z.strictObject({
      id: z.number(),
      name: z.string(),
      slug: z.string().nullable(),
      playerId: z.number(),
    }),
  })!;
};

const getBuildings = (database: DbFacade, tileId: number) => {
  return database
    .selectObjects({
      sql: `
        SELECT bf.field_id AS fieldId, bi.building, bf.level
        FROM building_fields bf
          JOIN building_ids bi ON bi.id = bf.building_id
          JOIN villages v ON v.id = bf.village_id
        WHERE v.tile_id = $tile_id ORDER BY bf.field_id;
      `,
      bind: { $tile_id: tileId },
      schema: z.strictObject({
        fieldId: z.number(),
        building: z.string(),
        level: z.number(),
      }),
    })
    .map(({ fieldId, building, level }) => [fieldId, building, level]);
};

const getOutcome = (database: DbFacade) => {
  return getBattle(database, getReports(database).at(-1)!.id).outcome;
};

beforeEach(() => {
  // Administrators lower loyalty by as little as they can.
  vi.spyOn(Math, 'random').mockReturnValue(0);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('loyalty of an attacked village', () => {
  test('drops for every administrator that survives', async () => {
    using database = await prepareTestDatabase();
    const { player, npc } = setupConquest(database);

    attack(database, player, npc.tileId, administrators);

    expect(getLoyaltyAfterBattle(database, npc.tileId)).toBe(80);
    expect(getOutcome(database)).toMatchObject({
      loyaltyBefore: 100,
      loyaltyAfter: 80,
      conquest: {
        target: 'village',
        succeeded: false,
        failureReason: 'loyalty-not-zero',
      },
    });

    attack(database, player, npc.tileId, {
      ROMAN_CHIEF: 2,
      LEGIONNAIRE: 1000,
    });

    expect(getLoyaltyAfterBattle(database, npc.tileId)).toBe(40);
    expect(getReturnMovement(database)?.troops).toStrictEqual(administrators);
  });

  test('depends on large celebrations of both players', async () => {
    using database = await prepareTestDatabase();
    const { player, npc } = setupConquest(database);

    setCelebration(database, npc.id, 'large', RESOLVES_AT + 1);
    attack(database, player, npc.tileId, administrators);
    expect(getLoyaltyAfterBattle(database, npc.tileId)).toBe(85);

    setCelebration(database, npc.id, 'large', RESOLVES_AT);
    attack(database, player, npc.tileId, administrators);
    expect(getLoyaltyAfterBattle(database, npc.tileId)).toBe(65);

    vi.spyOn(Math, 'random').mockReturnValue(0.999);

    setCelebration(database, player.id, 'small', RESOLVES_AT + 1);
    attack(database, player, npc.tileId, administrators);
    expect(getLoyaltyAfterBattle(database, npc.tileId)).toBe(35);

    setCelebration(database, player.id, 'large', RESOLVES_AT + 1);
    attack(database, player, npc.tileId, administrators);
    expect(getLoyaltyAfterBattle(database, npc.tileId)).toBe(0);
  });

  test.each([
    ['war', 90],
    ['siege', 90],
    ['conquest', 80],
  ] as const)(
    'depends on how the brew of %s affects administrators',
    async (brew, expectedLoyalty) => {
      using database = await prepareTestDatabase();
      const { player, npc } = setupConquest(database);

      setTestBuildingLevel(database, player.id, 'BREWERY', 1);
      setBrew(database, brew);
      attack(database, player, npc.tileId, administrators);

      expect(getLoyaltyAfterBattle(database, npc.tileId)).toBe(expectedLoyalty);
    },
  );

  test('drops less until the end of a celebration, even if the Brewery is gone', async () => {
    using database = await prepareTestDatabase();
    const { player, npc } = setupConquest(database);

    setBrew(database, 'war');
    attack(database, player, npc.tileId, administrators);
    expect(getLoyaltyAfterBattle(database, npc.tileId)).toBe(90);

    setBrew(database, 'war', RESOLVES_AT);
    attack(database, player, npc.tileId, administrators);
    expect(getLoyaltyAfterBattle(database, npc.tileId)).toBe(70);
  });

  test('is not at stake in raids or without administrators', async () => {
    using database = await prepareTestDatabase();
    const { player, npc } = setupConquest(database);

    raid(database, player, npc.tileId, administrators);
    expect(getOutcome(database).conquest).toBeNull();

    attack(database, player, npc.tileId, { LEGIONNAIRE: 1000 });
    expect(getOutcome(database).conquest).toBeNull();

    expect(getLoyaltyAfterBattle(database, npc.tileId)).toBe(100);
  });

  test.each([
    [
      'no-surviving-administrator',
      (database: DbFacade, { npc }: ReturnType<typeof setupConquest>) => {
        setTestIdleTroops(database, 'PHALANX', 700, npc.tileId);
      },
    ],
    [
      'administration-building-present',
      (database: DbFacade, { npc }: ReturnType<typeof setupConquest>) => {
        setTestBuildingLevel(database, npc.id, 'RESIDENCE', 1);
      },
    ],
    [
      'administration-building-present',
      (database: DbFacade, { npc }: ReturnType<typeof setupConquest>) => {
        setTestPlayerTribe(database, 'huns', NPC_ID);
        setTestBuildingLevel(database, npc.id, 'COMMAND_CENTER', 1);
      },
    ],
    [
      'target-is-last-village',
      (database: DbFacade, { npc }: ReturnType<typeof setupConquest>) => {
        database.exec({
          sql: 'UPDATE villages SET player_id = 3 WHERE player_id = $player_id AND id <> $village_id;',
          bind: { $player_id: NPC_ID, $village_id: npc.id },
        });
      },
    ],
    [
      'insufficient-culture-points',
      (database: DbFacade) => {
        setCulturePoints(database, 0);
      },
    ],
  ])('is safe because of %s', async (failureReason, prepare) => {
    using database = await prepareTestDatabase();
    const villages = setupConquest(database);

    prepare(database, villages);
    attack(database, villages.player, villages.npc.tileId, administrators);

    expect(getLoyaltyAfterBattle(database, villages.npc.tileId)).toBe(100);
    expect(getOutcome(database)).toMatchObject({
      loyaltyBefore: null,
      loyaltyAfter: null,
      conquest: { target: 'village', succeeded: false, failureReason },
    });
  });

  test('drops once catapults tear the residence down', async () => {
    using database = await prepareTestDatabase();
    const { player, npc } = setupConquest(database);

    setTestBuildingLevel(database, npc.id, 'RESIDENCE', 1, 21);
    setTestBuildingLevel(database, npc.id, 'WAREHOUSE', 1, 22);

    attack(
      database,
      player,
      npc.tileId,
      { ...administrators, ROMAN_CATAPULT: 1000 },
      { catapultTargets: ['RESIDENCE'] },
    );

    expect(getOutcome(database).loyaltyAfter).toBe(80);
  });

  test('does not matter once the village is destroyed', async () => {
    using database = await prepareTestDatabase();
    const { player, npc } = setupConquest(database);

    setTestBuildingLevel(database, npc.id, 'WAREHOUSE', 1);

    attack(database, player, npc.tileId, {
      ...administrators,
      ROMAN_CATAPULT: 1000,
    });

    expect(getOutcome(database)).toMatchObject({
      conquest: null,
      villageDestroyed: true,
    });
  });
});

describe('conquering a village', () => {
  const setupFall = (database: DbFacade) => {
    const villages = setupConquest(database);

    lowerLoyalty(database, villages.npc.tileId, 90, RESOLVES_AT);

    return villages;
  };

  test('hands it over to the player with an army to protect it', async () => {
    using database = await prepareTestDatabase();
    const { player, npc } = setupFall(database);

    setTestIdleTroops(database, 'LEGIONNAIRE', 10, npc.tileId);
    setTroopUpkeep(database, npc.tileId, 10);
    setTroopUpkeep(database, player.tileId, 1010);

    const { affectedVillageIds, affectedTileIds } = attack(
      database,
      player,
      npc.tileId,
      { ROMAN_CHIEF: 2, LEGIONNAIRE: 1000 },
    );

    const village = getVillageOnTile(database, npc.tileId);
    const army = getTroops(database, npc.tileId, player.tileId);

    expect(village).toStrictEqual({
      id: expect.any(Number),
      name: 'Npc village',
      slug: 'v-2',
      playerId: PLAYER_ID,
    });
    expect(affectedVillageIds).toContain(village.id);
    expect(affectedTileIds).toContain(npc.tileId);

    // One of the administrators stays for good.
    expect(army).toStrictEqual({
      ROMAN_CHIEF: 1,
      LEGIONNAIRE: expect.any(Number),
    });
    expect(getTroops(database, npc.tileId)).toStrictEqual({});
    expect(getReturnMovement(database)).toBeUndefined();
    expect(getTroopUpkeep(database, player.tileId)).toBe(0);
    expect(getTroopUpkeep(database, npc.tileId)).toBe(army.LEGIONNAIRE + 5);
    expect(getLoyaltyAfterBattle(database, npc.tileId)).toBe(0);
  });

  test('is reported as a victory over its previous owner', async () => {
    using database = await prepareTestDatabase();
    const { player, npc } = setupFall(database);

    attack(database, player, npc.tileId, administrators);

    const [report, ...otherReports] = getReports(database);

    expect(otherReports).toStrictEqual([]);
    expect(report).toMatchObject({
      villageId: player.id,
      outcome: 'attackerNoLoss',
    });
    expect(getBattle(database, report.id)).toMatchObject({
      attacker: {
        troops: {
          units: [
            { unitId: 'LEGIONNAIRE', amountBefore: 1000, amountAfter: 1000 },
            {
              unitId: 'ROMAN_CHIEF',
              amountBefore: 1,
              amountAfter: 0,
              amountConsumed: 1,
            },
          ],
        },
      },
      defender: { player: { id: NPC_ID }, village: { name: 'Npc village' } },
      outcome: {
        loot: [0, 0, 0, 0],
        loyaltyBefore: 10,
        loyaltyAfter: 0,
        conquest: { target: 'village', succeeded: true, failureReason: null },
      },
    });
    expect(getListings(database)).toMatchObject([
      { summary: { targetName: 'Npc village' } },
    ]);
  });

  test('keeps resources, items and oases of the village', async () => {
    using database = await prepareTestDatabase();
    const { player, npc } = setupFall(database);
    const oasisTileId = getUnoccupiedOasisTileId(database);
    const resources = { wood: 400, clay: 300, iron: 200, wheat: 100 };

    occupyOasisForVillage(database, npc.id, oasisTileId, 1000);
    setTestVillageResources(database, npc.tileId, resources, RESOLVES_AT);
    database.exec({ sql: 'DELETE FROM world_items;' });
    database.exec({
      sql: 'INSERT INTO world_items (item_id, amount, tile_id) VALUES (1021, 3, $tile_id);',
      bind: { $tile_id: npc.tileId },
    });

    attack(database, player, npc.tileId, administrators);

    const { id } = getVillageOnTile(database, npc.tileId);

    expect(getResources(database, npc.tileId)).toStrictEqual(resources);
    expect(getOutcome(database).stolenItems).toStrictEqual([
      { itemId: 1021, amount: 3 },
    ]);
    expect(
      count(
        database,
        'SELECT COUNT(DISTINCT tile_id) FROM oasis WHERE village_id = $id;',
        id,
      ),
    ).toBe(1);
    expect(
      count(
        database,
        `SELECT COUNT(DISTINCT source_specifier) FROM effects
          WHERE tile_id = $id AND source_id = (SELECT id FROM effect_source_ids WHERE source = 'oasis');`,
        npc.tileId,
      ),
    ).toBe(1);
    expect(
      count(
        database,
        "SELECT COUNT(*) FROM events WHERE type = 'oasisRepopulation' AND meta ->> '$.oasisTileId' = $id;",
        oasisTileId,
      ),
    ).toBe(0);
  });

  test('keeps buildings that suit the tribe of the player', async () => {
    using database = await prepareTestDatabase();
    const { player, npc } = setupFall(database);

    setTestPlayerTribe(database, 'teutons', NPC_ID);
    setTestBuildingLevel(database, npc.id, 'WHEAT_FIELD', 6, 1);
    setTestBuildingLevel(database, npc.id, 'BREWERY', 10, 20);
    setTestBuildingLevel(database, npc.id, 'BARRACKS', 12, 21);
    setTestBuildingLevel(database, npc.id, 'TEUTONIC_WALL', 15, 40);

    attack(database, player, npc.tileId, administrators);

    expect(getBuildings(database, npc.tileId)).toStrictEqual([
      [1, 'WHEAT_FIELD', 6],
      [21, 'BARRACKS', 12],
      [40, 'GAUL_WALL', 0],
    ]);
    expect(
      database.selectValues({
        sql: `SELECT DISTINCT source_specifier FROM effects
          WHERE tile_id = $tile_id AND source_id = (SELECT id FROM effect_source_ids WHERE source = 'building')
          ORDER BY source_specifier;`,
        bind: { $tile_id: npc.tileId },
        schema: z.number(),
      }),
    ).toStrictEqual([0, 1, 21]);
  });

  test('takes buildings away from Spartans that they have a better version of', async () => {
    using database = await prepareTestDatabase();
    const { player, npc } = setupFall(database);

    setTestBuildingLevel(database, npc.id, 'BARRACKS', 12, 21);
    setTestBuildingLevel(database, npc.id, 'HOSPITAL', 10, 22);
    setTestPlayerTribe(database, 'spartans');

    attack(database, player, npc.tileId, administrators);

    expect(getBuildings(database, npc.tileId)).toStrictEqual([
      [21, 'BARRACKS', 12],
      [40, 'SPARTAN_WALL', 0],
    ]);
  });

  test('keeps cages of prisoners that are let go', async () => {
    using database = await prepareTestDatabase();
    const { player, npc } = setupFall(database);
    const bystander = createTestVillage(database, 'Bystander village', {
      playerId: 3,
    });

    setTestBuildingLevel(database, npc.id, 'TRAPPER', 10, 20);
    changeTrapperCageAmount(database, npc.id, 50);
    trapTroops(database, npc.id, bystander.tileId, { PHALANX: 20 });

    // Free cages catch attackers and are destroyed after their victory.
    attack(database, player, npc.tileId, {
      ROMAN_CHIEF: 1000,
      LEGIONNAIRE: 1000,
    });

    const { id, playerId } = getVillageOnTile(database, npc.tileId);

    expect(playerId).toBe(PLAYER_ID);
    expect(getTrapperCageStats(database, id)).toStrictEqual({
      total: 20,
      free: 20,
      occupied: 0,
    });
    expect(getReturnMovement(database)).toMatchObject({
      villageId: bystander.id,
      troops: { PHALANX: 20 },
    });
  });

  test('keeps the wall if both players belong to the same tribe', async () => {
    using database = await prepareTestDatabase();
    const { player, npc } = setupFall(database);

    setTestBuildingLevel(database, npc.id, 'TRAPPER', 5, 20);
    setTestBuildingLevel(database, npc.id, 'GAUL_WALL', 3, 40);

    attack(database, player, npc.tileId, {
      ROMAN_CHIEF: 1,
      LEGIONNAIRE: 10_000,
    });

    expect(getBuildings(database, npc.tileId)).toStrictEqual([
      [20, 'TRAPPER', 5],
      [40, 'GAUL_WALL', 3],
    ]);
  });

  test('only offers quests that are left to fulfil', async () => {
    using database = await prepareTestDatabase();
    const { player, npc } = setupFall(database);

    setTestBuildingLevel(database, npc.id, 'BARRACKS', 12, 21);

    attack(database, player, npc.tileId, administrators);

    const { id } = getVillageOnTile(database, npc.tileId);

    expect(
      database.selectValues({
        sql: `SELECT quest_id FROM quests
          WHERE village_id = $village_id AND quest_id GLOB 'oneOf-BARRACKS-*' ORDER BY quest_id;`,
        bind: { $village_id: id },
        schema: z.string(),
      }),
    ).toStrictEqual(['oneOf-BARRACKS-15', 'oneOf-BARRACKS-20']);
    expect(
      count(
        database,
        'SELECT COUNT(*) FROM quests WHERE village_id = $id AND completed_at IS NOT NULL;',
        id,
      ),
    ).toBe(0);
  });

  test('counts culture points of the village from the day it is conquered', async () => {
    using database = await prepareTestDatabase();
    const { player, npc } = setupFall(database);
    const day = 24 * 60 * 60 * 1000;

    setTestBuildingLevel(database, npc.id, 'ACADEMY', 20, 21);
    updatePlayerCulturePointsAt(database, RESOLVES_AT);

    const before = calculatePlayerCulturePointsAt(database, RESOLVES_AT + day)!;

    attack(database, player, npc.tileId, administrators);

    expect(calculatePlayerCulturePointsAt(database, RESOLVES_AT)).toBeCloseTo(
      1_000_000,
    );
    expect(
      calculatePlayerCulturePointsAt(database, RESOLVES_AT + day)!,
    ).toBeGreaterThan(before);
  });

  test('turns away armies that were sent before', async () => {
    using database = await prepareTestDatabase();
    const { player, npc } = setupFall(database);
    const troops = { LEGIONNAIRE: 5 };

    attack(database, player, npc.tileId, administrators);
    attack(database, player, npc.tileId, troops);

    expect(getReports(database)).toHaveLength(1);
    expect(getReturnMovement(database)?.troops).toStrictEqual(troops);
  });

  test('takes everything the player had in it, except for memories', async () => {
    using database = await prepareTestDatabase();
    const { home, npc, outpost } = setupPlayerVillages(database);

    setTestPlayerTribe(database, 'romans', NPC_ID);
    lowerLoyalty(database, outpost.tileId, 90, RESOLVES_AT);
    addTroops(database, outpost.tileId, home.tileId, { PHALANX: 1 });
    insertEventFixture(
      database,
      createTroopMovementAttackEventMock({
        villageId: outpost.id,
        originTileId: outpost.tileId,
        targetTileId: npc.tileId,
      }),
    );
    insertEventFixture(
      database,
      createTroopMovementReinforcementsEventMock({
        villageId: home.id,
        originTileId: home.tileId,
        targetTileId: outpost.tileId,
      }),
    );

    attack(database, npc, outpost.tileId, administrators);

    const village = getVillageOnTile(database, outpost.tileId);

    expect(village).toMatchObject({
      name: 'Outpost',
      slug: null,
      playerId: NPC_ID,
    });
    expect(
      count(
        database,
        'SELECT COUNT(*) FROM quests WHERE village_id = $id;',
        village.id,
      ),
    ).toBe(0);
    expect(
      database.selectValues({
        sql: "SELECT type FROM events WHERE village_id IN ($home, $outpost) AND type <> 'npcRecovery';",
        bind: { $home: home.id, $outpost: outpost.id },
        schema: z.string(),
      }),
    ).toStrictEqual(['troopMovementReinforcements']);

    const [report] = getReports(database);

    expect(report).toMatchObject({
      villageId: home.id,
      outcome: 'defenderFullLoss',
    });
    expect(getBattle(database, report.id)).toMatchObject({
      defender: { player: { id: PLAYER_ID }, village: { name: 'Outpost' } },
      outcome: { conquest: { succeeded: true } },
    });
  });
});

describe('occupying an oasis', () => {
  const setupOccupation = (database: DbFacade) => {
    const villages = setupVillages(database);
    const oasisTileId = getUnoccupiedOasisTileId(database);

    setTestBuildingLevel(database, villages.player.id, 'HEROS_MANSION', 10);
    setHero(database, { health: 100, experience: 0, attackPower: 1000 });
    database.exec({ sql: 'DELETE FROM oasis_clear_counts;' });

    return { ...villages, oasisTileId };
  };

  const getOwnerId = (database: DbFacade, oasisTileId: number) => {
    return database.selectValue({
      sql: 'SELECT village_id FROM oasis WHERE tile_id = $tile_id;',
      bind: { $tile_id: oasisTileId },
      schema: z.number().nullable(),
    });
  };

  const getReportedTargetNames = (database: DbFacade) => {
    return getListings(database).map((report) => {
      return (
        report.type === 'battle' && [
          report.summary.targetName,
          getBattle(database, report.id).defender.village.name,
        ]
      );
    });
  };

  test('takes a victory of the hero over its animals', async () => {
    using database = await prepareTestDatabase();
    const { player, oasisTileId } = setupOccupation(database);

    addTroops(database, oasisTileId, oasisTileId, { RAT: 1 });
    occupyOasis(database, player, oasisTileId, { HERO: 1, LEGIONNAIRE: 1000 });

    expect(getOwnerId(database, oasisTileId)).toBe(player.id);
    expect(getTroops(database, oasisTileId)).toStrictEqual({});
    expect(getReturnMovement(database)).toMatchObject({
      originalMovementType: 'troopMovementOasisOccupation',
      troops: { HERO: 1, LEGIONNAIRE: expect.any(Number) },
    });
    expect(getOutcome(database)).toMatchObject({
      loyaltyBefore: 100,
      loyaltyAfter: 0,
      conquest: { target: 'oasis', succeeded: true, failureReason: null },
    });
    expect(getLoyaltyAfterBattle(database, oasisTileId)).toBe(100);
    expect(
      count(
        database,
        "SELECT COUNT(*) FROM events WHERE type = 'oasisRepopulation' AND meta ->> '$.oasisTileId' = $id;",
        oasisTileId,
      ),
    ).toBe(0);

    // The report still tells what the oasis was like before the battle.
    expect(getReportedTargetNames(database)).toStrictEqual([
      ['Unoccupied oasis', 'Unoccupied oasis'],
    ]);
  });

  test.each([
    [
      'no-surviving-hero',
      (database: DbFacade, oasisTileId: number) => {
        setHero(database, { health: 1, experience: 0, attackPower: 0 });
        addTroops(database, oasisTileId, oasisTileId, { ELEPHANT: 30 });
      },
    ],
    [
      'no-free-oasis-slot',
      (database: DbFacade) => {
        database.exec({
          sql: "DELETE FROM building_fields WHERE building_id = (SELECT id FROM building_ids WHERE building = 'HEROS_MANSION');",
        });
      },
    ],
  ])('fails because of %s', async (failureReason, prepare) => {
    using database = await prepareTestDatabase();
    const { player, oasisTileId } = setupOccupation(database);

    prepare(database, oasisTileId);
    occupyOasis(database, player, oasisTileId, { HERO: 1, LEGIONNAIRE: 1000 });

    expect(getOwnerId(database, oasisTileId)).toBeNull();
    expect(getOutcome(database)).toMatchObject({
      loyaltyBefore: null,
      conquest: { target: 'oasis', succeeded: false, failureReason },
    });
  });

  test('is not what other attacks are for', async () => {
    using database = await prepareTestDatabase();
    const { player, oasisTileId } = setupOccupation(database);

    attack(database, player, oasisTileId, { HERO: 1, LEGIONNAIRE: 1000 });

    expect(getOwnerId(database, oasisTileId)).toBeNull();
    expect(getOutcome(database).conquest).toBeNull();
  });

  test('takes several victories if another village occupies it', async () => {
    using database = await prepareTestDatabase();
    const { player, npc, oasisTileId } = setupOccupation(database);
    const troops = { HERO: 1, LEGIONNAIRE: 1000 };

    occupyOasisForVillage(database, npc.id, oasisTileId, 1000);

    occupyOasis(database, player, oasisTileId, troops);
    expect(getLoyaltyAfterBattle(database, oasisTileId)).toBe(66);
    expect(getOutcome(database).conquest).toMatchObject({
      failureReason: 'loyalty-not-zero',
    });

    occupyOasis(database, player, oasisTileId, troops);
    expect(getOwnerId(database, oasisTileId)).toBe(npc.id);

    occupyOasis(database, player, oasisTileId, troops);
    expect(getOwnerId(database, oasisTileId)).toBe(player.id);
    expect(getReportedTargetNames(database)).toStrictEqual(
      Array.from({ length: 3 }, () => ['Occupied oasis', 'Occupied oasis']),
    );
  });

  test('is easier if its village occupies more of them', async () => {
    using database = await prepareTestDatabase();
    const { player, npc } = setupOccupation(database);
    const oasisTileIds = database.selectValues({
      sql: 'SELECT DISTINCT tile_id FROM oasis WHERE village_id IS NULL AND bonus > 0 LIMIT 3;',
      schema: z.number(),
    });

    for (const oasisTileId of oasisTileIds) {
      occupyOasisForVillage(database, npc.id, oasisTileId, 1000);
    }

    occupyOasis(database, player, oasisTileIds[0], { HERO: 1 });

    expect(getOwnerId(database, oasisTileIds[0])).toBe(player.id);
  });
});
