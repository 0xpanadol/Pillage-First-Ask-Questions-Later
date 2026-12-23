import { z } from 'zod';
import {
  createTestVillage,
  getTestVillage,
  removeTestTroops,
  setTestPlayerTribe,
} from '@pillage-first/api/testing';
import { PLAYER_ID } from '@pillage-first/game-assets/player';
import {
  createTroopMovementAttackEventMock,
  createTroopMovementOasisOccupationEventMock,
  createTroopMovementRaidEventMock,
} from '@pillage-first/mocks/event';
import type { Brew } from '@pillage-first/types/models/celebration';
import type { GameEvent } from '@pillage-first/types/models/game-event';
import type { TroopAmounts } from '@pillage-first/types/models/troop';
import type { DbFacade } from '@pillage-first/utils/facades/database';
import {
  getReport,
  getReports as getReportListings,
} from '../../http/controllers/report-controllers';
import { upsertBreweryCelebrationQuery } from '../../queries/brewery-queries';
import { createEvents } from '../create-event';
import { resolveOffensiveMovement } from '../offensive-movements';
import {
  baseEventRowSchema,
  mapEventRowToTypedEvent,
} from '../zod/event-schemas';

export const NPC_ID = 2;
export const RESOLVES_AT = 5500;

const attackArgs = {
  startsAt: 5000,
  duration: 500,
};

type OffensiveMovementOptions = Pick<
  GameEvent<'troopMovementAttack'>,
  'scoutingTarget' | 'catapultTargets' | 'heroOasisAnimalAction'
>;

export const setupVillages = (database: DbFacade) => {
  const player = getTestVillage(database);
  const npc = createTestVillage(database, 'Npc village', {
    playerId: NPC_ID,
    resourceSite: { updatedAt: RESOLVES_AT },
  });

  // Other tribes have different walls, and none of them knows how to use cages.
  setTestPlayerTribe(database, 'gauls', NPC_ID);
  removeTestTroops(database, player.tileId);
  // Without a Rally Point, troops wouldn't be able to leave the village.
  database.exec({
    sql: `
      DELETE FROM building_fields
      WHERE village_id = $village_id AND field_id > 18 AND field_id <> 39;
    `,
    bind: { $village_id: player.id },
  });

  return { player, npc };
};

export const count = (database: DbFacade, sql: string, id: number) => {
  return database.selectValue({
    sql,
    bind: { $id: id },
    schema: z.number(),
  })!;
};

export const getListings = (database: DbFacade) => {
  return getReportListings(database, {
    context: { playerId: PLAYER_ID },
    query: { scope: 'global' },
  } as unknown as Parameters<typeof getReportListings>[1]);
};

export const getResources = (database: DbFacade, tileId: number) => {
  return database.selectObject({
    sql: 'SELECT wood, clay, iron, wheat FROM resource_sites WHERE tile_id = $tile_id;',
    bind: { $tile_id: tileId },
    schema: z.strictObject({
      wood: z.number(),
      clay: z.number(),
      iron: z.number(),
      wheat: z.number(),
    }),
  });
};

// The village founded first keeps the player in the game.
export const setupPlayerVillages = (database: DbFacade) => {
  const { player: home, npc } = setupVillages(database);
  const outpost = createTestVillage(database, 'Outpost', {
    resourceSite: { updatedAt: RESOLVES_AT },
  });

  return { home, npc, outpost };
};

export const getTroops = (
  database: DbFacade,
  tileId: number,
  sourceTileId = tileId,
) => {
  return Object.fromEntries(
    database
      .selectObjects({
        sql: `
          SELECT ui.unit, t.amount
          FROM troops t JOIN unit_ids ui ON ui.id = t.unit_id
          WHERE t.tile_id = $tile_id AND t.source_tile_id = $source_tile_id;
        `,
        bind: { $tile_id: tileId, $source_tile_id: sourceTileId },
        schema: z.strictObject({ unit: z.string(), amount: z.number() }),
      })
      .map(({ unit, amount }) => [unit, amount]),
  );
};

export const getReturnMovement = (database: DbFacade) => {
  const row = database.selectObject({
    sql: "SELECT id, type, starts_at, duration, resolves_at, meta, village_id FROM events WHERE type = 'troopMovementReturn';",
    schema: baseEventRowSchema,
  });

  return row
    ? (mapEventRowToTypedEvent(row) as GameEvent<'troopMovementReturn'>)
    : undefined;
};

