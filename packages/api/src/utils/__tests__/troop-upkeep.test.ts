import { describe, expect, test } from 'vitest';
import {
  prepareTestDatabase,
  setTestBuildingLevel,
  setTestIdleTroops,
} from '@pillage-first/api/testing';
import { calculateTotalUnitWheatConsumption } from '@pillage-first/game-assets/utils/troops';
import {
  createTroopMovementReinforcementsEventMock,
  createTroopMovementReturnEventMock,
  createTroopTrainingEventMock,
} from '@pillage-first/mocks/event';
import type { DbFacade } from '@pillage-first/utils/facades/database';
import { getEventResolver } from '../../http/events/resolver-registry';
import {
  applyBuildingLevelChange,
  destroyBuilding,
  getVillageBuildingLevel,
} from '../buildings';
import { createEvents } from '../create-event';
import {
  addTroopWheatConsumption,
  moveTroopWheatConsumption,
  removeTroopWheatConsumption,
} from '../troop-upkeep';
import { addTroops } from '../troops';
import {
  attack,
  getTroops,
  getTroopUpkeep,
  getUnoccupiedOasisTileId,
  RESOLVES_AT,
  setTroopUpkeep,
  setupPlayerVillages,
} from './battle-helpers';
import { insertEventFixture } from './event-resolver-helpers';

const TROUGH_FIELD_ID = 21;

// They eat 2, 3 and 4 wheat without a Horse Drinking Trough.
const riders = {
  ROMAN_SCOUT: 10,
  EQUITES_IMPERATORIS: 10,
  EQUITES_CAESARIS: 10,
};

type Village = { id: number; tileId: number };

const setTroughLevel = (
  database: DbFacade,
  { id }: Village,
  level: number,
): void => {
  setTestBuildingLevel(
    database,
    id,
    'HORSE_DRINKING_TROUGH',
    level,
    TROUGH_FIELD_ID,
  );
};

const changeTroughLevel = (
  database: DbFacade,
  { id }: Village,
  previousLevel: number,
  level: number,
): void => {
  applyBuildingLevelChange(database, {
    villageId: id,
    buildingId: 'HORSE_DRINKING_TROUGH',
    buildingFieldId: TROUGH_FIELD_ID,
    previousLevel,
    level,
    resolvesAt: RESOLVES_AT,
  });
};

const setupRomanVillages = async () => {
  const database = await prepareTestDatabase();
  const villages = setupPlayerVillages(database);

  for (const { tileId } of Object.values(villages)) {
    setTroopUpkeep(database, tileId, 0);
  }

  return { database, ...villages };
};

describe('troops', () => {
  test.each([
    { level: 9, upkeep: 90 },
    { level: 10, upkeep: 80 },
    { level: 15, upkeep: 70 },
    { level: 20, upkeep: 60 },
  ])(
    'eat $upkeep wheat with a trough of level $level',
    async ({ level, upkeep }) => {
      const { database, home } = await setupRomanVillages();
      using _database = database;

      setTroughLevel(database, home, level);
      addTroopWheatConsumption(database, riders, home.tileId, RESOLVES_AT);
      expect(getTroopUpkeep(database, home.tileId)).toBe(upkeep);

      removeTroopWheatConsumption(database, riders, home.tileId, RESOLVES_AT);
      expect(getTroopUpkeep(database, home.tileId)).toBe(0);
    },
  );

  test('depend on the trough of the village that feeds them', async () => {
    const { database, home, outpost } = await setupRomanVillages();
    using _database = database;

    setTroughLevel(database, home, 20);
    addTroopWheatConsumption(database, riders, home.tileId, RESOLVES_AT);

    moveTroopWheatConsumption(
      database,
      riders,
      home.tileId,
      outpost.tileId,
      RESOLVES_AT,
    );

    expect(getTroopUpkeep(database, home.tileId)).toBe(0);
    expect(getTroopUpkeep(database, outpost.tileId)).toBe(90);
  });

  test('benefit from the trough once they are trained', async () => {
    const { database, home } = await setupRomanVillages();
    using _database = database;

    setTroughLevel(database, home, 10);

    const event = createTroopTrainingEventMock({
      villageId: home.id,
      unitId: 'ROMAN_SCOUT',
      buildingId: 'STABLE',
      resolvesAt: RESOLVES_AT,
    });

    getEventResolver('troopTraining').resolve(database, event, createEvents);

    expect(getTroopUpkeep(database, home.tileId)).toBe(1);
  });
});

