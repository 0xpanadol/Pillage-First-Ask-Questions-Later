import { describe, expect, test } from 'vitest';
import { z } from 'zod';
import { prepareTestDatabase } from '@pillage-first/api/testing';
import type { DbFacade } from '@pillage-first/utils/facades/database';
import { encodeAppVersionToDatabaseUserVersion } from '@pillage-first/utils/version';
import { upgradeDb } from '../upgrade-db';

const selectTableDefinitionQuery =
  "SELECT sql FROM sqlite_schema WHERE type = 'table' AND name = $table;";
const selectTableTriggersQuery =
  "SELECT name FROM sqlite_schema WHERE type = 'trigger' AND tbl_name = $table ORDER BY name;";

const getTableState = (database: DbFacade, table: string) => {
  return {
    definition: database.selectValue({
      sql: selectTableDefinitionQuery,
      bind: { $table: table },
      schema: z.string(),
    }),
    triggers: database.selectValues({
      sql: selectTableTriggersQuery,
      bind: { $table: table },
      schema: z.string(),
    }),
  };
};

describe(upgradeDb, () => {
  test('0.4.93 allows boots to be equipped and keeps equipped items', async () => {
    using database = await prepareTestDatabase();
    const expectedState = getTableState(database, 'hero_equipped_items');

    database.execMulti({
      sql: `
        DROP TABLE village_ownership_history;
        DROP TABLE hero_equipped_items;
        CREATE TABLE hero_equipped_items
        (
          hero_id INTEGER NOT NULL,
          slot TEXT NOT NULL CHECK (
            slot IN ('head', 'torso', 'legs', 'right-hand', 'left-hand', 'horse', 'consumable')
          ),
          item_id INTEGER NOT NULL,
          amount INTEGER DEFAULT 1,

          PRIMARY KEY (hero_id, slot),

          FOREIGN KEY (hero_id) REFERENCES heroes (id) ON DELETE CASCADE
        ) STRICT, WITHOUT ROWID;
        INSERT INTO hero_equipped_items (hero_id, slot, item_id, amount)
        SELECT id, 'horse', 1011, NULL FROM heroes;
      `,
    });

    upgradeDb(database, encodeAppVersionToDatabaseUserVersion('0.4.92'));

    expect(getTableState(database, 'hero_equipped_items')).toEqual(
      expectedState,
    );

    database.exec({
      sql: "INSERT INTO hero_equipped_items (hero_id, slot, item_id) SELECT id, 'boots', 104001 FROM heroes;",
    });

    expect(
      database.selectObjects({
        sql: 'SELECT slot, amount FROM hero_equipped_items ORDER BY slot;',
        schema: z.strictObject({ slot: z.string(), amount: z.number() }),
      }),
    ).toEqual([
      { slot: 'boots', amount: 1 },
      { slot: 'horse', amount: 1 },
    ]);
  });

  test('0.4.95 adds the ownership history of villages', async () => {
    using database = await prepareTestDatabase();
    const expectedState = getTableState(database, 'village_ownership_history');

    database.execMulti({ sql: 'DROP TABLE village_ownership_history;' });

    upgradeDb(database, encodeAppVersionToDatabaseUserVersion('0.4.94'));

    expect(getTableState(database, 'village_ownership_history')).toEqual(
      expectedState,
    );
  });
});
