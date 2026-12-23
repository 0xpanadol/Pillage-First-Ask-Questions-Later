import { afterEach, describe, expect, test, vi } from 'vitest';
import { z } from 'zod';
import {
  prepareTestDatabase,
  setTestBuildingLevel,
  setTestIdleTroops,
  setTestPlayerTribe,
} from '@pillage-first/api/testing';
import {
  BEGINNERS_PROTECTION_DURATION,
  NPC_ACTIVITY_MAX_INTERVAL,
  NPC_RECOVERY_INTERVAL,
} from '@pillage-first/game-assets/npc';
import type { DbFacade } from '@pillage-first/utils/facades/database';
import { encodeAppVersionToDatabaseUserVersion } from '@pillage-first/utils/version';
import {
  getTroopUpkeep,
  NPC_ID,
  raid,
  setTroopUpkeep,
  setupVillages,
} from '../../../utils/__tests__/battle-helpers';
import { getEvents } from '../../../utils/__tests__/npc-helpers';
import { createBuildingPlaceholder } from '../../../utils/buildings';
import { getGameplaySettings } from '../../../utils/gameplay-settings';
import { occupyOasisForVillage } from '../../../utils/oasis';
import { insertScoutingReport } from '../../../utils/report';
import { createScoutingIntelligenceFixture } from '../../testing/seed-test-reports';
import { upgradeDb } from '../upgrade-db';

const selectTableDefinitionQuery =
  "SELECT sql FROM sqlite_schema WHERE type = 'table' AND name = $table;";
const selectTableTriggersQuery =
  "SELECT name FROM sqlite_schema WHERE type = 'trigger' AND tbl_name = $table ORDER BY name;";

// Tests start from the newest schema, so later changes are undone first.
const undoFarmListTroops = `
  DROP TABLE farm_list_tiles;
  CREATE TABLE farm_list_tiles (
    farm_list_id INTEGER NOT NULL REFERENCES farm_lists (id) ON DELETE CASCADE,
    tile_id INTEGER NOT NULL REFERENCES tiles (id),
    PRIMARY KEY (farm_list_id, tile_id)
  ) STRICT, WITHOUT ROWID;
  CREATE INDEX idx_farm_list_tiles_tile_id ON farm_list_tiles (tile_id);
`;
const undoWorldTime = `
  ${undoFarmListTroops}
  ALTER TABLE gameplay_settings DROP COLUMN paused_at;
  ALTER TABLE gameplay_settings DROP COLUMN are_attacks_while_away_enabled;
`;
const undoBreweryCelebrations = `
  ${undoWorldTime}
  DROP TABLE brewery_celebrations;
`;
const undoTradeOffers = `
  ${undoBreweryCelebrations}
  DROP TABLE trade_offers;
`;
const undoGameplaySettings = `
  ${undoTradeOffers}
  DROP TABLE gameplay_settings;
  DELETE FROM events WHERE type = 'npcActivity';
`;
const undoTrappedTroops = `
  ${undoGameplaySettings}
  DROP TABLE trapped_troops;
  DROP TABLE trapper_cages;
  CREATE TABLE trapper_cages
  (
    id INTEGER PRIMARY KEY,
    village_id INTEGER NOT NULL,
    unit_id INTEGER,

    FOREIGN KEY (village_id) REFERENCES villages (id)
      ON DELETE CASCADE
      ON UPDATE CASCADE,
    FOREIGN KEY (unit_id) REFERENCES unit_ids (id)
      ON DELETE SET NULL
      ON UPDATE CASCADE
  ) STRICT;
  CREATE INDEX idx_trapper_cages_village_id_unit_id ON trapper_cages (village_id, unit_id);
`;
const undoScoutedPlayers = `
  ${undoTrappedTroops}
  ALTER TABLE scouting_reports DROP COLUMN target_player_id;
`;

const getTableState = (database: DbFacade, table: string) => {
  return {
    // Adding and dropping columns doesn't keep the original formatting
    definition: database
      .selectValue({
        sql: selectTableDefinitionQuery,
        bind: { $table: table },
        schema: z.string(),
      })!
      .replaceAll(/\s+/g, ' ')
      .replaceAll(' )', ')'),
    triggers: database.selectValues({
      sql: selectTableTriggersQuery,
      bind: { $table: table },
      schema: z.string(),
    }),
  };
};