export const setTroopUpkeep = (
  database: DbFacade,
  tileId: number,
  value: number,
): void => {
  database.exec({
    sql: `
      DELETE FROM effects WHERE tile_id = $tile_id
        AND source_id = (SELECT id FROM effect_source_ids WHERE source = 'troops');
    `,
    bind: { $tile_id: tileId },
  });
  database.exec({
    sql: `
      INSERT INTO effects (effect_id, value, type_id, scope_id, source_id, tile_id, source_specifier)
      VALUES (
        (SELECT id FROM effect_ids WHERE effect = 'wheatProduction'),
        $value,
        (SELECT id FROM effect_type_ids WHERE type = 'base'),
        (SELECT id FROM effect_scope_ids WHERE scope = 'village'),
        (SELECT id FROM effect_source_ids WHERE source = 'troops'),
        $tile_id,
        NULL
      );
    `,
    bind: { $tile_id: tileId, $value: value },
  });
};

export const getTroopUpkeep = (database: DbFacade, tileId: number) => {
  return database.selectValue({
    sql: `
      SELECT value FROM effects WHERE tile_id = $tile_id
        AND source_id = (SELECT id FROM effect_source_ids WHERE source = 'troops');
    `,
    bind: { $tile_id: tileId },
    schema: z.number(),
  });
};

export const getReports = (
  database: DbFacade,
  type: 'battle' | 'scouting' = 'battle',
) => {
  return database.selectObjects({
    sql: `
      SELECT r.id, r.village_id AS villageId, roi.report_outcome AS outcome
      FROM reports r
        JOIN report_type_ids rti ON rti.id = r.type_id
        JOIN report_outcome_ids roi ON roi.id = r.report_outcome_id
      WHERE rti.report_type = $type ORDER BY r.id;
    `,
    bind: { $type: type },
    schema: z.strictObject({
      id: z.number(),
      villageId: z.number(),
      outcome: z.string(),
    }),
  });
};

export const getBattle = (database: DbFacade, reportId: number) => {
  const report = getReport(database, {
    context: { playerId: PLAYER_ID },
    path: { reportId },
  } as unknown as Parameters<typeof getReport>[1]);

  if (report?.type !== 'battle') {
    throw new Error('Expected a battle report');
  }

  return report.battle;
};

export const setBrew = (
  database: DbFacade,
  brew: Brew,
  endsAt = RESOLVES_AT + 1,
) => {
  database.exec({
    sql: upsertBreweryCelebrationQuery,
    bind: { $player_id: PLAYER_ID, $brew: brew, $ends_at: endsAt },
  });
};

export const getUnoccupiedOasisTileId = (database: DbFacade) => {
  return database.selectValue({
    sql: 'SELECT tile_id FROM oasis WHERE village_id IS NULL AND bonus > 0 LIMIT 1;',
    schema: z.number(),
  })!;
};

export const setHero = (
  database: DbFacade,
  values: { health: number; experience: number; attackPower: number },
) => {
  database.exec({
    sql: `
      UPDATE heroes SET
        health = $health,
        experience = $experience,
        base_attack_power = $attack_power,
        damage_reduction = 0,
        experience_modifier = 0,
        next_health_regeneration_at = NULL
      WHERE player_id = $player_id;
    `,
    bind: {
      $health: values.health,
      $experience: values.experience,
      $attack_power: values.attackPower,
      $player_id: PLAYER_ID,
    },
  });
};

export const getHero = (database: DbFacade) => {
  return database.selectObject({
    sql: `
      SELECT health, experience, next_health_regeneration_at AS nextHealthRegenerationAt
      FROM heroes WHERE player_id = $player_id;
    `,
    bind: { $player_id: PLAYER_ID },
    schema: z.strictObject({
      health: z.number(),
      experience: z.number(),
      nextHealthRegenerationAt: z.number().nullable(),
    }),
  })!;
};

export const attack = (
  database: DbFacade,
  origin: { id: number; tileId: number },
  targetTileId: number,
  troops: TroopAmounts,
  options: OffensiveMovementOptions = {},
) => {
  return resolveOffensiveMovement(
    database,
    createTroopMovementAttackEventMock({
      ...attackArgs,
      villageId: origin.id,
      originTileId: origin.tileId,
      targetTileId,
      troops,
      ...options,
    }),
    createEvents,
  );
};

export const raid = (
  database: DbFacade,
  origin: { id: number; tileId: number },
  targetTileId: number,
  troops: TroopAmounts,
  options: OffensiveMovementOptions = {},
) => {
  return resolveOffensiveMovement(
    database,
    createTroopMovementRaidEventMock({
      ...attackArgs,
      villageId: origin.id,
      originTileId: origin.tileId,
      targetTileId,
      troops,
      ...options,
    }),
    createEvents,
  );
};

export const occupyOasis = (
  database: DbFacade,
  origin: { id: number; tileId: number },
  targetTileId: number,
  troops: TroopAmounts,
) => {
  return resolveOffensiveMovement(
    database,
    createTroopMovementOasisOccupationEventMock({
      ...attackArgs,
      villageId: origin.id,
      originTileId: origin.tileId,
      targetTileId,
      troops,
    }),
    createEvents,
  );
};
