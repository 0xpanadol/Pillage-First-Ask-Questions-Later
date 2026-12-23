import { describe, expect, test } from 'vitest';
import { z } from 'zod';
import {
  getTestVillage,
  prepareTestDatabase,
  setTestIdleTroops,
} from '@pillage-first/api/testing';
import { PLAYER_ID } from '@pillage-first/game-assets/player';
import { ANIMAL_CAGE_ITEM_ID } from '@pillage-first/game-assets/utils/hunters-lodge';
import {
  createTroopMovementAttackEventMock,
  createTroopMovementReturnEventMock,
} from '@pillage-first/mocks/event';
import type { GameEvent } from '@pillage-first/types/models/game-event';
import { getTroopAmount } from '@pillage-first/types/models/troop';
import type { DbFacade } from '@pillage-first/utils/facades/database';
import { getEventResolver } from '../../http/events/resolver-registry';
import { recordCapturedAnimals } from '../animal-capture';
import { createEvents } from '../create-event';
import { addHeroInventoryItem, getHeroIdByPlayerId } from '../hero';
import { equipItem, getEquippedHeroItem } from '../hero-items';
import { occupyOasisForVillage } from '../oasis';
import {
  attack,
  getBattle,
  getHero,
  getReports,
  getReturnMovement,
  getTroops,
  getUnoccupiedOasisTileId,
  RESOLVES_AT,
  raid,
  setHero,
  setupVillages,
} from './battle-helpers';
import { getCreationRules } from './event-resolver-helpers';

const HERO = { HERO: 1 };
const capture = { heroOasisAnimalAction: 'capture' } as const;

const equipCages = (database: DbFacade, amount: number) => {
  const heroId = getHeroIdByPlayerId(database, PLAYER_ID);

  addHeroInventoryItem(database, heroId, ANIMAL_CAGE_ITEM_ID, amount);
  equipItem(database, PLAYER_ID, ANIMAL_CAGE_ITEM_ID, amount);
};

const getEquippedCages = (database: DbFacade) => {
  return getEquippedHeroItem(
    database,
    getHeroIdByPlayerId(database, PLAYER_ID),
    'consumable',
  );
};

const getCaptureHistory = (database: DbFacade) => {
  return Object.fromEntries(
    database
      .selectObjects({
        sql: `
          SELECT ui.unit, hch.amount
          FROM hunting_capture_history hch JOIN unit_ids ui ON ui.id = hch.unit_id
          WHERE hch.player_id = $player_id;
        `,
        bind: { $player_id: PLAYER_ID },
        schema: z.strictObject({ unit: z.string(), amount: z.number() }),
      })
      .map(({ unit, amount }) => [unit, amount]),
  );
};

const hasRepopulationEvent = (database: DbFacade) => {
  return database.selectValue({
    sql: "SELECT EXISTS (SELECT 1 FROM events WHERE type = 'oasisRepopulation');",
    schema: z.number(),
  });
};

const setupOasis = (database: DbFacade, cageAmount: number) => {
  const { player, npc } = setupVillages(database);
  const oasisTileId = getUnoccupiedOasisTileId(database);

  database.exec({
    sql: 'DELETE FROM troops WHERE tile_id = $tile_id;',
    bind: { $tile_id: oasisTileId },
  });
  setTestIdleTroops(database, 'RAT', 6, oasisTileId);
  setTestIdleTroops(database, 'BEAR', 2, oasisTileId);
  setHero(database, { health: 40, experience: 10, attackPower: 100 });
  equipCages(database, cageAmount);

  return { player, npc, oasisTileId };
};

