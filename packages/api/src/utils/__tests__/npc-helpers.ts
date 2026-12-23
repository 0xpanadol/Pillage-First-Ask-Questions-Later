import { vi } from 'vitest';
import { z } from 'zod';
import { getTestVillage, removeTestTroops } from '@pillage-first/api/testing';
import { PLAYER_ID } from '@pillage-first/game-assets/player';
import type { Faction } from '@pillage-first/types/models/faction';
import type { GameEvent } from '@pillage-first/types/models/game-event';
import type { NpcAggression } from '@pillage-first/types/models/gameplay-settings';
import type { TroopAmounts } from '@pillage-first/types/models/troop';
import type { DbFacade } from '@pillage-first/utils/facades/database';
import { addTroops } from '../troops';
import {
  baseEventRowSchema,
  mapEventRowToTypedEvent,
} from '../zod/event-schemas';

export const NOW = 1_000_000;

// The last value is repeated once the others have been used.
export const mockRandom = (...values: number[]) => {
  let index = 0;

  return vi.spyOn(Math, 'random').mockImplementation(() => {
    const value = values[Math.min(index, values.length - 1)];
    index += 1;

    return value;
  });
};

export const setPopulation = (
  database: DbFacade,
  tileId: number,
  population: number,
): void => {
  database.exec({
    sql: `
      UPDATE effects SET value = -$population
      WHERE tile_id = $tile_id AND effect_id = 1 AND type_id = 1
        AND scope_id = 2 AND source_id = 1 AND source_specifier = 0;
    `,
    bind: { $tile_id: tileId, $population: population },
  });
};

export const setFaction = (
  database: DbFacade,
  playerId: number,
  faction: Faction,
): void => {
  database.exec({
    sql: `
      UPDATE players SET faction_id = (SELECT id FROM faction_ids WHERE faction = $faction)
      WHERE id = $player_id;
    `,
    bind: { $player_id: playerId, $faction: faction },
  });
};

export const getReputation = (database: DbFacade, faction: Faction) => {
  return database.selectValue({
    sql: `
      SELECT fr.reputation
      FROM faction_reputation fr JOIN faction_ids fi ON fi.id = fr.target_faction_id
      WHERE fi.faction = $faction AND fr.player_id = $player_id;
    `,
    bind: { $faction: faction, $player_id: PLAYER_ID },
    schema: z.number(),
  });
};

export const setReputation = (
  database: DbFacade,
  faction: Faction,
  reputation: number,
): void => {
  database.exec({
    sql: `
      UPDATE faction_reputation SET reputation = $reputation
      WHERE target_faction_id = (SELECT id FROM faction_ids WHERE faction = $faction);
    `,
    bind: { $faction: faction, $reputation: reputation },
  });
};

export const setAggression = (
  database: DbFacade,
  npcAggression: NpcAggression,
  protectionEndsAt = 0,
): void => {
  database.exec({
    sql: 'UPDATE gameplay_settings SET npc_aggression = $npc_aggression, protection_ends_at = $protection_ends_at;',
    bind: {
      $npc_aggression: npcAggression,
      $protection_ends_at: protectionEndsAt,
    },
  });
};

export const forbidAttacksWhileAway = (database: DbFacade): void => {
  database.exec({
    sql: 'UPDATE gameplay_settings SET are_attacks_while_away_enabled = 0;',
  });
};

export const setHomeTroops = (
  database: DbFacade,
  tileId: number,
  troops: TroopAmounts,
): void => {
  removeTestTroops(database, tileId);
  addTroops(database, tileId, tileId, troops);
};

export const getEvents = <T extends GameEvent['type']>(
  database: DbFacade,
  type: T,
): GameEvent<T>[] => {
  return database
    .selectObjects({
      sql: `
        SELECT id, type, starts_at, duration, resolves_at, meta, village_id
        FROM events WHERE type = $type ORDER BY id;
      `,
      bind: { $type: type },
      schema: baseEventRowSchema,
    })
    .map((row) => mapEventRowToTypedEvent(row) as GameEvent<T>);
};

// Nobody but the closest village and the one after it care about the player.
export const setupNeighbours = (database: DbFacade) => {
  const home = getTestVillage(database);
  const [ally, enemy] = database.selectObjects({
    sql: `
      SELECT v.id, v.tile_id AS tileId, v.player_id AS playerId
      FROM villages v JOIN tiles t ON t.id = v.tile_id
      WHERE v.player_id <> $player_id
      GROUP BY v.player_id
      ORDER BY t.x * t.x + t.y * t.y
      LIMIT 2;
    `,
    bind: { $player_id: PLAYER_ID },
    schema: z.strictObject({
      id: z.number(),
      tileId: z.number(),
      playerId: z.number(),
    }),
  });

  database.exec({
    sql: `
      UPDATE players SET faction_id = (SELECT id FROM faction_ids WHERE faction = 'npc5')
      WHERE id <> $player_id;
    `,
    bind: { $player_id: PLAYER_ID },
  });
  setFaction(database, ally.playerId, 'npc1');
  setFaction(database, enemy.playerId, 'npc7');

  for (const { tileId } of [home, ally, enemy]) {
    setPopulation(database, tileId, 100);
  }

  setAggression(database, 'normal');
  setHomeTroops(database, ally.tileId, { PHALANX: 100, SWORDSMAN: 100 });
  setHomeTroops(database, enemy.tileId, {
    PHALANX: 100,
    SWORDSMAN: 100,
    GAUL_SCOUT: 10,
    GAUL_RAM: 10,
    GAUL_CATAPULT: 10,
  });

  return { home, ally, enemy };
};
