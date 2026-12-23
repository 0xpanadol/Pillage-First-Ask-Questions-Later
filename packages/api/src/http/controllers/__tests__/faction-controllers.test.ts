import { describe, expect, test } from 'vitest';
import { z } from 'zod';
import {
  createTestVillage,
  getTestVillage,
  prepareTestDatabase,
} from '@pillage-first/api/testing';
import { factionSchema } from '@pillage-first/types/models/faction';
import type { DbFacade } from '@pillage-first/utils/facades/database';
import { calculateDistanceBetweenPoints } from '@pillage-first/utils/math';
import { NPC_ID } from '../../../utils/__tests__/battle-helpers';
import { getFactionOverviews } from '../faction-controllers';
import {
  getGameWorldOverview,
  getPlayerRankings,
} from '../statistics-controllers';
import { createControllerArgs } from './utils/controller-args';

const getFactions = (database: DbFacade, villageId: number) => {
  return getFactionOverviews(
    database,
    createControllerArgs<'/villages/:villageId/factions'>({
      path: { villageId },
    }),
  );
};

const selectNpcVillages = (database: DbFacade) => {
  return database.selectObjects({
    sql: `
      SELECT v.id, t.x, t.y, fi.faction
      FROM villages v
        JOIN tiles t ON t.id = v.tile_id
        JOIN players p ON p.id = v.player_id
        JOIN faction_ids fi ON fi.id = p.faction_id
      WHERE fi.faction <> 'player';
    `,
    schema: z.strictObject({
      id: z.number(),
      x: z.number(),
      y: z.number(),
      faction: factionSchema,
    }),
  });
};

const moveToFaction = (
  database: DbFacade,
  playerId: number,
  faction: string,
) => {
  database.exec({
    sql: `
      UPDATE players
      SET faction_id = (SELECT id FROM faction_ids WHERE faction = $faction)
      WHERE id = $player_id;
    `,
    bind: { $player_id: playerId, $faction: faction },
  });
};

describe('faction-controllers', () => {
  test('getFactionOverviews agrees with the statistics of the game world', async () => {
    using database = await prepareTestDatabase();
    const { playersByFaction, villagesByFaction } = getGameWorldOverview(
      database,
      createControllerArgs<'/statistics/overview'>({}),
    );
    const rankings = getPlayerRankings(
      database,
      createControllerArgs<'/statistics/players'>({ query: {} }),
    );

    const factions = getFactions(database, getTestVillage(database).id);

    expect(factions.map(({ faction }) => faction)).toStrictEqual(
      factionSchema.exclude(['player']).options,
    );

    for (const { faction, playerCount, villageCount, population } of factions) {
      let expectedPopulation = 0;

      for (const player of rankings) {
        if (player.faction === faction) {
          expectedPopulation += player.totalPopulation;
        }
      }

      expect({ playerCount, villageCount, population }).toStrictEqual({
        playerCount: playersByFaction[faction],
        villageCount: villagesByFaction[faction],
        population: expectedPopulation,
      });
    }
  });

  test('getFactionOverviews finds the village of each faction closest to the current one', async () => {
    using database = await prepareTestDatabase();
    const villages = selectNpcVillages(database);
    const homes = [
      getTestVillage(database),
      createTestVillage(database, 'Far'),
    ];

    for (const home of homes) {
      const coordinates = database.selectObject({
        sql: 'SELECT x, y FROM tiles WHERE id = $tile_id;',
        bind: { $tile_id: home.tileId },
        schema: z.strictObject({ x: z.number(), y: z.number() }),
      })!;

      for (const { faction, closestVillage } of getFactions(
        database,
        home.id,
      )) {
        const distances = villages
          .filter((village) => village.faction === faction)
          .map((village) =>
            calculateDistanceBetweenPoints(coordinates, village),
          );

        expect(
          calculateDistanceBetweenPoints(
            coordinates,
            closestVillage!.coordinates,
          ),
        ).toBe(Math.min(...distances));
      }
    }
  });

  test('getFactionOverviews handles factions that have no players', async () => {
    using database = await prepareTestDatabase();
    const { id: homeId } = getTestVillage(database);

    // Everyone else leaves the faction, so only the villages of this player are left.
    database.exec({
      sql: `
        UPDATE players
        SET faction_id = (SELECT id FROM faction_ids WHERE faction = 'npc2')
        WHERE faction_id = (SELECT id FROM faction_ids WHERE faction = 'npc1');
      `,
    });

    expect(getFactions(database, homeId)[0]).toStrictEqual({
      faction: 'npc1',
      playerCount: 0,
      villageCount: 0,
      population: 0,
      closestVillage: null,
    });

    moveToFaction(database, NPC_ID, 'npc1');

    const [{ playerCount, closestVillage }] = getFactions(database, homeId);

    expect(playerCount).toBe(1);
    expect(closestVillage).toStrictEqual(
      database.selectObject({
        sql: `
          SELECT v.id, v.tile_id, v.name, t.x, t.y
          FROM villages v
            JOIN tiles t ON t.id = v.tile_id
          WHERE v.id = $village_id AND v.player_id = $player_id;
        `,
        bind: { $village_id: closestVillage!.id, $player_id: NPC_ID },
        schema: z
          .strictObject({
            id: z.number(),
            tile_id: z.number(),
            name: z.string(),
            x: z.number(),
            y: z.number(),
          })
          .transform(({ tile_id, x, y, ...village }) => ({
            ...village,
            tileId: tile_id,
            coordinates: { x, y },
          })),
      }),
    );
  });
});
