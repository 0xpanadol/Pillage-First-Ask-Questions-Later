import { describe, expect, test } from 'vitest';
import { z } from 'zod';
import {
  getTestVillage,
  prepareTestDatabase,
  removeTestTroops,
  setTestBuildingLevel,
} from '@pillage-first/api/testing';
import {
  NPC_RECOVERY_INTERVAL,
  NPC_RECOVERY_RATE,
} from '@pillage-first/game-assets/npc';
import { PLAYER_ID } from '@pillage-first/game-assets/player';
import { calculateTrapperCapacity } from '@pillage-first/game-assets/utils/trapper';
import { getUnitDefinition } from '@pillage-first/game-assets/utils/units';
import { createTroopMovementRaidEventMock } from '@pillage-first/mocks/event';
import type { BuildingField } from '@pillage-first/types/models/building-field';
import {
  type TroopAmounts,
  troopEntries,
} from '@pillage-first/types/models/troop';
import type { DbFacade } from '@pillage-first/utils/facades/database';
import { resolveEvent } from '../../http/events/resolve-event';
import { createEvents } from '../create-event';
import { getHomeTroops } from '../npc-army';
import { recoverNpcVillage, scheduleNpcRecovery } from '../npc-recovery';
import { changeTrapperCageAmount, getTrapperCageStats } from '../trapper';
import { addTroops } from '../troops';
import { attack, getTroopUpkeep, setTroopUpkeep } from './battle-helpers';
import { insertEventFixture } from './event-resolver-helpers';
import { getEvents, NOW, setHomeTroops } from './npc-helpers';

const setupNpcVillage = (database: DbFacade) => {
  const village = database.selectObject({
    sql: `
      SELECT v.id, v.tile_id AS tileId
      FROM villages v JOIN players p ON p.id = v.player_id
      WHERE
        v.player_id <> $player_id
        AND p.tribe_id = (SELECT id FROM tribe_ids WHERE tribe = 'gauls')
      ORDER BY v.id
      LIMIT 1;
    `,
    bind: { $player_id: PLAYER_ID },
    schema: z.strictObject({ id: z.number(), tileId: z.number() }),
  })!;

  setTroopUpkeep(database, village.tileId, 0);

  return { ...village, garrison: getHomeTroops(database, village.tileId) };
};

const getShare = (
  troops: TroopAmounts,
  getAmount: (amount: number) => number,
) => {
  return Object.fromEntries(
    troopEntries(troops).map(([unitId, amount]) => [unitId, getAmount(amount)]),
  );
};

const getRecruits = (garrison: TroopAmounts) => {
  return getShare(garrison, (amount) => Math.ceil(amount * NPC_RECOVERY_RATE));
};

const getBuildingLevels = (database: DbFacade, villageId: number) => {
  return new Map(
    database
      .selectObjects({
        sql: 'SELECT field_id AS fieldId, level FROM building_fields WHERE village_id = $village_id;',
        bind: { $village_id: villageId },
        schema: z.strictObject({ fieldId: z.number(), level: z.number() }),
      })
      .map(({ fieldId, level }) => [fieldId, level]),
  );
};

const setLevel = (
  database: DbFacade,
  villageId: number,
  fieldId: BuildingField['id'],
  level: number,
) => {
  database.exec({
    sql: `
      UPDATE building_fields SET level = $level
      WHERE village_id = $village_id AND field_id = $field_id;
    `,
    bind: { $level: level, $village_id: villageId, $field_id: fieldId },
  });
};

