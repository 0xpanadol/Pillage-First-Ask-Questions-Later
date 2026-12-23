import { describe, expect, test } from 'vitest';
import { z } from 'zod';
import {
  createTestVillage,
  prepareTestDatabase,
  setTestIdleTroops,
} from '@pillage-first/api/testing';
import { FARM_LIST_TARGET_LIMIT } from '@pillage-first/game-assets/utils/farm-lists';
import { getUnitDefinition } from '@pillage-first/game-assets/utils/units';
import type { TroopAmounts } from '@pillage-first/types/models/troop';
import type { DbFacade } from '@pillage-first/utils/facades/database';
import {
  getReports,
  getTroops,
  getUnoccupiedOasisTileId,
  NPC_ID,
  raid,
  setupVillages,
} from '../../../utils/__tests__/battle-helpers';
import { getEvents, NOW } from '../../../utils/__tests__/npc-helpers';
import { occupyOasisForVillage } from '../../../utils/oasis';
import { destroyVillage } from '../../../utils/village-destruction';
import {
  deleteFarmList,
  deleteFarmListTargets,
  deleteFarmListTile,
  getFarmList,
  listFarmLists,
  patchFarmList,
  patchFarmListTargets,
  postFarmList,
  postFarmListClone,
  postFarmListRaids,
} from '../farm-list-controllers';
import { createControllerArgs } from './utils/controller-args';

const troops: TroopAmounts = { PHALANX: 10 };

const getFarmLists = (database: DbFacade) => {
  return listFarmLists(database, createControllerArgs<'/me/farm-lists'>({}));
};

const createFarmList = (
  database: DbFacade,
  villageId: number,
  name = 'Farms',
) => {
  postFarmList(
    database,
    createControllerArgs<'/villages/:villageId/farm-lists', 'post'>({
      path: { villageId },
      body: { name },
    }),
  );

  return getFarmLists(database).at(-1)!.id;
};

const getDetails = (
  database: DbFacade,
  farmListId: number,
  playerId?: number,
) => {
  return getFarmList(
    database,
    createControllerArgs<'/farm-lists/:farmListId'>({
      ...(playerId === undefined ? {} : { context: { playerId } }),
      path: { farmListId },
    }),
  );
};

const setTargets = (
  database: DbFacade,
  farmListId: number,
  tileIds: number[],
  targetTroops = troops,
) => {
  patchFarmListTargets(
    database,
    createControllerArgs<'/farm-lists/:farmListId/targets', 'patch'>({
      path: { farmListId },
      body: { tileIds, troops: targetTroops },
    }),
  );
};

const sendRaids = (
  database: DbFacade,
  farmListId: number,
  tileIds?: number[],
) => {
  return postFarmListRaids(
    database,
    createControllerArgs<'/farm-lists/:farmListId/raids', 'post'>({
      path: { farmListId },
      body: { tileIds },
    }),
  );
};

const cloneFarmList = (
  database: DbFacade,
  farmListId: number,
  villageId: number,
) => {
  postFarmListClone(
    database,
    createControllerArgs<'/farm-lists/:farmListId/clone', 'post'>({
      path: { farmListId },
      body: { name: 'Clones', villageId },
    }),
  );
};

const getOasisTileIds = (database: DbFacade, amount: number) => {
  return database.selectValues({
    sql: 'SELECT DISTINCT tile_id FROM oasis WHERE village_id IS NULL ORDER BY tile_id LIMIT $amount;',
    bind: { $amount: amount },
    schema: z.number(),
  });
};

