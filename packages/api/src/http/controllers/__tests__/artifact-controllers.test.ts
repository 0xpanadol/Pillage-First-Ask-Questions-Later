import { describe, expect, test } from 'vitest';
import {
  createTestVillage,
  getTestVillage,
  prepareTestDatabase,
} from '@pillage-first/api/testing';
import { getItemDefinition } from '@pillage-first/game-assets/utils/items';
import type { DbFacade } from '@pillage-first/utils/facades/database';
import {
  getArtifactEffects,
  getItemId,
  getOwnedAmount,
  setupActiveArtifact,
} from '../../../utils/__tests__/artifact-helpers';
import { NPC_ID } from '../../../utils/__tests__/battle-helpers';
import {
  getArtifactsAroundVillage,
  getPlayerTreasuryArtifacts,
  removeTreasuryArtifact,
} from '../artifact-controllers';
import { createControllerArgs } from './utils/controller-args';

const artifact = 'RARE_ARTIFACT_MERCHANT_CAPACITY';

const getArtifactsAround = (database: DbFacade, villageId: number) => {
  return getArtifactsAroundVillage(
    database,
    createControllerArgs<'/villages/:villageId/artifacts'>({
      path: { villageId },
    }),
  );
};

const getTreasuries = (database: DbFacade) => {
  return getPlayerTreasuryArtifacts(
    database,
    createControllerArgs<'/me/treasury-artifacts'>({}),
  );
};

const remove = (database: DbFacade, villageId: number) => {
  removeTreasuryArtifact(
    database,
    createControllerArgs<'/villages/:villageId/treasury-artifact', 'delete'>({
      path: { villageId },
    }),
  );
};

describe('artifact-controllers', () => {
  test('lists artifacts of other players, closest ones first', async () => {
    using database = await prepareTestDatabase();
    const village = getTestVillage(database);
    const npcVillage = createTestVillage(database, 'Npc village', {
      playerId: NPC_ID,
    });

    const artifacts = getArtifactsAround(database, village.id);
    const distances = artifacts.map(({ distance }) => distance);

    expect(artifacts.length).toBeGreaterThan(0);
    expect(distances).toStrictEqual(distances.toSorted((a, b) => a - b));
    expect(
      artifacts.every(({ itemId }) => {
        return getItemDefinition(itemId).category === 'artifact';
      }),
    ).toBe(true);

    database.exec({ sql: 'DELETE FROM world_items;' });
    database.exec({
      sql: 'INSERT INTO world_items (item_id, amount, tile_id) VALUES ($artifact, 1, $tile_id), ($potion, 5, $tile_id);',
      bind: {
        $artifact: getItemId(artifact),
        $potion: getItemId('HEALING_POTION'),
        $tile_id: npcVillage.tileId,
      },
    });

    expect(getArtifactsAround(database, village.id)).toStrictEqual([
      {
        itemId: getItemId(artifact),
        distance: expect.any(Number),
        village: {
          name: 'Npc village',
          coordinates: { x: expect.any(Number), y: expect.any(Number) },
        },
        player: { name: expect.any(String), slug: expect.any(String) },
      },
    ]);
  });

  test('keeps artifacts of the player apart and returns them on request', async () => {
    using database = await prepareTestDatabase();
    const village = getTestVillage(database);

    database.exec({ sql: 'DELETE FROM world_items;' });
    setupActiveArtifact(database, village, artifact, 1000);

    expect(getArtifactsAround(database, village.id)).toStrictEqual([]);
    expect(getTreasuries(database)).toStrictEqual([
      {
        itemId: getItemId(artifact),
        villageId: village.id,
        activatesAt: null,
      },
    ]);

    remove(database, village.id);

    expect(getTreasuries(database)).toStrictEqual([]);
    expect(getArtifactEffects(database, village.tileId)).toStrictEqual([]);
    expect(getOwnedAmount(database, artifact)).toBe(1);
  });

  test("doesn't take artifacts from other players", async () => {
    using database = await prepareTestDatabase();
    const npcVillage = createTestVillage(database, 'Npc village', {
      playerId: NPC_ID,
    });

    database.exec({
      sql: 'INSERT INTO world_items (item_id, amount, tile_id) VALUES ($item_id, 1, $tile_id);',
      bind: { $item_id: getItemId(artifact), $tile_id: npcVillage.tileId },
    });

    expect(() => remove(database, npcVillage.id)).toThrow(
      'Village does not belong to player',
    );
    expect(getOwnedAmount(database, artifact)).toBe(0);
  });
});