describe('a horse drinking trough', () => {
  test('lowers the upkeep of all troops the village feeds', async () => {
    const { database, home, npc, outpost } = await setupRomanVillages();
    using _database = database;
    const oasisTileId = getUnoccupiedOasisTileId(database);

    setTroughLevel(database, home, 9);
    // Fed by the village
    addTroops(database, home.tileId, home.tileId, { ROMAN_SCOUT: 1 });
    addTroops(database, home.tileId, outpost.tileId, { ROMAN_SCOUT: 10 });
    addTroops(database, oasisTileId, home.tileId, { ROMAN_SCOUT: 100 });
    database.exec({
      sql: `
        INSERT INTO trapped_troops (village_id, source_tile_id, unit_id, amount)
        SELECT $village_id, $source_tile_id, id, 1000 FROM unit_ids WHERE unit = 'ROMAN_SCOUT';
      `,
      bind: { $village_id: npc.id, $source_tile_id: home.tileId },
    });
    insertEventFixture(
      database,
      createTroopMovementReinforcementsEventMock({
        villageId: home.id,
        originTileId: home.tileId,
        targetTileId: outpost.tileId,
        troops: { ROMAN_SCOUT: 10_000 },
      }),
    );
    insertEventFixture(
      database,
      createTroopMovementReturnEventMock({
        villageId: home.id,
        originTileId: npc.tileId,
        targetTileId: home.tileId,
        troops: { ROMAN_SCOUT: 100_000 },
      }),
    );
    // Fed by others
    addTroops(database, outpost.tileId, home.tileId, { ROMAN_SCOUT: 5 });
    addTroops(database, outpost.tileId, outpost.tileId, { ROMAN_SCOUT: 5 });
    insertEventFixture(
      database,
      createTroopMovementReinforcementsEventMock({
        villageId: outpost.id,
        originTileId: outpost.tileId,
        targetTileId: home.tileId,
        troops: { ROMAN_SCOUT: 5 },
      }),
    );
    setTroopUpkeep(database, home.tileId, 222_222);

    changeTroughLevel(database, home, 9, 10);

    expect(getTroopUpkeep(database, home.tileId)).toBe(111_111);
    expect(getTroopUpkeep(database, outpost.tileId)).toBe(0);
  });

  test('only matters to units that benefit from the new level', async () => {
    const { database, home } = await setupRomanVillages();
    using _database = database;

    setTroughLevel(database, home, 0);
    addTroops(database, home.tileId, home.tileId, {
      ...riders,
      LEGIONNAIRE: 10,
    });
    setTroopUpkeep(database, home.tileId, 100);

    const upkeeps = [];

    for (const [previousLevel, level] of [
      [0, 9],
      [9, 10],
      [10, 14],
      [14, 20],
      [20, 19],
      [19, 0],
    ]) {
      changeTroughLevel(database, home, previousLevel, level);
      upkeeps.push(getTroopUpkeep(database, home.tileId));
    }

    expect(upkeeps).toStrictEqual([100, 90, 90, 70, 80, 100]);
  });

  test('stops helping once it is destroyed', async () => {
    const { database, home } = await setupRomanVillages();
    using _database = database;

    setTroughLevel(database, home, 20);
    addTroops(database, home.tileId, home.tileId, riders);
    setTroopUpkeep(database, home.tileId, 60);

    destroyBuilding(database, {
      villageId: home.id,
      buildingId: 'HORSE_DRINKING_TROUGH',
      buildingFieldId: TROUGH_FIELD_ID,
      previousLevel: 20,
      resolvesAt: RESOLVES_AT,
    });

    expect(getTroopUpkeep(database, home.tileId)).toBe(90);
  });

  test('can be lost together with riders in the same battle', async () => {
    const { database, home, npc } = await setupRomanVillages();
    using _database = database;

    setTroughLevel(database, home, 20);
    setTestIdleTroops(database, 'EQUITES_CAESARIS', 5000, home.tileId);
    setTroopUpkeep(database, home.tileId, 15_000);

    attack(
      database,
      npc,
      home.tileId,
      { GAUL_CATAPULT: 500, SWORDSMAN: 500 },
      { catapultTargets: ['HORSE_DRINKING_TROUGH'] },
    );

    const survivors = getTroops(database, home.tileId);
    const level = getVillageBuildingLevel(
      database,
      home.id,
      'HORSE_DRINKING_TROUGH',
    );

    expect(level).toBeLessThan(20);
    expect(survivors.EQUITES_CAESARIS).toBeLessThan(5000);
    expect(getTroopUpkeep(database, home.tileId)).toBe(
      calculateTotalUnitWheatConsumption(survivors, level),
    );
  });
});
