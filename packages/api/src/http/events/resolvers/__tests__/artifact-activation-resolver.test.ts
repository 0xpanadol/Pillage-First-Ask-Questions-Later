import { describe, expect, test } from 'vitest';
import { z } from 'zod';
import {
  createTestVillage,
  getTestVillage,
  prepareTestDatabase,
  setTestBuildingLevel,
} from '@pillage-first/api/testing';
import { PLAYER_ID } from '@pillage-first/game-assets/player';
import { getItemByName } from '@pillage-first/game-assets/utils/items';
import { createArtifactActivationEventMock } from '@pillage-first/mocks/event';
import type { ArtifactId } from '@pillage-first/types/models/hero-item';
import type { DbFacade } from '@pillage-first/utils/facades/database';
import {
  getArtifactEffects,
  getItemId,
  getOwnedAmount,
  giveItem,
  TREASURY_FIELD_ID,
} from '../../../../utils/__tests__/artifact-helpers';
import { getCreationRules } from '../../../../utils/__tests__/event-resolver-helpers';
import { getTreasuryArtifacts } from '../../../../utils/artifacts';
import { createEvents } from '../../../../utils/create-event';
import { resolveEvent } from '../../resolve-event';

const artifact: ArtifactId = 'COMMON_ARTIFACT_TROOP_TRAINING_REDUCTION';

const setTreasuryLevel = (
  database: DbFacade,
  villageId: number,
  level: number,
) => {
  setTestBuildingLevel(
    database,
    villageId,
    'TREASURY',
    level,
    TREASURY_FIELD_ID,
  );
};

const validate = (database: DbFacade, villageId: number, itemId: number) => {
  return getCreationRules(
    database,
    createArtifactActivationEventMock({ villageId, itemId }),
  ).validate(Date.now());
};

const place = (database: DbFacade, villageId: number, name: ArtifactId) => {
  createEvents<'artifactActivation'>(database, {
    type: 'artifactActivation',
    villageId,
    itemId: getItemId(name),
    startsAt: 1000,
  });
};

describe('creation validation', () => {
  test('only accepts artifacts the hero owns', async () => {
    using database = await prepareTestDatabase();
    const { id } = getTestVillage(database);

    setTreasuryLevel(database, id, 20);
    giveItem(database, 'HEALING_POTION');

    expect(validate(database, id, getItemId(artifact))).toStrictEqual([
      'Not enough items in inventory',
    ]);
    expect(validate(database, id, 123_456)).toStrictEqual([
      'Not enough items in inventory',
    ]);
    expect(validate(database, id, getItemId('HEALING_POTION'))).toStrictEqual([
      'Only artifacts can be placed in a Treasury',
    ]);
  });

  test.each([
    ['COMMON_ARTIFACT_UNIT_SPEED', 10],
    ['UNCOMMON_ARTIFACT_UNIT_SPEED', 15],
    ['RARE_ARTIFACT_UNIT_SPEED', 20],
  ] as const)('needs a Treasury fit for %s', async (name, level) => {
    using database = await prepareTestDatabase();
    const { id } = getTestVillage(database);

    giveItem(database, name);

    expect(validate(database, id, getItemByName(name).id)).toStrictEqual([
      `Treasury level ${level} is required`,
    ]);

    setTreasuryLevel(database, id, level - 1);
    expect(validate(database, id, getItemByName(name).id)).toHaveLength(1);

    setTreasuryLevel(database, id, level);
    expect(validate(database, id, getItemByName(name).id)).toStrictEqual([]);
  });

  test('allows one artifact per village', async () => {
    using database = await prepareTestDatabase();
    const home = getTestVillage(database);
    const outpost = createTestVillage(database, 'Outpost');

    for (const { id } of [home, outpost]) {
      setTreasuryLevel(database, id, 10);
    }

    giveItem(database, artifact, 3);
    place(database, home.id, artifact);

    expect(() => place(database, home.id, artifact)).toThrow(
      'Treasury already holds an artifact',
    );

    place(database, outpost.id, artifact);

    expect(getOwnedAmount(database, artifact)).toBe(1);
    expect(getTreasuryArtifacts(database, PLAYER_ID)).toHaveLength(2);
  });
});

describe('event duration', () => {
  test('takes a day, divided by the server speed', async () => {
    using database = await prepareTestDatabase();
    const event = createArtifactActivationEventMock();

    expect(getCreationRules(database, event).duration(0)).toBe(86_400_000);

    database.exec({ sql: 'UPDATE servers SET speed = 10;' });
    expect(getCreationRules(database, event).duration(0)).toBe(8_640_000);
  });
});

describe('activation', () => {
  test('only has an effect once it is finished', async () => {
    using database = await prepareTestDatabase();
    const { id: villageId, tileId } = getTestVillage(database);
    const itemId = getItemId(artifact);

    setTreasuryLevel(database, villageId, 10);
    giveItem(database, artifact);
    place(database, villageId, artifact);

    expect(getOwnedAmount(database, artifact)).toBe(0);
    expect(getArtifactEffects(database, tileId)).toStrictEqual([]);
    expect(getTreasuryArtifacts(database, PLAYER_ID)).toStrictEqual([
      { itemId, villageId, activatesAt: 1000 + 86_400_000 },
    ]);

    const eventId = database.selectValue({
      sql: "SELECT id FROM events WHERE type = 'artifactActivation';",
      schema: z.number(),
    })!;

    resolveEvent(database, eventId);

    expect(getTreasuryArtifacts(database, PLAYER_ID)).toStrictEqual([
      { itemId, villageId, activatesAt: null },
    ]);

    const effects = getArtifactEffects(database, tileId);

    expect(effects).toHaveLength(7);
    expect(effects).toContainEqual({
      effect: 'barracksTrainingDuration',
      value: 0.9,
      type: 'bonus',
      itemId,
    });
  });
});
