import { describe, expect, test } from 'vitest';
import { z } from 'zod';
import { prepareTestDatabase } from '@pillage-first/api/testing';
import { npcGarrisons } from '@pillage-first/game-assets/npc-garrisons';
import { PLAYER_ID } from '@pillage-first/game-assets/player';
import { tileIdSchema } from '@pillage-first/types/models/tile';
import { tribeSchema } from '@pillage-first/types/models/tribe';
import { getVillageSize } from '../../db/utils/village-size';
import { getHomeTroops } from '../npc-army';
import { getNpcGarrison } from '../npc-garrison';

describe(getNpcGarrison, () => {
  test('is always the same for a village', () => {
    const garrison = getNpcGarrison('seed', 10, 'gauls', 'md');

    expect(getNpcGarrison('seed', 10, 'gauls', 'md')).toStrictEqual(garrison);
    expect(getNpcGarrison('seed', 11, 'gauls', 'md')).not.toStrictEqual(
      garrison,
    );
    expect(getNpcGarrison('other', 10, 'gauls', 'md')).not.toStrictEqual(
      garrison,
    );
  });

  test('has every unit of the tribe in the expected amounts', () => {
    const garrison = getNpcGarrison('seed', 10, 'teutons', 'xl');

    for (const [unitId, min, max] of npcGarrisons.get('teutons')!.get('xl')!) {
      expect(garrison[unitId]).toBeGreaterThanOrEqual(Math.floor(min * 1.2));
      expect(garrison[unitId]).toBeLessThanOrEqual(Math.floor(max * 1.2));
    }
  });

  test('matches the troops NPC villages start with', async () => {
    using database = await prepareTestDatabase();

    const { seed, mapSize } = database.selectObject({
      sql: 'SELECT seed, map_size AS mapSize FROM servers;',
      schema: z.strictObject({ seed: z.string(), mapSize: z.number() }),
    })!;
    const villages = database.selectObjects({
      sql: `
        SELECT v.tile_id AS tileId, t.x, t.y, ti.tribe
        FROM
          villages v
            JOIN tiles t ON t.id = v.tile_id
            JOIN players p ON p.id = v.player_id
            JOIN tribe_ids ti ON ti.id = p.tribe_id
        WHERE v.player_id <> $player_id
        ORDER BY v.id
        LIMIT 50;
      `,
      bind: { $player_id: PLAYER_ID },
      schema: z.strictObject({
        tileId: tileIdSchema,
        x: z.number(),
        y: z.number(),
        tribe: tribeSchema,
      }),
    });

    for (const { tileId, x, y, tribe } of villages) {
      expect(getHomeTroops(database, tileId)).toStrictEqual(
        getNpcGarrison(seed, tileId, tribe, getVillageSize(mapSize, x, y)),
      );
    }
  });
});
