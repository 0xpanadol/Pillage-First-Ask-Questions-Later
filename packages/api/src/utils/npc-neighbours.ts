import { NPC_REACH } from '@pillage-first/game-assets/npc';
import { PLAYER_ID } from '@pillage-first/game-assets/player';
import type { Coordinates } from '@pillage-first/types/models/coordinates';
import { mapSizeSchema } from '@pillage-first/types/models/server';
import type { DbFacade } from '@pillage-first/utils/facades/database';
import { coordinatesToTileId } from '@pillage-first/utils/map';
import { calculateDistanceBetweenPoints } from '@pillage-first/utils/math';
import { getReputationLevel } from '@pillage-first/utils/reputation';
import {
  selectNpcNeighboursQuery,
  selectPlayerVillageQuery,
  selectPlayerVillagesQuery,
} from '../queries/npc-queries';
import {
  npcNeighbourRowSchema,
  playerVillageRowSchema,
} from './zod/npc-schemas';

export type NpcNeighbour = ReturnType<typeof getNpcNeighbours>[number];

export const getPlayerVillages = (database: DbFacade) => {
  return database.selectObjects({
    sql: selectPlayerVillagesQuery,
    bind: { $player_id: PLAYER_ID },
    schema: playerVillageRowSchema,
  });
};

export const getPlayerVillage = (database: DbFacade, villageId: number) => {
  return database.selectObject({
    sql: selectPlayerVillageQuery,
    bind: { $player_id: PLAYER_ID, $village_id: villageId },
    schema: playerVillageRowSchema,
  });
};

// NPC players only deal with villages of the player that are close to them.
export const getNpcReachBindings = (
  database: DbFacade,
  { x, y }: Coordinates,
) => {
  const mapSize = database.selectValue({
    sql: 'SELECT map_size FROM servers;',
    schema: mapSizeSchema,
  })!;
  const reach = Math.floor(mapSize * NPC_REACH);

  return {
    $player_id: PLAYER_ID,
    $x: x,
    $y: y,
    $reach: reach,
    $first_tile_id: coordinatesToTileId(
      { x: x - reach, y: y + reach },
      mapSize,
    ),
    $last_tile_id: coordinatesToTileId({ x: x + reach, y: y - reach }, mapSize),
  };
};

export const getNpcNeighbours = (database: DbFacade, { x, y }: Coordinates) => {
  const neighbours = database.selectObjects({
    sql: selectNpcNeighboursQuery,
    bind: getNpcReachBindings(database, { x, y }),
    schema: npcNeighbourRowSchema,
  });

  return neighbours.map(({ reputation, ...neighbour }) => ({
    ...neighbour,
    reputationLevel: getReputationLevel(reputation),
    distance: calculateDistanceBetweenPoints({ x, y }, neighbour),
  }));
};
