import { describe, expect, test } from 'vitest';
import { z } from 'zod';
import { prepareTestDatabase } from '@pillage-first/api/testing';
import {
  createTroopMovementAttackEventMock,
  createTroopMovementRaidEventMock,
} from '@pillage-first/mocks/event';
import { combatInputSchema } from '@pillage-first/types/models/combat';
import type { DbFacade } from '@pillage-first/utils/facades/database';
import { resolveCombat } from '../../combat-engine';
import { setTestBuildingLevel } from '../../db/testing';
import { getCombatInput } from '../combat';
import { getVillageTileId } from '../village';
import { RESOLVES_AT, setBrew, setupPlayerVillages } from './battle-helpers';

test('builds an attack with smithy levels, defenses and separate reinforcements', async () => {
  using database = await prepareTestDatabase();

  const originTileId = getVillageTileId(database, 1);
  const targetTileId = getVillageTileId(database, 2);
  const sourceTileId = getVillageTileId(database, 3);

  database.exec({
    sql: 'DELETE FROM troops WHERE tile_id = $target',
    bind: { $target: targetTileId },
  });

  database.exec({
    sql: `
      INSERT INTO unit_improvements (player_id, unit_id, level)
      SELECT player_id, unit_ids.id, 4 FROM villages CROSS JOIN unit_ids
      WHERE villages.id = 1 AND unit = 'LEGIONNAIRE'
      ON CONFLICT(player_id, unit_id) DO UPDATE SET level = 4;
    `,
  });

  for (const source of [targetTileId, sourceTileId]) {
    database.exec({
      sql: `
        INSERT INTO troops (tile_id, source_tile_id, unit_id, amount)
        SELECT $target, $source, id, 10 FROM unit_ids WHERE unit = 'LEGIONNAIRE';
      `,
      bind: { $target: targetTileId, $source: source },
    });
  }

  setTestBuildingLevel(database, 2, 'ROMAN_WALL', 5, 40);

  const event = createTroopMovementAttackEventMock({
    villageId: 1,
    originTileId,
    targetTileId,
    troops: { LEGIONNAIRE: 20 },
  });

  const input = combatInputSchema.parse(getCombatInput(database, event));

  expect(input.combatMode).toBe('attack');
  expect(input.attacker.heroStats).toBeNull();
  expect(input.defender.heroStats).toBeNull();
  expect(input.defender.reinforcements[0].heroStats).toBeNull();
  expect(input.attacker.troops).toEqual([
    { unitId: 'LEGIONNAIRE', amount: 20, smithyImprovementLevel: 4 },
  ]);
  expect(input.defender.village.wallLevel).toBe(5);
  expect(input.defender.homeVillageId).toBe(2);
  expect(input.defender.reinforcements).toMatchObject([
    { id: String(sourceTileId), homeVillageId: 3 },
  ]);

  const { defender } = resolveCombat(input);

  expect(defender.units[0].amountBefore).toBe(10);
  expect(defender.reinforcements[0].units[0].amountBefore).toBe(10);
});

test('builds an oasis raid with hero health at arrival and no village defenses', async () => {
  using database = await prepareTestDatabase();

  const originTileId = getVillageTileId(database, 1);
  const targetTileId = database.selectValue({
    sql: 'SELECT tile_id FROM oasis WHERE village_id IS NULL LIMIT 1',
    schema: z.number(),
  })!;

  const event = createTroopMovementRaidEventMock({
    villageId: 1,
    originTileId,
    targetTileId,
    startsAt: 5000,
    duration: 500,
    troops: { HERO: 1 },
  });

  database.exec({
    sql: `
      UPDATE heroes SET health = 70, next_health_regeneration_at = $arrival
      WHERE player_id = (SELECT player_id FROM villages WHERE id = 1);
    `,
    bind: { $arrival: event.resolvesAt },
  });

  const input = combatInputSchema.parse(getCombatInput(database, event));

  expect(input.combatMode).toBe('raid');
  expect(input.defender).toMatchObject({
    tribe: 'nature',
    homeVillageId: null,
    village: { wallLevel: 0, residenceLevel: 0, stonemasonLevel: 0 },
  });

  expect(resolveCombat(input).attacker.hero?.healthBefore).toBe(71);

  expect(
    database.selectValue({
      sql: 'SELECT health FROM heroes WHERE village_id = 1',
      schema: z.number(),
    }),
  ).toBe(70);
});

describe('Brewery of the attacker', () => {
  const setup = (database: DbFacade) => {
    const { home, npc, outpost } = setupPlayerVillages(database);

    const getBrewery = () => {
      const event = createTroopMovementAttackEventMock({
        villageId: outpost.id,
        originTileId: outpost.tileId,
        targetTileId: npc.tileId,
        startsAt: 5000,
        duration: 500,
        troops: { CLUBSWINGER: 1 },
      });

      return combatInputSchema.parse(getCombatInput(database, event)).attacker
        .village.brewery;
    };

    return { home, outpost, getBrewery };
  };

  test('counts for troops of every village and uses the highest level', async () => {
    using database = await prepareTestDatabase();
    const { home, outpost, getBrewery } = setup(database);

    setBrew(database, 'siege');
    setTestBuildingLevel(database, home.id, 'BREWERY', 7);
    expect(getBrewery()).toStrictEqual({ brew: 'siege', level: 7 });

    setTestBuildingLevel(database, outpost.id, 'BREWERY', 12);
    expect(getBrewery()).toStrictEqual({ brew: 'siege', level: 12 });
  });

  test('is ignored without a celebration', async () => {
    using database = await prepareTestDatabase();
    const { home, getBrewery } = setup(database);

    setTestBuildingLevel(database, home.id, 'BREWERY', 20);
    expect(getBrewery()).toBeNull();

    setBrew(database, 'war', RESOLVES_AT);
    expect(getBrewery()).toBeNull();
  });

  test('is ignored once it is destroyed', async () => {
    using database = await prepareTestDatabase();
    const { home, getBrewery } = setup(database);

    setBrew(database, 'war');
    expect(getBrewery()).toBeNull();

    setTestBuildingLevel(database, home.id, 'BREWERY', 0);
    expect(getBrewery()).toBeNull();
  });
});
