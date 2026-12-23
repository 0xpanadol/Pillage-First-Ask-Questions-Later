import { afterEach, describe, expect, test, vi } from 'vitest';
import { z } from 'zod';
import {
  prepareTestDatabase,
  setTestBuildingLevel,
} from '@pillage-first/api/testing';
import { PLAYER_ID } from '@pillage-first/game-assets/player';
import { createArtifactActivationEventMock } from '@pillage-first/mocks/event';
import type { ArtifactId } from '@pillage-first/types/models/hero-item';
import type { DbFacade } from '@pillage-first/utils/facades/database';
import {
  getTreasuryArtifacts,
  placeArtifactInTreasury,
  returnArtifactToHero,
} from '../artifacts';
import { applyBuildingLevelChange, destroyBuilding } from '../buildings';
import { lowerLoyalty } from '../loyalty';
import {
  getArtifactEffects,
  getItemId,
  getOwnedAmount,
  giveItem,
  setupActiveArtifact,
  TREASURY_FIELD_ID,
} from './artifact-helpers';
import {
  attack,
  count,
  getResources,
  NPC_ID,
  RESOLVES_AT,
  setupPlayerVillages,
  setupVillages,
} from './battle-helpers';
import { insertEventFixture } from './event-resolver-helpers';

const artifact: ArtifactId = 'UNCOMMON_ARTIFACT_WOOD_PRODUCTION';

const treasury = {
  buildingId: 'TREASURY',
  buildingFieldId: TREASURY_FIELD_ID,
  previousLevel: 20,
  resolvesAt: RESOLVES_AT,
} as const;

