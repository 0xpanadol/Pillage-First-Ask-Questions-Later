import { describe, expect, test } from 'vitest';
import {
  createTestVillage,
  getTestVillage,
  prepareTestDatabase,
  setTestBuildingLevel,
} from '@pillage-first/api/testing';
import { PLAYER_ID } from '@pillage-first/game-assets/player';
import type { DbFacade } from '@pillage-first/utils/facades/database';
import { changeTrapperCageAmount, trapTroops } from '../../../utils/trapper';
import {
  disbandTrappedTroops,
  getTrappedTroops,
  getTrapperCageStats,
  releasePrisoners,
} from '../trapper-controllers';
import { createControllerArgs } from './utils/controller-args';

const NPC_ID = 2;

// Both villages hold troops of each other.
const setup = (database: DbFacade) => {
  const player = getTestVillage(database);
  const npc = createTestVillage(database, 'Npc village', { playerId: NPC_ID });

  for (const { id } of [player, npc]) {
    setTestBuildingLevel(database, id, 'TRAPPER', 10);
    changeTrapperCageAmount(database, id, 20);
  }

  trapTroops(database, player.id, npc.tileId, { PHALANX: 5, GAUL_RAM: 1 });
  trapTroops(database, npc.id, player.tileId, { LEGIONNAIRE: 8 });

  return { player, npc };
};

const getStats = (database: DbFacade, villageId: number) => {
  return getTrapperCageStats(
    database,
    createControllerArgs<'/villages/:villageId/trapper-cages'>({
      path: { villageId },
    }),
  );
};

const getTroops = (database: DbFacade, villageId: number) => {
  return getTrappedTroops(
    database,
    createControllerArgs<'/villages/:villageId/trapped-troops'>({
      path: { villageId },
    }),
  );
};

describe('trapper-controllers', () => {
  test('getTrapperCageStats returns free and occupied cages', async () => {
    using database = await prepareTestDatabase();
    const { player } = setup(database);

    expect(getStats(database, player.id)).toStrictEqual({
      total: 20,
      free: 14,
      occupied: 6,
    });
  });

  test('getTrapperCageStats works for a village without cages', async () => {
    using database = await prepareTestDatabase();
    const { id } = createTestVillage(database, 'Outpost');

    expect(getStats(database, id)).toStrictEqual({
      total: 0,
      free: 0,
      occupied: 0,
    });
  });

  test('getTrappedTroops tells prisoners and captives apart', async () => {
    using database = await prepareTestDatabase();
    const { player, npc } = setup(database);

    const { prisoners, captives } = getTroops(database, player.id);

    expect(prisoners).toStrictEqual([
      {
        tribe: expect.any(String),
        player: { name: expect.any(String), slug: expect.any(String) },
        village: {
          id: npc.id,
          name: 'Npc village',
          coordinates: { x: expect.any(Number), y: expect.any(Number) },
        },
        troops: [
          { unitId: 'PHALANX', amount: 5 },
          { unitId: 'GAUL_RAM', amount: 1 },
        ],
      },
    ]);
    // The tribe is the one of the troops, not the one of their captor.
    expect(captives).toMatchObject([
      {
        tribe: 'gauls',
        village: { id: npc.id },
        troops: [{ unitId: 'LEGIONNAIRE', amount: 8 }],
      },
    ]);
  });

  test('releasePrisoners opens the cages of a village', async () => {
    using database = await prepareTestDatabase();
    const { player, npc } = setup(database);
    const args = createControllerArgs<
      '/villages/:villageId/trapped-troops/release',
      'post'
    >({
      context: { playerId: PLAYER_ID },
      path: { villageId: player.id },
      body: { villageId: npc.id },
    });

    releasePrisoners(database, args);

    expect(getStats(database, player.id).free).toBe(20);
    expect(getTroops(database, player.id).prisoners).toStrictEqual([]);
    expect(() => {
      releasePrisoners(database, args);
    }).toThrow('There are no prisoners from this village');
  });

  test('disbandTrappedTroops gives up on captives', async () => {
    using database = await prepareTestDatabase();
    const { player, npc } = setup(database);
    const args = createControllerArgs<
      '/villages/:villageId/trapped-troops/disband',
      'post'
    >({
      context: { playerId: PLAYER_ID },
      path: { villageId: player.id },
      body: { villageId: npc.id },
    });

    disbandTrappedTroops(database, args);

    expect(getStats(database, npc.id).free).toBe(20);
    expect(getTroops(database, player.id).captives).toStrictEqual([]);
    expect(() => {
      disbandTrappedTroops(database, args);
    }).toThrow('No troops are held by this village');
  });

  test('only accepts orders from the owner of the village', async () => {
    using database = await prepareTestDatabase();
    const { player, npc } = setup(database);
    const args = {
      context: { playerId: PLAYER_ID },
      path: { villageId: npc.id },
      body: { villageId: player.id },
    };

    expect(() => {
      releasePrisoners(
        database,
        createControllerArgs<
          '/villages/:villageId/trapped-troops/release',
          'post'
        >(args),
      );
    }).toThrow('Village does not belong to player');
    expect(() => {
      disbandTrappedTroops(
        database,
        createControllerArgs<
          '/villages/:villageId/trapped-troops/disband',
          'post'
        >(args),
      );
    }).toThrow('Village does not belong to player');
    expect(getStats(database, npc.id).occupied).toBe(8);
  });
});