describe('managing farm lists', () => {
  test('creates, renames, moves and deletes them', async () => {
    using database = await prepareTestDatabase();
    const { player } = setupVillages(database);
    const outpost = createTestVillage(database, 'Outpost');

    const farmListId = createFarmList(database, player.id);

    expect(getFarmLists(database)).toStrictEqual([
      { id: farmListId, name: 'Farms', villageId: player.id, tileIds: [] },
    ]);

    patchFarmList(
      database,
      createControllerArgs<'/farm-lists/:farmListId', 'patch'>({
        path: { farmListId },
        body: { name: 'Oases' },
      }),
    );
    patchFarmList(
      database,
      createControllerArgs<'/farm-lists/:farmListId', 'patch'>({
        path: { farmListId },
        body: { villageId: outpost.id },
      }),
    );

    expect(getFarmLists(database)).toStrictEqual([
      { id: farmListId, name: 'Oases', villageId: outpost.id, tileIds: [] },
    ]);

    deleteFarmList(
      database,
      createControllerArgs<'/farm-lists/:farmListId', 'delete'>({
        path: { farmListId },
      }),
    );

    expect(getFarmLists(database)).toStrictEqual([]);
  });

  test('clones them together with their targets', async () => {
    using database = await prepareTestDatabase();
    const { player, npc } = setupVillages(database);
    const outpost = createTestVillage(database, 'Outpost');
    const farmListId = createFarmList(database, player.id);

    setTargets(database, farmListId, [npc.tileId]);
    cloneFarmList(database, farmListId, outpost.id);

    const [original, clone] = getFarmLists(database);

    expect(original).toMatchObject({ name: 'Farms', villageId: player.id });
    expect(clone).toMatchObject({
      name: 'Clones',
      villageId: outpost.id,
      tileIds: [npc.tileId],
    });
    expect(getDetails(database, clone.id).targets[0].troops).toStrictEqual(
      troops,
    );
  });

  test('keeps other players away from them', async () => {
    using database = await prepareTestDatabase();
    const { player, npc } = setupVillages(database);
    const farmListId = createFarmList(database, player.id);

    expect(() => createFarmList(database, npc.id)).toThrow(
      'Village does not belong to player',
    );
    expect(() => cloneFarmList(database, farmListId, npc.id)).toThrow(
      'Village does not belong to player',
    );
    expect(() => getDetails(database, farmListId, NPC_ID)).toThrow(
      'Farm list does not belong to player',
    );
    expect(() => getDetails(database, farmListId + 1)).toThrow(
      'Farm list does not belong to player',
    );
  });
});