describe(recoverNpcVillage, () => {
  test('leaves a village alone that has not lost anything', async () => {
    using database = await prepareTestDatabase();
    const { id, tileId, garrison } = setupNpcVillage(database);
    const levels = getBuildingLevels(database, id);

    expect(recoverNpcVillage(database, id, NOW)).toStrictEqual({
      isRecovered: true,
    });
    expect(getHomeTroops(database, tileId)).toStrictEqual(garrison);
    expect(getBuildingLevels(database, id)).toStrictEqual(levels);
  });

  test('recruits a part of the garrison, which has to be fed', async () => {
    using database = await prepareTestDatabase();
    const { id, tileId, garrison } = setupNpcVillage(database);
    const recruits = getRecruits(garrison);

    removeTestTroops(database, tileId);

    expect(recoverNpcVillage(database, id, NOW).isRecovered).toBe(false);
    expect(getHomeTroops(database, tileId)).toStrictEqual(recruits);

    let wheatConsumption = 0;

    for (const [unitId, amount] of troopEntries(recruits)) {
      wheatConsumption +=
        getUnitDefinition(unitId).unitWheatConsumption * amount;
    }

    expect(getTroopUpkeep(database, tileId)).toBe(wheatConsumption);
  });

  test('stops once everyone is replaced', async () => {
    using database = await prepareTestDatabase();
    const { id, tileId, garrison } = setupNpcVillage(database);
    let recoveries = 1;

    removeTestTroops(database, tileId);

    while (!recoverNpcVillage(database, id, NOW).isRecovered) {
      recoveries += 1;
    }

    expect(recoveries).toBeLessThanOrEqual(1 / NPC_RECOVERY_RATE);
    expect(getHomeTroops(database, tileId)).toStrictEqual(garrison);
  });

  test('does not replace troops that are only away', async () => {
    using database = await prepareTestDatabase();
    const home = getTestVillage(database);
    const { id, tileId, garrison } = setupNpcVillage(database);
    const stationed = getShare(garrison, (amount) => Math.floor(amount / 2));
    const captured = getShare(garrison, (amount) => Math.floor(amount / 4));
    const travelling = getShare(garrison, (amount) => {
      return amount - Math.floor(amount / 2) - Math.floor(amount / 4);
    });

    removeTestTroops(database, tileId);
    addTroops(database, home.tileId, tileId, stationed);

    for (const [unitId, amount] of troopEntries(captured)) {
      database.exec({
        sql: `
          INSERT INTO trapped_troops (village_id, source_tile_id, unit_id, amount)
          SELECT $village_id, $source_tile_id, id, $amount FROM unit_ids WHERE unit = $unit;
        `,
        bind: {
          $village_id: home.id,
          $source_tile_id: tileId,
          $unit: unitId,
          $amount: amount,
        },
      });
    }

    insertEventFixture(
      database,
      createTroopMovementRaidEventMock({
        villageId: id,
        originTileId: tileId,
        targetTileId: home.tileId,
        troops: travelling,
      }),
    );

    expect(recoverNpcVillage(database, id, NOW).isRecovered).toBe(true);
    expect(getHomeTroops(database, tileId)).toStrictEqual({});
  });

  test('rebuilds what was damaged the most, one level at a time', async () => {
    using database = await prepareTestDatabase();
    const { id } = setupNpcVillage(database);
    const levels = getBuildingLevels(database, id);
    const [first, second, third, fourth] = [...levels.entries()]
      .filter(([, level]) => level >= 2)
      .map(([fieldId]) => fieldId);

    // Nothing but an empty building site is left of the first building.
    database.exec({
      sql: 'DELETE FROM building_fields WHERE village_id = $village_id AND field_id = $field_id;',
      bind: { $village_id: id, $field_id: first },
    });

    for (const fieldId of [second, third]) {
      setLevel(database, id, fieldId, levels.get(fieldId)! - 2);
    }

    setLevel(database, id, fourth, levels.get(fourth)! - 1);

    expect(recoverNpcVillage(database, id, NOW).isRecovered).toBe(false);

    const recoveredLevels = getBuildingLevels(database, id);

    expect(recoveredLevels.get(first)).toBe(1);
    expect(recoveredLevels.get(second)).toBe(levels.get(second)! - 1);
    expect(recoveredLevels.get(third)).toBe(levels.get(third)! - 1);
    expect(recoveredLevels.get(fourth)).toBe(levels.get(fourth)! - 1);

    while (!recoverNpcVillage(database, id, NOW).isRecovered) {
      // Every recovery brings the village closer to what it used to be.
    }

    expect(getBuildingLevels(database, id)).toStrictEqual(
      new Map([...levels.entries()]),
    );
  });

  test('replaces cages up to the capacity of the trapper', async () => {
    using database = await prepareTestDatabase();
    const { id } = setupNpcVillage(database);

    setTestBuildingLevel(database, id, 'TRAPPER', 10);

    const capacity = calculateTrapperCapacity(10);

    changeTrapperCageAmount(
      database,
      id,
      -getTrapperCageStats(database, id).total,
    );

    expect(recoverNpcVillage(database, id, NOW).isRecovered).toBe(false);
    expect(getTrapperCageStats(database, id).total).toBe(
      Math.ceil(capacity * NPC_RECOVERY_RATE),
    );

    while (!recoverNpcVillage(database, id, NOW).isRecovered) {
      // Keep going until every cage is back.
    }

    expect(getTrapperCageStats(database, id).total).toBe(capacity);
  });

  test('never touches a village of the player', async () => {
    using database = await prepareTestDatabase();
    const { id, tileId } = setupNpcVillage(database);

    removeTestTroops(database, tileId);
    database.exec({
      sql: 'UPDATE villages SET player_id = $player_id WHERE id = $village_id;',
      bind: { $player_id: PLAYER_ID, $village_id: id },
    });

    expect(recoverNpcVillage(database, id, NOW).isRecovered).toBe(true);
    expect(getHomeTroops(database, tileId)).toStrictEqual({});
  });
});

describe(scheduleNpcRecovery, () => {
  test('schedules a single recovery per NPC village', async () => {
    using database = await prepareTestDatabase();
    const home = getTestVillage(database);
    const { id } = setupNpcVillage(database);

    scheduleNpcRecovery(database, createEvents, [id, null, home.id, id], NOW);
    scheduleNpcRecovery(database, createEvents, [id], NOW + 1);

    expect(getEvents(database, 'npcRecovery')).toMatchObject([
      { villageId: id, startsAt: NOW, duration: NPC_RECOVERY_INTERVAL },
    ]);
  });

  test('continues until the village has recovered', async () => {
    using database = await prepareTestDatabase();
    const { id, tileId, garrison } = setupNpcVillage(database);

    removeTestTroops(database, tileId);
    scheduleNpcRecovery(database, createEvents, [id], NOW);

    let recoveries = 0;
    let [recovery] = getEvents(database, 'npcRecovery');

    while (recovery) {
      recoveries += 1;
      expect(recovery.resolvesAt).toBe(
        NOW + recoveries * NPC_RECOVERY_INTERVAL,
      );
      resolveEvent(database, recovery.id);
      [recovery] = getEvents(database, 'npcRecovery');
    }

    expect(recoveries).toBeGreaterThan(1);
    expect(getHomeTroops(database, tileId)).toStrictEqual(garrison);
  });

  test('starts after a battle with the player', async () => {
    using database = await prepareTestDatabase();
    const home = getTestVillage(database);
    const { id, tileId } = setupNpcVillage(database);

    setHomeTroops(database, home.tileId, { PHALANX: 1 });
    attack(database, home, tileId, { PHALANX: 1 });

    expect(getEvents(database, 'npcRecovery')).toMatchObject([
      { villageId: id },
    ]);
  });
});