describe(upgradeDb, () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  test('0.4.93 allows boots to be equipped and keeps equipped items', async () => {
    using database = await prepareTestDatabase();
    const expectedState = getTableState(database, 'hero_equipped_items');

    database.execMulti({
      sql: `
        ${undoScoutedPlayers}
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

    database.execMulti({
      sql: `${undoScoutedPlayers} DROP TABLE village_ownership_history;`,
    });

    upgradeDb(database, encodeAppVersionToDatabaseUserVersion('0.4.94'));

    expect(getTableState(database, 'village_ownership_history')).toEqual(
      expectedState,
    );
  });

  test('0.4.97 remembers who was scouted', async () => {
    using database = await prepareTestDatabase();
    const expectedState = getTableState(database, 'scouting_reports');

    const { input, target } = createScoutingIntelligenceFixture(database);
    const oasisTileIds = database.selectValues({
      sql: 'SELECT DISTINCT tile_id FROM oasis WHERE village_id IS NULL AND bonus > 0 LIMIT 2;',
      schema: z.number(),
    });

    occupyOasisForVillage(database, target.id, oasisTileIds[0], 1000);

    for (const targetTileId of [input.targetTileId, ...oasisTileIds]) {
      insertScoutingReport(database, { ...input, targetTileId });
    }

    database.execMulti({ sql: undoScoutedPlayers });

    upgradeDb(database, encodeAppVersionToDatabaseUserVersion('0.4.96'));

    expect(getTableState(database, 'scouting_reports')).toEqual(expectedState);
    expect(
      database.selectValues({
        sql: 'SELECT target_player_id FROM scouting_reports ORDER BY id;',
        schema: z.number().nullable(),
      }),
    ).toStrictEqual([target.player_id, target.player_id, null]);
  });

  test('0.4.98 counts cages and makes room for prisoners', async () => {
    using database = await prepareTestDatabase();
    const expectedCages = getTableState(database, 'trapper_cages');
    const expectedTroops = getTableState(database, 'trapped_troops');

    database.execMulti({
      sql: `
        ${undoTrappedTroops}
        INSERT INTO trapper_cages (village_id) VALUES (1), (1), (1), (2);
      `,
    });

    upgradeDb(database, encodeAppVersionToDatabaseUserVersion('0.4.97'));

    expect(getTableState(database, 'trapper_cages')).toEqual(expectedCages);
    expect(getTableState(database, 'trapped_troops')).toEqual(expectedTroops);
    expect(
      database.selectObjects({
        sql: 'SELECT village_id, amount FROM trapper_cages ORDER BY village_id;',
        schema: z.strictObject({ village_id: z.number(), amount: z.number() }),
      }),
    ).toStrictEqual([
      { village_id: 1, amount: 3 },
      { village_id: 2, amount: 1 },
    ]);
  });

  test('0.4.99 gives the player time to prepare and lets attacked NPC villages recover', async () => {
    using database = await prepareTestDatabase();
    const now = 1_000_000;
    const expectedState = getTableState(database, 'gameplay_settings');
    const { player, npc } = setupVillages(database);

    vi.useFakeTimers({ now });
    raid(database, player, npc.tileId, { PHALANX: 1 });
    database.execMulti({
      sql: `
        ${undoGameplaySettings}
        DELETE FROM events;
        UPDATE servers SET speed = 3;
      `,
    });

    upgradeDb(database, encodeAppVersionToDatabaseUserVersion('0.4.98'));

    const protectionDuration = BEGINNERS_PROTECTION_DURATION / 3;

    expect(getTableState(database, 'gameplay_settings')).toEqual(expectedState);
    expect(getGameplaySettings(database)).toStrictEqual({
      npcAggression: 'normal',
      areAttacksWhileAwayEnabled: true,
      protectionEndsAt: now + protectionDuration,
      pausedAt: null,
    });
    expect(
      database.selectObjects({
        sql: 'SELECT type, starts_at, duration, village_id FROM events ORDER BY type;',
        schema: z.strictObject({
          type: z.string(),
          starts_at: z.number(),
          duration: z.number(),
          village_id: z.number().nullable(),
        }),
      }),
    ).toStrictEqual([
      {
        type: 'npcActivity',
        starts_at: now,
        duration: NPC_ACTIVITY_MAX_INTERVAL / 3,
        village_id: null,
      },
      {
        type: 'npcRecovery',
        starts_at: now,
        duration: NPC_RECOVERY_INTERVAL / 3,
        village_id: npc.id,
      },
    ]);
  });

  test('0.4.100 lets NPC players act while the player is still protected', async () => {
    using database = await prepareTestDatabase();
    const now = 1_000_000;
    const expectedState = getTableState(database, 'trade_offers');

    vi.useFakeTimers({ now });
    database.execMulti({
      sql: `
        ${undoTradeOffers}
        UPDATE events SET duration = ${BEGINNERS_PROTECTION_DURATION} WHERE type = 'npcActivity';
      `,
    });

    upgradeDb(database, encodeAppVersionToDatabaseUserVersion('0.4.99'));

    expect(getTableState(database, 'trade_offers')).toEqual(expectedState);
    expect(getEvents(database, 'npcActivity')).toMatchObject([
      { startsAt: now, duration: NPC_ACTIVITY_MAX_INTERVAL },
    ]);
  });

  test('0.4.101 makes room for Brewery celebrations', async () => {
    using database = await prepareTestDatabase();
    const expectedState = getTableState(database, 'brewery_celebrations');

    database.execMulti({ sql: undoBreweryCelebrations });

    upgradeDb(database, encodeAppVersionToDatabaseUserVersion('0.4.100'));

    expect(getTableState(database, 'brewery_celebrations')).toEqual(
      expectedState,
    );
  });

  test('0.4.106 allows game worlds to be paused', async () => {
    using database = await prepareTestDatabase();
    const expectedState = getTableState(database, 'gameplay_settings');
    const expectedSettings = getGameplaySettings(database);

    database.execMulti({ sql: undoWorldTime });

    upgradeDb(database, encodeAppVersionToDatabaseUserVersion('0.4.105'));

    expect(getTableState(database, 'gameplay_settings')).toEqual(expectedState);
    expect(getGameplaySettings(database)).toStrictEqual(expectedSettings);
  });

  test('0.4.108 lets farm lists remember troops', async () => {
    using database = await prepareTestDatabase();
    const expectedState = getTableState(database, 'farm_list_tiles');

    database.execMulti({ sql: undoFarmListTroops });

    upgradeDb(database, encodeAppVersionToDatabaseUserVersion('0.4.107'));

    expect(getTableState(database, 'farm_list_tiles')).toEqual(expectedState);
  });

  test('0.4.109 makes existing horse drinking troughs work as intended', async () => {
    using database = await prepareTestDatabase();
    const { player } = setupVillages(database);
    const fieldId = 25;

    createBuildingPlaceholder(
      database,
      player.id,
      fieldId,
      'HORSE_DRINKING_TROUGH',
    );
    setTestBuildingLevel(
      database,
      player.id,
      'HORSE_DRINKING_TROUGH',
      10,
      fieldId,
    );
    setTestIdleTroops(database, 'ROMAN_SCOUT', 50, player.tileId);
    setTroopUpkeep(database, player.tileId, 100);

    upgradeDb(database, encodeAppVersionToDatabaseUserVersion('0.4.108'));

    expect(getTroopUpkeep(database, player.tileId)).toBe(50);
    expect(
      database.selectValues({
        sql: 'SELECT value FROM effects WHERE tile_id = $tile_id AND source_specifier = $field_id;',
        bind: { $tile_id: player.tileId, $field_id: fieldId },
        schema: z.number(),
      }),
    ).toStrictEqual([0.9, 0.9]);
  });

  test('0.4.110 gives other Huns a Command Center instead of their Residence', async () => {
    using database = await prepareTestDatabase();
    const { player, npc } = setupVillages(database);
    const getAdministrationBuildings = (villageId: number) => {
      return database.selectValues({
        sql: `
          SELECT bi.building || ':' || bf.level
          FROM building_fields bf JOIN building_ids bi ON bi.id = bf.building_id
          WHERE
            bf.village_id = $village_id
            AND bi.building IN ('RESIDENCE', 'COMMAND_CENTER');
        `,
        bind: { $village_id: villageId },
        schema: z.string(),
      });
    };

    setTestPlayerTribe(database, 'huns');
    setTestBuildingLevel(database, player.id, 'RESIDENCE', 7, 23);
    setTestBuildingLevel(database, npc.id, 'RESIDENCE', 7, 23);

    setTestPlayerTribe(database, 'gauls', NPC_ID);
    upgradeDb(database, encodeAppVersionToDatabaseUserVersion('0.4.109'));

    expect(getAdministrationBuildings(npc.id)).toStrictEqual(['RESIDENCE:7']);

    setTestPlayerTribe(database, 'huns', NPC_ID);
    upgradeDb(database, encodeAppVersionToDatabaseUserVersion('0.4.109'));

    expect(getAdministrationBuildings(npc.id)).toStrictEqual([
      'COMMAND_CENTER:7',
    ]);
    expect(getAdministrationBuildings(player.id)).toStrictEqual([
      'RESIDENCE:7',
    ]);
  });

  test.each([
    ['gauls', true, 13 + 5],
    ['gauls', false, 6],
    ['huns', true, 13],
  ] as const)(
    '0.4.115 updates the speed of a hero of %s, on a horse: %s',
    async (tribe, isMounted, expectedSpeed) => {
      using database = await prepareTestDatabase();

      setTestPlayerTribe(database, tribe);
      if (isMounted) {
        database.execMulti({
          sql: `
            INSERT INTO hero_equipped_items (hero_id, slot, item_id)
            SELECT id, 'horse', 1011 FROM heroes;
            UPDATE heroes SET speed = 13;
          `,
        });
      }

      upgradeDb(database, encodeAppVersionToDatabaseUserVersion('0.4.114'));

      expect(
        database.selectValue({
          sql: 'SELECT speed FROM heroes;',
          schema: z.number(),
        }),
      ).toBe(expectedSpeed);
    },
  );
});