describe('managing targets', () => {
  test('adds targets and changes their troops', async () => {
    using database = await prepareTestDatabase();
    const { player, npc } = setupVillages(database);
    const oasisTileId = getUnoccupiedOasisTileId(database);
    const farmListId = createFarmList(database, player.id);

    setTargets(database, farmListId, [npc.tileId, oasisTileId, npc.tileId]);
    setTargets(database, farmListId, [oasisTileId], {
      SWORDSMAN: 3,
      THEUTATES_THUNDER: 5,
    });

    const { targets } = getDetails(database, farmListId);
    const village = targets.find(({ tileId }) => tileId === npc.tileId);
    const oasis = targets.find(({ tileId }) => tileId === oasisTileId);

    expect(targets).toHaveLength(2);
    expect(village).toMatchObject({
      villageName: 'Npc village',
      population: 0,
      owner: { slug: expect.any(String), faction: expect.any(String) },
      troops,
      attacksUnderway: 0,
      nextArrivalAt: null,
      lastBattle: null,
    });
    expect(oasis).toMatchObject({
      villageName: null,
      population: null,
      owner: null,
      troops: { SWORDSMAN: 3, THEUTATES_THUNDER: 5 },
    });
  });

  test('lists the closest targets first', async () => {
    using database = await prepareTestDatabase();
    const { player } = setupVillages(database);
    const farmListId = createFarmList(database, player.id);

    setTargets(database, farmListId, getOasisTileIds(database, 30));

    const { x, y } = database.selectObject({
      sql: 'SELECT x, y FROM tiles WHERE id = $tile_id;',
      bind: { $tile_id: player.tileId },
      schema: z.strictObject({ x: z.number(), y: z.number() }),
    })!;
    const distances = getDetails(database, farmListId).targets.map(
      ({ coordinates }) => Math.hypot(coordinates.x - x, coordinates.y - y),
    );

    expect(distances).toHaveLength(30);
    expect(distances).toStrictEqual(distances.toSorted((a, b) => a - b));
  });

  test('removes targets from one list or from all of them', async () => {
    using database = await prepareTestDatabase();
    const { player, npc } = setupVillages(database);
    const [first, second] = getOasisTileIds(database, 2);
    const farmListId = createFarmList(database, player.id);

    setTargets(database, farmListId, [npc.tileId, first, second]);
    cloneFarmList(database, farmListId, player.id);

    deleteFarmListTargets(
      database,
      createControllerArgs<'/farm-lists/:farmListId/targets', 'delete'>({
        path: { farmListId },
        body: [first, second],
      }),
    );

    expect(getFarmLists(database).map(({ tileIds }) => tileIds)).toStrictEqual([
      [npc.tileId],
      [first, second, npc.tileId].toSorted((a, b) => a - b),
    ]);

    deleteFarmListTile(
      database,
      createControllerArgs<'/me/farm-lists/targets/:tileId', 'delete'>({
        path: { tileId: npc.tileId },
      }),
    );

    expect(getFarmLists(database).map(({ tileIds }) => tileIds)).toStrictEqual([
      [],
      [first, second],
    ]);
  });

  test('rejects targets that cannot be raided', async () => {
    using database = await prepareTestDatabase();
    const { player, npc } = setupVillages(database);
    const oasisTileId = getUnoccupiedOasisTileId(database);
    const emptyTileId = database.selectValue({
      sql: `
        SELECT id FROM tiles
        WHERE id NOT IN (SELECT tile_id FROM villages)
          AND id NOT IN (SELECT tile_id FROM oasis)
        LIMIT 1;
      `,
      schema: z.number(),
    })!;
    const farmListId = createFarmList(database, player.id);

    occupyOasisForVillage(database, player.id, oasisTileId, NOW);

    for (const tileId of [player.tileId, oasisTileId, emptyTileId]) {
      expect(() =>
        setTargets(database, farmListId, [npc.tileId, tileId]),
      ).toThrow('Farm lists only accept villages and oases of other players');
    }

    expect(getDetails(database, farmListId).targets).toStrictEqual([]);
  });

  test('rejects units that are of no use in a raid', async () => {
    using database = await prepareTestDatabase();
    const { player, npc } = setupVillages(database);
    const farmListId = createFarmList(database, player.id);

    for (const unusable of ['GAUL_SCOUT', 'GAUL_RAM', 'HERO', 'LEGIONNAIRE']) {
      expect(() =>
        setTargets(database, farmListId, [npc.tileId], { [unusable]: 1 }),
      ).toThrow('Farm lists only accept infantry and cavalry of the player');
    }
  });

  test('limits the amount of targets', async () => {
    using database = await prepareTestDatabase();
    const { player, npc } = setupVillages(database);
    const tileIds = getOasisTileIds(database, FARM_LIST_TARGET_LIMIT);
    const farmListId = createFarmList(database, player.id);

    setTargets(database, farmListId, tileIds);

    expect(() => setTargets(database, farmListId, [npc.tileId])).toThrow(
      'Farm list cannot have more than 100 targets',
    );
    // Targets that are already on the list can still be changed.
    expect(() => setTargets(database, farmListId, tileIds)).not.toThrow();
    expect(getDetails(database, farmListId).targets).toHaveLength(
      FARM_LIST_TARGET_LIMIT,
    );
  });

  test('forgets about targets the player took over or destroyed', async () => {
    using database = await prepareTestDatabase();
    const { player, npc } = setupVillages(database);
    const oasisTileId = getUnoccupiedOasisTileId(database);
    const farmListId = createFarmList(database, player.id);

    setTargets(database, farmListId, [npc.tileId, oasisTileId]);

    occupyOasisForVillage(database, player.id, oasisTileId, NOW);

    expect(getFarmLists(database)[0].tileIds).toStrictEqual([npc.tileId]);

    destroyVillage(database, () => {}, npc.id, NOW);

    expect(getFarmLists(database)[0].tileIds).toStrictEqual([]);
  });
});

