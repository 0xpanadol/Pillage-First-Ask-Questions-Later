import { describe, expect, test, vi } from 'vitest';
import { z } from 'zod';
import {
  createTestVillage,
  getTestVillage,
  prepareTestDatabase,
  removeTestTroops,
  setTestBuildingLevel,
  setTestIdleTroops,
} from '@pillage-first/api/testing';
import {
  createBuildingConstructionEventMock,
  createBuildingLevelChangeEventMock,
  createGatherersHutGatheringTripEventMock,
  createResourceTransferEventMock,
  createTroopMovementAdventureEventMock,
  createTroopMovementAttackEventMock,
  createTroopMovementReinforcementsEventMock,
  createTroopMovementReturnEventMock,
  createTroopTrainingEventMock,
} from '@pillage-first/mocks/event';
import { villageOverviewDtoSchema } from '@pillage-first/types/dtos/village';
import type { Building } from '@pillage-first/types/models/building';
import type { UnitId } from '@pillage-first/types/models/unit';
import type { DbFacade } from '@pillage-first/utils/facades/database';
import { getUnoccupiedOasisTileId } from '../../../utils/__tests__/battle-helpers';
import { calculateVillageCulturePointsProduction } from '../../../utils/culture-points';
import { insertEvents } from '../../../utils/insert-events';
import { addTroops } from '../../../utils/troops';
import { getVillageUnitCount } from '../player-controllers';
import { getVillageStorage } from '../storage-controllers';
import { getPlayerVillagesOverview } from '../village-overview-controllers';
import { createControllerArgs } from './utils/controller-args';

const NPC_ID = 2;
const hour = 3_600_000;
const now = 2_000_000_000_000;

const setupVillages = (database: DbFacade) => {
  const first = getTestVillage(database);
  const second = createTestVillage(database, 'Second village', {
    resourceSite: { updatedAt: now },
  });
  const npc = createTestVillage(database, 'Npc village', {
    playerId: NPC_ID,
    resourceSite: { updatedAt: now },
  });

  database.exec({ sql: 'DELETE FROM events;' });
  removeTestTroops(database, first.tileId);

  return { first, second, npc };
};

const readOverview = (database: DbFacade) => {
  return getPlayerVillagesOverview(
    database,
    createControllerArgs<'/me/villages/overview'>({}),
  );
};

const getVillageOverview = (database: DbFacade, villageId: number) => {
  return readOverview(database).find(({ id }) => id === villageId)!;
};

const scheduleUpgrade = (
  database: DbFacade,
  villageId: number,
  buildingId: Building['id'],
  level: number,
) => {
  database.exec({
    sql: `
      INSERT INTO scheduled_building_upgrades
        (building_id, village_id, building_field_id, level)
      SELECT id, $village_id, 1, $level
      FROM building_ids
      WHERE building = $building_id;
    `,
    bind: {
      $village_id: villageId,
      $building_id: buildingId,
      $level: level,
    },
  });
};