describe('capturing animals', () => {
  test('puts every animal in a cage if there are enough of them', async () => {
    using database = await prepareTestDatabase();
    const { player, oasisTileId } = setupOasis(database, 10);

    const result = attack(database, player, oasisTileId, HERO, capture);

    expect(getTroops(database, oasisTileId)).toStrictEqual({});
    expect(getEquippedCages(database)).toStrictEqual({
      itemId: ANIMAL_CAGE_ITEM_ID,
      amount: 2,
    });
    expect(getCaptureHistory(database)).toStrictEqual({ RAT: 6, BEAR: 2 });
    expect(hasRepopulationEvent(database)).toBe(1);
    expect(getReturnMovement(database)).toMatchObject({
      troops: HERO,
      capturedAnimals: { RAT: 6, BEAR: 2 },
      originTileId: oasisTileId,
      targetTileId: player.tileId,
    });
    expect(result.affectedTileIds).toStrictEqual([player.tileId, oasisTileId]);
  });

  test('leaves the rest behind if there are not enough cages', async () => {
    using database = await prepareTestDatabase();
    const { player, oasisTileId } = setupOasis(database, 3);

    raid(database, player, oasisTileId, HERO, capture);

    const { capturedAnimals = {} } = getReturnMovement(database)!;

    expect(getTroopAmount(capturedAnimals)).toBe(3);
    expect(getTroopAmount(getTroops(database, oasisTileId))).toBe(5);
    expect(getCaptureHistory(database)).toStrictEqual(capturedAnimals);
    expect(getEquippedCages(database)).toBeUndefined();
    expect(hasRepopulationEvent(database)).toBe(0);
  });

  test('is a peaceful affair', async () => {
    using database = await prepareTestDatabase();
    const { player, oasisTileId } = setupOasis(database, 10);

    attack(database, player, oasisTileId, HERO, capture);

    const [{ id, outcome }] = getReports(database);

    expect(outcome).toBe('attackerNoLoss');
    expect(getHero(database)).toMatchObject({ health: 40, experience: 10 });
    expect(getBattle(database, id)).toMatchObject({
      attacker: {
        troops: {
          units: [{ unitId: 'HERO', amountBefore: 1, amountAfter: 1 }],
          hero: {
            healthBefore: 40,
            healthAfter: 40,
            experienceGained: 0,
            consumables: [{ itemId: ANIMAL_CAGE_ITEM_ID, amount: 8 }],
          },
        },
      },
      defender: {
        troops: {
          tribe: 'nature',
          units: expect.arrayContaining([
            expect.objectContaining({
              unitId: 'BEAR',
              amountBefore: 2,
              amountAfter: 0,
              amountImprisoned: 2,
            }),
          ]),
        },
      },
      outcome: {
        loot: [0, 0, 0, 0],
        capturedAnimals: expect.arrayContaining([
          { unitId: 'RAT', amount: 6 },
          { unitId: 'BEAR', amount: 2 },
        ]),
      },
    });
  });

  test('keeps the cages if the oasis is empty', async () => {
    using database = await prepareTestDatabase();
    const { player, oasisTileId } = setupOasis(database, 4);

    database.exec({
      sql: 'DELETE FROM troops WHERE tile_id = $tile_id;',
      bind: { $tile_id: oasisTileId },
    });
    attack(database, player, oasisTileId, HERO, capture);

    const [{ id }] = getReports(database);

    expect(getEquippedCages(database)?.amount).toBe(4);
    expect(getBattle(database, id).outcome.capturedAnimals).toStrictEqual([]);
    expect(getReturnMovement(database)?.troops).toStrictEqual(HERO);
  });

  test('turns the hero around if the oasis was occupied in the meantime', async () => {
    using database = await prepareTestDatabase();
    const { player, npc, oasisTileId } = setupOasis(database, 4);

    occupyOasisForVillage(database, npc.id, oasisTileId, RESOLVES_AT);
    attack(database, player, oasisTileId, HERO, capture);

    expect(getReports(database)).toStrictEqual([]);
    expect(getEquippedCages(database)?.amount).toBe(4);
    expect(getReturnMovement(database)?.troops).toStrictEqual(HERO);
  });

  test('brings the animals to the village as reinforcements', async () => {
    using database = await prepareTestDatabase();
    const { player, oasisTileId } = setupOasis(database, 10);
    const event = createTroopMovementReturnEventMock({
      villageId: player.id,
      originTileId: oasisTileId,
      targetTileId: player.tileId,
      originalMovementType: 'troopMovementAttack',
      troops: HERO,
      capturedAnimals: { RAT: 6, BEAR: 2 },
    });

    getEventResolver('troopMovementReturn').resolve(
      database,
      event,
      createEvents,
    );

    expect(getTroops(database, player.tileId)).toStrictEqual(HERO);
    expect(getTroops(database, player.tileId, oasisTileId)).toStrictEqual({
      RAT: 6,
      BEAR: 2,
    });
  });
});

describe('capture validation', () => {
  const getErrors = (
    database: DbFacade,
    overrides: Partial<GameEvent<'troopMovementAttack'>>,
  ) => {
    const { id, tileId } = getTestVillage(database);

    return getCreationRules(
      database,
      createTroopMovementAttackEventMock({
        villageId: id,
        originTileId: tileId,
        troops: HERO,
        ...capture,
        ...overrides,
      }),
    ).validate(Date.now());
  };

  test('accepts a hero with cages', async () => {
    using database = await prepareTestDatabase();
    const { oasisTileId } = setupOasis(database, 1);

    expect(getErrors(database, { targetTileId: oasisTileId })).toStrictEqual(
      [],
    );
  });

  test('needs a hero without troops, an unoccupied oasis and cages', async () => {
    using database = await prepareTestDatabase();
    const { npc } = setupVillages(database);

    expect(
      getErrors(database, {
        targetTileId: npc.tileId,
        troops: { ...HERO, LEGIONNAIRE: 1 },
      }),
    ).toStrictEqual([
      'Only a hero without troops can capture animals',
      'Animals can only be captured in an unoccupied oasis',
      'Hero has no animal cages equipped',
    ]);
  });

  test('allows fighting without cages', async () => {
    using database = await prepareTestDatabase();
    setupVillages(database);

    expect(
      getErrors(database, {
        targetTileId: getUnoccupiedOasisTileId(database),
        troops: { LEGIONNAIRE: 1 },
        heroOasisAnimalAction: 'battle',
      }),
    ).toStrictEqual([]);
  });
});

describe(recordCapturedAnimals, () => {
  test('completes capture quests of the captured animals', async () => {
    using database = await prepareTestDatabase();

    recordCapturedAnimals(database, { RAT: 1 }, PLAYER_ID, RESOLVES_AT);
    recordCapturedAnimals(database, { RAT: 500 }, PLAYER_ID, RESOLVES_AT);

    const completedQuestIds = database.selectValues({
      sql: "SELECT quest_id FROM quests WHERE completed_at IS NOT NULL AND quest_id LIKE 'captureAnimalCountById-%';",
      schema: z.string(),
    });

    expect(getCaptureHistory(database)).toStrictEqual({ RAT: 501 });
    expect(completedQuestIds.length).toBeGreaterThan(0);
    expect(
      completedQuestIds.every((id) =>
        id.startsWith('captureAnimalCountById-RAT-'),
      ),
    ).toBe(true);
  });
});