const setCulturePoints = (database: DbFacade, culturePoints: number) => {
  database.exec({
    sql: 'UPDATE culture_points SET culture_points = $culture_points, culture_points_updated_at = $now;',
    bind: { $culture_points: culturePoints, $now: RESOLVES_AT },
  });
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe(returnArtifactToHero, () => {
  test('ends the effect, but keeps what it produced', async () => {
    using database = await prepareTestDatabase();
    const { outpost } = setupPlayerVillages(database);
    const hour = 3_600_000;

    database.exec({
      sql: `
        INSERT INTO effects (effect_id, value, type_id, scope_id, source_id, tile_id, source_specifier)
        SELECT ei.id, 10000, eti.id, esi.id, eso.id, $tile_id, 21
        FROM effect_ids ei
          JOIN effect_type_ids eti ON eti.type = 'base'
          JOIN effect_scope_ids esi ON esi.scope = 'village'
          JOIN effect_source_ids eso ON eso.source = 'building'
        WHERE ei.effect = 'warehouseCapacity';
      `,
      bind: { $tile_id: outpost.tileId },
    });
    setupActiveArtifact(database, outpost, artifact, RESOLVES_AT);

    expect(getOwnedAmount(database, artifact)).toBe(0);

    returnArtifactToHero(database, outpost.id, RESOLVES_AT + 2 * hour);

    expect(getResources(database, outpost.tileId)).toMatchObject({ wood: 300 });
    expect(getArtifactEffects(database, outpost.tileId)).toStrictEqual([]);
    expect(getTreasuryArtifacts(database, PLAYER_ID)).toStrictEqual([]);
    expect(getOwnedAmount(database, artifact)).toBe(1);

    // There's nothing left to return.
    returnArtifactToHero(database, outpost.id, RESOLVES_AT + 3 * hour);
    expect(getResources(database, outpost.tileId)).toMatchObject({ wood: 300 });
    expect(getOwnedAmount(database, artifact)).toBe(1);
  });

  test('calls off the activation of this village only', async () => {
    using database = await prepareTestDatabase();
    const { home, outpost } = setupPlayerVillages(database);

    giveItem(database, artifact, 2);

    for (const { id: villageId } of [home, outpost]) {
      placeArtifactInTreasury(database, villageId, getItemId(artifact));
      insertEventFixture(
        database,
        createArtifactActivationEventMock({
          villageId,
          itemId: getItemId(artifact),
          startsAt: 5000,
          duration: 1000,
        }),
      );
    }

    returnArtifactToHero(database, home.id, RESOLVES_AT);

    expect(getTreasuryArtifacts(database, PLAYER_ID)).toStrictEqual([
      {
        itemId: getItemId(artifact),
        villageId: outpost.id,
        activatesAt: 6000,
      },
    ]);
    expect(
      count(
        database,
        "SELECT COUNT(*) FROM events WHERE type = 'artifactActivation' AND village_id = $id;",
        home.id,
      ),
    ).toBe(0);
    expect(getOwnedAmount(database, artifact)).toBe(1);
  });
});

describe('a Treasury that loses levels', () => {
  test('holds on to its artifact as long as it is large enough', async () => {
    using database = await prepareTestDatabase();
    const { outpost } = setupPlayerVillages(database);

    setupActiveArtifact(database, outpost, artifact, RESOLVES_AT);
    applyBuildingLevelChange(database, {
      ...treasury,
      villageId: outpost.id,
      level: 15,
    });

    expect(getArtifactEffects(database, outpost.tileId)).toHaveLength(1);
    expect(getOwnedAmount(database, artifact)).toBe(0);

    applyBuildingLevelChange(database, {
      ...treasury,
      villageId: outpost.id,
      previousLevel: 15,
      level: 14,
    });

    expect(getArtifactEffects(database, outpost.tileId)).toStrictEqual([]);
    expect(getOwnedAmount(database, artifact)).toBe(1);
  });

  test('returns its artifact once it is demolished', async () => {
    using database = await prepareTestDatabase();
    const { outpost } = setupPlayerVillages(database);

    setupActiveArtifact(database, outpost, artifact, RESOLVES_AT);
    destroyBuilding(database, { ...treasury, villageId: outpost.id });

    expect(getArtifactEffects(database, outpost.tileId)).toStrictEqual([]);
    expect(getOwnedAmount(database, artifact)).toBe(1);
  });

  test('returns its artifact once catapults tear it down', async () => {
    using database = await prepareTestDatabase();
    const { npc, outpost } = setupPlayerVillages(database);

    setupActiveArtifact(database, outpost, artifact, RESOLVES_AT);
    attack(
      database,
      npc,
      outpost.tileId,
      { ROMAN_CATAPULT: 1000, LEGIONNAIRE: 1000 },
      { catapultTargets: ['TREASURY'] },
    );

    expect(getArtifactEffects(database, outpost.tileId)).toStrictEqual([]);
    expect(getOwnedAmount(database, artifact)).toBe(1);
  });

  test('leaves artifacts of other players where they are', async () => {
    using database = await prepareTestDatabase();
    const { player, npc } = setupVillages(database);

    database.exec({
      sql: 'INSERT INTO world_items (item_id, amount, tile_id) VALUES ($item_id, 1, $tile_id);',
      bind: { $item_id: getItemId(artifact), $tile_id: npc.tileId },
    });
    setTestBuildingLevel(database, npc.id, 'TREASURY', 20, TREASURY_FIELD_ID);
    setTestBuildingLevel(database, npc.id, 'WAREHOUSE', 20, 21);

    attack(
      database,
      player,
      npc.tileId,
      { ROMAN_CATAPULT: 1000, LEGIONNAIRE: 1000 },
      { catapultTargets: ['TREASURY'] },
    );

    expect(getOwnedAmount(database, artifact)).toBe(0);
    expect(
      count(
        database,
        'SELECT COUNT(*) FROM world_items WHERE tile_id = $id;',
        npc.tileId,
      ),
    ).toBe(1);
  });
});

describe('an artifact of a conquered village', () => {
  test('goes to the new owner, until the hero takes it back', async () => {
    using database = await prepareTestDatabase();
    const { home, npc, outpost } = setupPlayerVillages(database);

    setCulturePoints(database, 1_000_000);
    setupActiveArtifact(database, outpost, artifact, RESOLVES_AT);
    lowerLoyalty(database, outpost.tileId, 90, RESOLVES_AT);
    vi.spyOn(Math, 'random').mockReturnValue(0);

    attack(database, npc, outpost.tileId, {
      ROMAN_CHIEF: 1,
      LEGIONNAIRE: 1000,
    });

    expect(
      database.selectValue({
        sql: 'SELECT player_id FROM villages WHERE tile_id = $tile_id;',
        bind: { $tile_id: outpost.tileId },
        schema: z.number(),
      }),
    ).toBe(NPC_ID);
    expect(getArtifactEffects(database, outpost.tileId)).toStrictEqual([]);
    expect(getTreasuryArtifacts(database, PLAYER_ID)).toStrictEqual([]);
    expect(getOwnedAmount(database, artifact)).toBe(0);

    attack(database, home, outpost.tileId, {
      HERO: 1,
      LEGIONNAIRE: 1_000_000,
    });

    expect(getOwnedAmount(database, artifact)).toBe(1);
  });
});
