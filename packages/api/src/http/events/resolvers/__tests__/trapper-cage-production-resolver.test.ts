import { describe, expect, test } from 'vitest';
import {
  createTestVillage,
  prepareTestDatabase,
  setTestBuildingLevel,
  setTestDeveloperSetting,
} from '@pillage-first/api/testing';
import {
  TRAPPER_CAGE_BASE_DURATION,
  TRAPPER_CAGE_COST,
} from '@pillage-first/game-assets/utils/trapper';
import { createTrapperCageProductionEventMock } from '@pillage-first/mocks/event';
import type { DbFacade } from '@pillage-first/utils/facades/database';
import {
  getCreationRules,
  getDatabaseChangeCount,
} from '../../../../utils/__tests__/event-resolver-helpers';
import { createEvents } from '../../../../utils/create-event';
import {
  changeTrapperCageAmount,
  getTrapperCageStats,
} from '../../../../utils/trapper';
import { trapperCageProductionResolver } from '../trapper-cage-production-resolver';

describe('creation validation', () => {
  test('allows filling the last cage slots at a level one Trapper', async () => {
    using database = await prepareTestDatabase();

    const { id: villageId } = createTestVillage(database, 'Trapper village');
    setTestBuildingLevel(database, villageId, 'TRAPPER', 1);
    setTestDeveloperSetting(database, 'is_free_unit_training_enabled', 1);
    createEvents<'trapperCageProduction'>(database, {
      type: 'trapperCageProduction',
      batchId: 'queued-cages',
      villageId,
      amount: 8,
    });

    const event = createTrapperCageProductionEventMock({
      villageId,
      amount: 2,
    });

    expect(
      getCreationRules(database, event).validate(Date.now()),
    ).toStrictEqual([]);
  });

  test('rejects one cage over capacity without changing the queue or resources', async () => {
    using database = await prepareTestDatabase();

    const { id: villageId } = createTestVillage(database, 'Trapper village');
    setTestBuildingLevel(database, villageId, 'TRAPPER', 1);
    const before = getDatabaseChangeCount(database);

    expect(() =>
      createEvents<'trapperCageProduction'>(database, {
        type: 'trapperCageProduction',
        villageId,
        amount: 11,
        batchId: 'excess-cages',
      }),
    ).toThrow('Trapper cage capacity exceeded');
    expect(getDatabaseChangeCount(database)).toBe(before);
  });

  test('rejects trapper cage production without a Trapper', async () => {
    using database = await prepareTestDatabase();

    const { id: villageId } = createTestVillage(
      database,
      'Village without a Trapper',
    );
    const event = createTrapperCageProductionEventMock({
      villageId,
      amount: 1,
    });

    expect(
      getCreationRules(database, event).validate(Date.now()),
    ).toStrictEqual(['Trapper does not exist']);
  });
});

describe('creation cost', () => {
  test('trapperCageProduction - should return zero cost if free unit training enabled', async () => {
    using database = await prepareTestDatabase();

    setTestDeveloperSetting(database, 'is_free_unit_training_enabled', 1);

    const event = createTrapperCageProductionEventMock({
      amount: 2,
    });

    expect(getCreationRules(database, event).cost()).toStrictEqual([
      0, 0, 0, 0,
    ]);
  });

  test('trapperCageProduction - should return cost for the full cage batch', async () => {
    using database = await prepareTestDatabase();

    const event = createTrapperCageProductionEventMock({
      amount: 2,
    });

    expect(getCreationRules(database, event).cost()).toStrictEqual(
      TRAPPER_CAGE_COST.map((cost) => cost * 2),
    );
  });
});

describe('event duration', () => {
  test('trapperCageProduction - should return 0 if instant unit training enabled', async () => {
    using database = await prepareTestDatabase();

    setTestDeveloperSetting(database, 'is_instant_unit_training_enabled', 1);

    const event = createTrapperCageProductionEventMock({
      amount: 3,
    });

    expect(getCreationRules(database, event).duration(Date.now())).toBe(0);
  });

  test('trapperCageProduction - should return per-cage duration based on server speed', async () => {
    using database = await prepareTestDatabase();

    database.exec({
      sql: 'UPDATE servers SET speed = $speed',
      bind: { $speed: 2 },
    });

    const event = createTrapperCageProductionEventMock({
      amount: 3,
    });

    expect(getCreationRules(database, event).duration(Date.now())).toBe(
      TRAPPER_CAGE_BASE_DURATION / 2,
    );
  });
});

describe('resolution', () => {
  const resolveProduction = (database: DbFacade, villageId: number) => {
    trapperCageProductionResolver.resolve(
      database,
      createTrapperCageProductionEventMock({
        id: 1,
        villageId,
        amount: 4,
        startsAt: 1000,
        duration: 1000,
      }),
      createEvents,
    );
  };

  test('creates one free cage per event', async () => {
    using database = await prepareTestDatabase();

    const { id: villageId } = createTestVillage(database, 'Trapper village');
    setTestBuildingLevel(database, villageId, 'TRAPPER', 1);

    resolveProduction(database, villageId);
    resolveProduction(database, villageId);

    expect(getTrapperCageStats(database, villageId)).toStrictEqual({
      total: 2,
      free: 2,
      occupied: 0,
    });
  });

  test('does not fill a Trapper beyond its capacity', async () => {
    using database = await prepareTestDatabase();

    const { id: villageId } = createTestVillage(database, 'Trapper village');
    setTestBuildingLevel(database, villageId, 'TRAPPER', 1);
    changeTrapperCageAmount(database, villageId, 10);

    resolveProduction(database, villageId);

    expect(getTrapperCageStats(database, villageId).total).toBe(10);
  });

  test('has no effect once the Trapper is gone', async () => {
    using database = await prepareTestDatabase();

    const { id: villageId } = createTestVillage(database, 'Trapper village');

    resolveProduction(database, villageId);

    expect(getTrapperCageStats(database, villageId).total).toBe(0);
  });
});