describe('raiding', () => {
  test('sends the troops of every target', async () => {
    using database = await prepareTestDatabase();
    const { player, npc } = setupVillages(database);
    const oasisTileId = getUnoccupiedOasisTileId(database);
    const farmListId = createFarmList(database, player.id);

    setTestIdleTroops(database, 'PHALANX', 25, player.tileId);
    setTargets(database, farmListId, [npc.tileId, oasisTileId]);

    expect(sendRaids(database, farmListId)).toStrictEqual({
      sentRaids: 2,
      skippedRaids: 0,
    });
    expect(getTroops(database, player.tileId)).toStrictEqual({
      PHALANX: 5,
    });

    const raids = getEvents(database, 'troopMovementRaid');

    expect(
      raids.map(({ targetTileId }) => targetTileId).toSorted((a, b) => a - b),
    ).toStrictEqual([npc.tileId, oasisTileId].toSorted((a, b) => a - b));
    expect(raids[0]).toMatchObject({
      villageId: player.id,
      originTileId: player.tileId,
      troops,
    });

    const [firstTarget] = getDetails(database, farmListId).targets;

    expect(firstTarget).toMatchObject({
      attacksUnderway: 1,
      nextArrivalAt: raids.find(
        ({ targetTileId }) => targetTileId === firstTarget.tileId,
      )!.resolvesAt,
    });
  });

  test('skips targets there are not enough troops for', async () => {
    using database = await prepareTestDatabase();
    const { player } = setupVillages(database);
    const farmListId = createFarmList(database, player.id);

    setTestIdleTroops(database, 'PHALANX', 29, player.tileId);
    setTargets(database, farmListId, getOasisTileIds(database, 5));

    expect(sendRaids(database, farmListId)).toStrictEqual({
      sentRaids: 2,
      skippedRaids: 3,
    });

    const closestTileIds = getDetails(database, farmListId)
      .targets.slice(0, 2)
      .map(({ tileId }) => tileId);

    expect(
      getEvents(database, 'troopMovementRaid').map(
        ({ targetTileId }) => targetTileId,
      ),
    ).toStrictEqual(closestTileIds);
  });

  test('raids only the chosen targets', async () => {
    using database = await prepareTestDatabase();
    const { player } = setupVillages(database);
    const [first, second, third] = getOasisTileIds(database, 3);
    const farmListId = createFarmList(database, player.id);

    setTestIdleTroops(database, 'PHALANX', 100, player.tileId);
    setTargets(database, farmListId, [first, second]);

    expect(sendRaids(database, farmListId, [second, third])).toStrictEqual({
      sentRaids: 1,
      skippedRaids: 0,
    });
    expect(getEvents(database, 'troopMovementRaid')).toMatchObject([
      { targetTileId: second },
    ]);
  });

  test('uses troops of the village the list belongs to', async () => {
    using database = await prepareTestDatabase();
    const { player, npc } = setupVillages(database);
    const outpost = createTestVillage(database, 'Outpost');
    const farmListId = createFarmList(database, outpost.id);

    setTestIdleTroops(database, 'PHALANX', 100, player.tileId);
    setTargets(database, farmListId, [npc.tileId]);

    expect(sendRaids(database, farmListId)).toStrictEqual({
      sentRaids: 0,
      skippedRaids: 1,
    });
  });

  test('remembers how the last battle went', async () => {
    using database = await prepareTestDatabase();
    const { player, npc } = setupVillages(database);
    const farmListId = createFarmList(database, player.id);

    setTestIdleTroops(database, 'PHALANX', 100, player.tileId);
    setTargets(database, farmListId, [npc.tileId]);
    raid(database, player, npc.tileId, { PHALANX: 4 });
    raid(database, player, npc.tileId, { PHALANX: 5 });

    const reports = getReports(database).filter(
      ({ villageId }) => villageId === player.id,
    );
    const [{ lastBattle }] = getDetails(database, farmListId).targets;

    expect(reports).toHaveLength(2);
    expect(lastBattle).toMatchObject({
      outcome: 'attackerNoLoss',
      loot: expect.any(Number),
    });
    expect(reports.map(({ id }) => id)).toContain(lastBattle!.reportId);
    expect(lastBattle!.carryCapacity % 5).toBe(0);
    expect(lastBattle!.carryCapacity).toBeGreaterThanOrEqual(
      4 * getUnitDefinition('PHALANX').unitCarryCapacity,
    );
  });
});
