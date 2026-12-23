import { describe, expect, test } from 'vitest';
import { z } from 'zod';
import {
  createTestVillage,
  prepareTestDatabase,
  setTestBuildingLevel,
  setTestIdleTroops,
  setTestVillageResources,
} from '@pillage-first/api/testing';
import { PLAYER_ID } from '@pillage-first/game-assets/player';
import type { DbFacade } from '@pillage-first/utils/facades/database';
import {
  getReport,
  getReports as getReportListings,
} from '../../http/controllers/report-controllers';
import { occupyOasisForVillage } from '../oasis';
import { addTroops } from '../troops';
import {
  attack,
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

const getScoutingReport = (database: DbFacade, reportId: number) => {
  const report = getReport(database, {
    context: { playerId: PLAYER_ID },
    path: { reportId },
  } as unknown as Parameters<typeof getReport>[1]);

  if (report?.type !== 'scouting') {
    throw new Error('Expected a scouting report');
  }

  return report;
};

const getEnemyCasualties = (database: DbFacade) => {
  return database.selectValue({
    sql: 'SELECT COALESCE(SUM(amount), 0) FROM enemy_casualty_totals WHERE player_id = $player_id;',
    bind: { $player_id: PLAYER_ID },
    schema: z.number(),
  });
};

describe('scouting a village', () => {
  test('returns every scout with resources and items when nobody notices them', async () => {
    using database = await prepareTestDatabase();
    const { player, npc } = setupVillages(database);

    setTestVillageResources(
      database,
      npc.tileId,
      {
        wood: 10,
        clay: 20,
        iron: 30,
        wheat: 40,
      },
      RESOLVES_AT,
    );
    setTestIdleTroops(database, 'PHALANX', 500, npc.tileId);
    database.exec({ sql: 'DELETE FROM world_items;' });
    database.exec({
      sql: 'INSERT INTO world_items (item_id, amount, tile_id) VALUES (1021, 3, $tile_id);',
      bind: { $tile_id: npc.tileId },
    });

    const result = raid(
      database,
      player,
      npc.tileId,
      { ROMAN_SCOUT: 5 },
      { scoutingTarget: 'resources' },
    );

    const returnMovement = getReturnMovement(database)!;
    expect(returnMovement.startsAt).toBe(RESOLVES_AT);
    expect(returnMovement.troops).toStrictEqual({ ROMAN_SCOUT: 5 });
    expect(returnMovement.loot).toBeUndefined();
    expect(getTroops(database, npc.tileId)).toStrictEqual({ PHALANX: 500 });
    expect(getReports(database, 'battle')).toStrictEqual([]);

    const reports = getReports(database, 'scouting');
    expect(reports).toMatchObject([
      { villageId: player.id, outcome: 'scoutAttackerNoLoss' },
    ]);
    expect(getScoutingReport(database, reports[0].id).scouting).toMatchObject({
      perspective: 'attacker',
      successful: true,
      target: 'resources',
      attacker: {
        units: [{ unitId: 'ROMAN_SCOUT', amountBefore: 5, amountAfter: 5 }],
      },
      defender: { units: [{ unitId: 'PHALANX', amount: 500 }] },
      resources: [10, 20, 30, 40],
      itemId: 1021,
      itemAmount: 3,
      defensiveStructures: [],
    });
    expect(result).toStrictEqual({
      affectedVillageIds: [player.id, npc.id],
      affectedTileIds: [player.tileId, npc.tileId],
    });
  });

  test('reveals only defensive buildings and troops', async () => {
    using database = await prepareTestDatabase();
    const { player, npc } = setupVillages(database);

    setTestBuildingLevel(database, npc.id, 'RESIDENCE', 10, 25);
    setTestBuildingLevel(database, npc.id, 'MAIN_BUILDING', 5, 26);
    setTestBuildingLevel(database, npc.id, 'GAUL_WALL', 7, 40);

    attack(
      database,
      player,
      npc.tileId,
      { ROMAN_SCOUT: 5 },
      { scoutingTarget: 'defensiveStructures' },
    );

    const [report] = getReports(database, 'scouting');
    expect(getScoutingReport(database, report.id).scouting).toMatchObject({
      successful: true,
      resources: null,
      itemId: null,
      defensiveStructures: [
        { buildingId: 'GAUL_WALL', level: 7 },
        { buildingId: 'RESIDENCE', level: 10 },
      ],
    });
  });

  test('loses some scouts and their upkeep to defending scouts', async () => {
    using database = await prepareTestDatabase();
    const { player, npc } = setupVillages(database);

    setTestIdleTroops(database, 'GAUL_SCOUT', 50, npc.tileId);
    setTroopUpkeep(database, player.tileId, 200);

    attack(
      database,
      player,
      npc.tileId,
      { ROMAN_SCOUT: 100 },
      { scoutingTarget: 'resources' },
    );

    expect(getReturnMovement(database)!.troops).toStrictEqual({
      ROMAN_SCOUT: 85,
    });
    expect(getTroopUpkeep(database, player.tileId)).toBe(170);
    expect(getTroops(database, npc.tileId)).toStrictEqual({ GAUL_SCOUT: 50 });
    expect(getReports(database, 'scouting')).toMatchObject([
      { outcome: 'scoutAttackerSomeLoss' },
    ]);
  });

  test('learns nothing once every scout is caught', async () => {
    using database = await prepareTestDatabase();
    const { player, npc } = setupVillages(database);

    setTestIdleTroops(database, 'GAUL_SCOUT', 500, npc.tileId);

    attack(
      database,
      player,
      npc.tileId,
      { ROMAN_SCOUT: 5 },
      { scoutingTarget: 'resources' },
    );

    expect(getReturnMovement(database)).toBeUndefined();

    const [report] = getReports(database, 'scouting');
    expect(report.outcome).toBe('scoutAttackerFullLoss');
    expect(getScoutingReport(database, report.id).scouting).toMatchObject({
      successful: false,
      defender: { units: [], reinforcements: [] },
      resources: null,
      itemId: null,
    });
  });
});

describe('being scouted', () => {
  test('goes unnoticed without own scouts', async () => {
    using database = await prepareTestDatabase();
    const { player, npc } = setupVillages(database);

    setTestIdleTroops(database, 'PHALANX', 100, player.tileId);

    attack(
      database,
      npc,
      player.tileId,
      { ROMAN_SCOUT: 5 },
      { scoutingTarget: 'resources' },
    );

    expect(getReports(database, 'scouting')).toStrictEqual([]);
  });

  test('reports and credits the caught scouts', async () => {
    using database = await prepareTestDatabase();
    const { player, npc } = setupVillages(database);

    setTestIdleTroops(database, 'GAUL_SCOUT', 100, player.tileId);

    attack(
      database,
      npc,
      player.tileId,
      { ROMAN_SCOUT: 5 },
      { scoutingTarget: 'resources' },
    );

    const reports = getReports(database, 'scouting');
    expect(reports).toMatchObject([
      { villageId: player.id, outcome: 'scoutDefenderNoLoss' },
    ]);
    expect(getScoutingReport(database, reports[0].id).scouting).toMatchObject({
      perspective: 'defender',
      successful: false,
    });
    expect(getEnemyCasualties(database)).toBe(5);
  });
});

describe('scouting an oasis', () => {
  test('reports animals and resources of the wilderness', async () => {
    using database = await prepareTestDatabase();
    const { player } = setupVillages(database);
    const oasisTileId = getUnoccupiedOasisTileId(database);

    raid(
      database,
      player,
      oasisTileId,
      { ROMAN_SCOUT: 1 },
      { scoutingTarget: 'resources' },
    );

    const [{ id }] = getReports(database, 'scouting');
    const report = getScoutingReport(database, id);

    expect(report.summary).toMatchObject({
      targetPlayerName: 'Nature',
      targetPlayerSlug: null,
      targetName: 'Unoccupied oasis',
    });
    expect(report.scouting.defender.tribe).toBe('nature');
    expect(report.scouting.resources).not.toBeNull();
  });

  test('names the owner of an occupied oasis and its reinforcements', async () => {
    using database = await prepareTestDatabase();
    const { player, npc } = setupVillages(database);
    const oasisTileId = getUnoccupiedOasisTileId(database);

    occupyOasisForVillage(database, npc.id, oasisTileId, 1000);
    addTroops(database, oasisTileId, npc.tileId, { PHALANX: 30 });

    raid(
      database,
      player,
      oasisTileId,
      { ROMAN_SCOUT: 1 },
      { scoutingTarget: 'resources' },
    );

    const [{ id }] = getReports(database, 'scouting');
    const report = getScoutingReport(database, id);

    expect(report.summary.targetName).toBe('Occupied oasis');
    expect(report.summary.targetPlayerSlug).not.toBeNull();
    expect(report.scouting.defender.reinforcements).toMatchObject([
      {
        village: { name: 'Npc village' },
        units: [{ unitId: 'PHALANX', amount: 30 }],
      },
    ]);

    const [listing] = getReportListings(database, {
      context: { playerId: PLAYER_ID },
      query: { scope: 'global' },
    } as unknown as Parameters<typeof getReportListings>[1]);
    expect(listing).toMatchObject({
      type: 'scouting',
      summary: { targetName: 'Occupied oasis' },
    });
  });

  test('shows captured animals that reinforce a village', async () => {
    using database = await prepareTestDatabase();
    const { player } = setupVillages(database);
    const oasisTileId = getUnoccupiedOasisTileId(database);
    const target = createTestVillage(database, 'Zoo', {
      playerId: NPC_ID,
      resourceSite: { updatedAt: RESOLVES_AT },
    });

    addTroops(database, target.tileId, oasisTileId, { WOLF: 12 });

    raid(
      database,
      player,
      target.tileId,
      { ROMAN_SCOUT: 1 },
      { scoutingTarget: 'resources' },
    );

    const [{ id }] = getReports(database, 'scouting');
    const { scouting } = getScoutingReport(database, id);

    // Wolves share the scout tier, but they can't catch anybody.
    expect(scouting.attacker.units[0].amountAfter).toBe(1);
    expect(scouting.defender.reinforcements).toMatchObject([
      {
        tribe: 'nature',
        player: { name: 'Nature', slug: null },
        units: [{ unitId: 'WOLF', amount: 12 }],
      },
    ]);
  });
});
