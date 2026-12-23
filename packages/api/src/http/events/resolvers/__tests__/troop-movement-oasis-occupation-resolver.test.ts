import { describe, expect, test } from 'vitest';
import { z } from 'zod';
import {
  getTestVillage,
  prepareTestDatabase,
  setTestBuildingLevel,
} from '@pillage-first/api/testing';
import { createTroopMovementOasisOccupationEventMock } from '@pillage-first/mocks/event';
import type { DbFacade } from '@pillage-first/utils/facades/database';
import { getCreationRules } from '../../../../utils/__tests__/event-resolver-helpers';
import { occupyOasisForVillage } from '../../../../utils/oasis';

type Distance = 'within reach' | 'too far away';

const setupOccupation = (database: DbFacade) => {
  const village = getTestVillage(database);

  database.exec({
    sql: 'UPDATE oasis SET village_id = NULL WHERE village_id = $village_id;',
    bind: { $village_id: village.id },
  });
  setTestBuildingLevel(database, village.id, 'HEROS_MANSION', 10);

  return village;
};

const getOasisTileId = (
  database: DbFacade,
  villageTileId: number,
  distance: Distance,
) => {
  return database.selectValue({
    sql: `
      SELECT o.tile_id
      FROM
        oasis o
          JOIN tiles t ON t.id = o.tile_id
          JOIN tiles vt ON vt.id = $tile_id
      WHERE
        o.village_id IS NULL
        AND (MAX(ABS(t.x - vt.x), ABS(t.y - vt.y)) <= 3) = $is_within_reach
      ORDER BY
        o.tile_id
      LIMIT 1;
    `,
    bind: {
      $tile_id: villageTileId,
      $is_within_reach: Number(distance === 'within reach'),
    },
    schema: z.number(),
  })!;
};

const getErrors = (
  database: DbFacade,
  { id, tileId }: { id: number; tileId: number },
  targetTileId: number,
  overrides: Parameters<
    typeof createTroopMovementOasisOccupationEventMock
  >[0] = {},
) => {
  return getCreationRules(
    database,
    createTroopMovementOasisOccupationEventMock({
      villageId: id,
      originTileId: tileId,
      targetTileId,
      troops: { HERO: 1 },
      ...overrides,
    }),
  ).validate(Date.now());
};

describe('occupying an oasis', () => {
  test('needs a hero, a free slot and an oasis within reach', async () => {
    using database = await prepareTestDatabase();
    const village = setupOccupation(database);
    const oasisTileId = getOasisTileId(
      database,
      village.tileId,
      'within reach',
    );

    expect(getErrors(database, village, oasisTileId)).toStrictEqual([]);

    expect(
      getErrors(database, village, oasisTileId, { troops: { LEGIONNAIRE: 1 } }),
    ).toStrictEqual(['Hero must be present in selected troops']);

    expect(
      getErrors(
        database,
        village,
        getOasisTileId(database, village.tileId, 'too far away'),
      ),
    ).toStrictEqual(['Oasis is too far away from the village']);

    setTestBuildingLevel(database, village.id, 'HEROS_MANSION', 9);

    expect(getErrors(database, village, oasisTileId)).toStrictEqual([
      'No free oasis occupation slots available',
    ]);
  });

  test('needs more slots with every occupied oasis', async () => {
    using database = await prepareTestDatabase();
    const village = setupOccupation(database);
    const occupiedTileId = getOasisTileId(
      database,
      village.tileId,
      'too far away',
    );
    const oasisTileId = getOasisTileId(
      database,
      village.tileId,
      'within reach',
    );

    occupyOasisForVillage(database, village.id, occupiedTileId, Date.now());

    expect(getErrors(database, village, oasisTileId)).toStrictEqual([
      'No free oasis occupation slots available',
    ]);

    setTestBuildingLevel(database, village.id, 'HEROS_MANSION', 15);

    expect(getErrors(database, village, oasisTileId)).toStrictEqual([]);
  });

  test('is only possible for oases of others', async () => {
    using database = await prepareTestDatabase();
    const village = setupOccupation(database);
    const oasisTileId = getOasisTileId(
      database,
      village.tileId,
      'within reach',
    );

    setTestBuildingLevel(database, village.id, 'HEROS_MANSION', 20);

    expect(getErrors(database, village, village.tileId)).toContain(
      'Target must be an oasis',
    );

    occupyOasisForVillage(database, village.id, oasisTileId, Date.now());

    expect(getErrors(database, village, oasisTileId)).toStrictEqual([
      'Own villages and oases cannot be attacked',
    ]);
  });

  test('leaves no room for capturing its animals', async () => {
    using database = await prepareTestDatabase();
    const village = setupOccupation(database);

    expect(
      getErrors(
        database,
        village,
        getOasisTileId(database, village.tileId, 'within reach'),
        { heroOasisAnimalAction: 'capture' },
      ),
    ).toStrictEqual(['Animals have to be defeated to occupy an oasis']);
  });
});