describe('villages overview endpoint', () => {
  test('lists only the villages of the player', async () => {
    using database = await prepareTestDatabase();
    using _clock = vi.spyOn(Date, 'now').mockReturnValue(now);
    const { first, second } = setupVillages(database);

    const overview = readOverview(database);

    expect(z.array(villageOverviewDtoSchema).parse(overview)).toStrictEqual(
      overview,
    );
    expect(overview.map(({ id }) => id)).toStrictEqual([first.id, second.id]);
  });

  test('shows an idle village without anything going on', async () => {
    using database = await prepareTestDatabase();
    using _clock = vi.spyOn(Date, 'now').mockReturnValue(now);
    const { second } = setupVillages(database);

    expect(getVillageOverview(database, second.id)).toMatchObject({
      name: 'Second village',
      tileId: second.tileId,
      merchants: { available: 0, total: 0 },
      constructions: [],
      training: [],
      troopMovements: [],
      troops: [],
      culturePointsProduction: 0,
      celebration: null,
    });
  });

  test('reports the same storage and culture points as the village itself', async () => {
    using database = await prepareTestDatabase();
    using _clock = vi.spyOn(Date, 'now').mockReturnValue(now);
    const { first, second } = setupVillages(database);

    insertEvents(database, [
      createResourceTransferEventMock({
        villageId: second.id,
        startsAt: now,
        duration: hour,
        originTileId: second.tileId,
        targetTileId: first.tileId,
        targetVillageId: first.id,
      }),
    ]);

    const { resources, culturePointsProduction } = getVillageOverview(
      database,
      first.id,
    );
    const storage = getVillageStorage(
      database,
      createControllerArgs<'/villages/:villageId/storage'>({
        path: { villageId: first.id },
      }),
    );

    expect(resources).toMatchObject(storage.resources);
    expect(resources[0].incoming.marketplace).toBe(100);
    expect(resources[0].hourlyProduction).toBeGreaterThan(0);
    expect(resources[0].amount).toBeLessThanOrEqual(resources[0].capacity);
    expect(culturePointsProduction).toBeGreaterThan(0);
    expect(culturePointsProduction).toBe(
      calculateVillageCulturePointsProduction(database, first.id),
    );
  });

  test('puts queued upgrades after running constructions and skips demolitions', async () => {
    using database = await prepareTestDatabase();
    using _clock = vi.spyOn(Date, 'now').mockReturnValue(now);
    const { first, second, npc } = setupVillages(database);
    const base = { startsAt: now, duration: hour };

    scheduleUpgrade(database, first.id, 'CLAY_PIT', 4);
    scheduleUpgrade(database, first.id, 'CLAY_PIT', 5);
    insertEvents(database, [
      createBuildingLevelChangeEventMock({
        ...base,
        villageId: first.id,
        duration: 2 * hour,
        level: 5,
        previousLevel: 4,
      }),
      createBuildingConstructionEventMock({
        ...base,
        villageId: first.id,
        buildingId: 'BARRACKS',
        level: 1,
        previousLevel: 0,
      }),
      createBuildingLevelChangeEventMock({
        ...base,
        villageId: first.id,
        buildingId: 'WAREHOUSE',
        level: 9,
        previousLevel: 10,
      }),
      createBuildingLevelChangeEventMock({ ...base, villageId: second.id }),
      createBuildingLevelChangeEventMock({ ...base, villageId: npc.id }),
    ]);

    expect(getVillageOverview(database, first.id).constructions).toStrictEqual([
      { buildingId: 'BARRACKS', level: 1, endsAt: now + hour },
      { buildingId: 'MAIN_BUILDING', level: 5, endsAt: now + 2 * hour },
      { buildingId: 'CLAY_PIT', level: 4, endsAt: null },
      { buildingId: 'CLAY_PIT', level: 5, endsAt: null },
    ]);
    expect(getVillageOverview(database, second.id).constructions).toStrictEqual(
      [{ buildingId: 'MAIN_BUILDING', level: 1, endsAt: now + hour }],
    );
  });

  test('sums troops in training by building and unit', async () => {
    using database = await prepareTestDatabase();
    using _clock = vi.spyOn(Date, 'now').mockReturnValue(now);
    const { first, npc } = setupVillages(database);
    const base = { villageId: first.id, duration: hour };

    insertEvents(database, [
      createTroopTrainingEventMock({ ...base, startsAt: now }),
      createTroopTrainingEventMock({ ...base, startsAt: now + hour }),
      createTroopTrainingEventMock({
        ...base,
        startsAt: now,
        buildingId: 'HOSPITAL',
      }),
      createTroopTrainingEventMock({
        ...base,
        startsAt: now,
        villageId: npc.id,
      }),
    ]);

    expect(getVillageOverview(database, first.id).training).toStrictEqual([
      {
        buildingId: 'HOSPITAL',
        unitId: 'LEGIONNAIRE',
        amount: 1,
        endsAt: now + hour,
      },
      {
        buildingId: 'BARRACKS',
        unitId: 'LEGIONNAIRE',
        amount: 2,
        endsAt: now + 2 * hour,
      },
    ]);
  });

  test('counts troops of a village wherever they are', async () => {
    using database = await prepareTestDatabase();
    using _clock = vi.spyOn(Date, 'now').mockReturnValue(now);
    const { first, second, npc } = setupVillages(database);
    const base = { villageId: first.id, startsAt: now, duration: hour };

    setTestIdleTroops(database, 'PHALANX', 10, first.tileId);
    setTestIdleTroops(database, 'PHALANX', 7, second.tileId);
    database.exec({
      sql: `
        INSERT INTO troops (unit_id, amount, tile_id, source_tile_id)
        SELECT id, 5, $tile_id, $source_tile_id FROM unit_ids WHERE unit = 'PHALANX';
      `,
      bind: { $tile_id: second.tileId, $source_tile_id: first.tileId },
    });
    database.exec({
      sql: `
        INSERT INTO trapped_troops (village_id, source_tile_id, unit_id, amount)
        SELECT $village_id, $source_tile_id, id, 3 FROM unit_ids WHERE unit = 'PHALANX';
      `,
      bind: { $village_id: npc.id, $source_tile_id: first.tileId },
    });
    insertEvents(database, [
      createTroopMovementReinforcementsEventMock({
        ...base,
        originTileId: first.tileId,
        targetTileId: second.tileId,
        troops: { PHALANX: 2, SWORDSMAN: 4 },
      }),
      createTroopMovementReturnEventMock({
        ...base,
        originTileId: npc.tileId,
        targetTileId: first.tileId,
        originalMovementType: 'troopMovementRaid',
        troops: { PHALANX: 1 },
      }),
      createGatherersHutGatheringTripEventMock({
        ...base,
        troops: { PHALANX: 6 },
      }),
    ]);

    const { troops } = getVillageOverview(database, first.id);

    expect(troops).toHaveLength(2);
    expect(troops).toEqual(
      expect.arrayContaining([
        { unitId: 'PHALANX', atHome: 10, inTransit: 9, stationedAway: 8 },
        { unitId: 'SWORDSMAN', atHome: 0, inTransit: 4, stationedAway: 0 },
      ]),
    );

    for (const { unitId, ...counts } of troops) {
      expect(counts).toStrictEqual(
        getVillageUnitCount(
          database,
          createControllerArgs<'/villages/:villageId/units/:unitId/counts'>({
            path: { villageId: first.id, unitId: unitId satisfies UnitId },
          }),
        ),
      );
    }

    expect(getVillageOverview(database, second.id).troops).toStrictEqual([
      { unitId: 'PHALANX', atHome: 7, inTransit: 0, stationedAway: 0 },
    ]);
  });

  test('knows how much wheat troops eat wherever they are', async () => {
    using database = await prepareTestDatabase();
    using _clock = vi.spyOn(Date, 'now').mockReturnValue(now);
    const { first, second } = setupVillages(database);
    const oasisTileId = getUnoccupiedOasisTileId(database);

    setTestBuildingLevel(database, first.id, 'HORSE_DRINKING_TROUGH', 10);
    addTroops(database, first.tileId, first.tileId, { ROMAN_SCOUT: 100 });
    addTroops(database, oasisTileId, first.tileId, { ROMAN_SCOUT: 10 });
    addTroops(database, second.tileId, first.tileId, { ROMAN_SCOUT: 1 });

    expect(getVillageOverview(database, first.id)).toMatchObject({
      troops: [
        { unitId: 'ROMAN_SCOUT', atHome: 100, inTransit: 0, stationedAway: 11 },
      ],
      // Nobody waters the horse in the second village.
      troopWheatConsumption: { home: 100, away: 12 },
    });
  });

  test('warns about incoming attacks, but neither about scouts nor adventures', async () => {
    using database = await prepareTestDatabase();
    using _clock = vi.spyOn(Date, 'now').mockReturnValue(now);
    const { first, second, npc } = setupVillages(database);
    const attack = {
      villageId: npc.id,
      startsAt: now,
      originTileId: npc.tileId,
      targetTileId: second.tileId,
    };

    insertEvents(database, [
      createTroopMovementAttackEventMock({ ...attack, duration: 2 * hour }),
      createTroopMovementAttackEventMock({ ...attack, duration: hour }),
      createTroopMovementAttackEventMock({
        ...attack,
        duration: 1000,
        scoutingTarget: 'resources',
      }),
      createTroopMovementAdventureEventMock({
        villageId: first.id,
        startsAt: now,
        duration: hour,
        originTileId: first.tileId,
        targetTileId: first.tileId,
      }),
    ]);

    expect(getVillageOverview(database, first.id).troopMovements).toStrictEqual(
      [],
    );
    expect(
      getVillageOverview(database, second.id).troopMovements,
    ).toStrictEqual([
      {
        type: 'offensiveMovementIncoming',
        count: 2,
        earliestResolvesAt: now + hour,
      },
    ]);
  });

  test.each([
    { level: 3, merchantAmount: 2, available: 1 },
    // Catapults can take the marketplace down, while merchants are away.
    { level: 1, merchantAmount: 2, available: 0 },
  ])(
    'counts $available free merchants of a level $level marketplace',
    async ({ level, merchantAmount, available }) => {
      using database = await prepareTestDatabase();
      using _clock = vi.spyOn(Date, 'now').mockReturnValue(now);
      const { first, second } = setupVillages(database);

      setTestBuildingLevel(database, first.id, 'MARKETPLACE', level);
      insertEvents(database, [
        createResourceTransferEventMock({
          villageId: first.id,
          startsAt: now,
          duration: hour,
          originTileId: first.tileId,
          targetTileId: second.tileId,
          targetVillageId: second.id,
          merchantAmount,
        }),
      ]);

      expect(getVillageOverview(database, first.id).merchants).toStrictEqual({
        available,
        total: level,
      });
    },
  );

  test('shows a celebration until it ends', async () => {
    using database = await prepareTestDatabase();
    using clock = vi.spyOn(Date, 'now').mockReturnValue(now);
    const { first } = setupVillages(database);

    database.exec({
      sql: `
        UPDATE villages
        SET celebration_type = 'large', celebration_ends_at = $ends_at
        WHERE id = $village_id;
      `,
      bind: { $village_id: first.id, $ends_at: now + hour },
    });

    expect(getVillageOverview(database, first.id).celebration).toStrictEqual({
      celebrationType: 'large',
      endsAt: now + hour,
    });

    clock.mockReturnValue(now + hour);

    expect(getVillageOverview(database, first.id).celebration).toBeNull();
  });

  test('never writes to the database', async () => {
    using database = await prepareTestDatabase();
    using _clock = vi.spyOn(Date, 'now').mockReturnValue(now);
    setupVillages(database);

    const getChangeCount = () => {
      return database.selectValue({
        sql: 'SELECT total_changes();',
        schema: z.number(),
      });
    };
    const before = getChangeCount();

    readOverview(database);

    expect(getChangeCount()).toBe(before);
  });
});
