import { describe, expect, test } from 'vitest';
import { z } from 'zod';
import { calculateTrapperCapacity } from '@pillage-first/game-assets/utils/trapper';
import { tribeSchema } from '@pillage-first/types/models/tribe';
import { prepareTestDatabase } from '../../testing';

describe('trapperCagesSeeder', () => {
  test('Gaul villages start with as many cages as their Trapper can hold', async () => {
    using database = await prepareTestDatabase();

    const trappers = database.selectObjects({
      sql: `
        SELECT ti.tribe, bf.level, tc.amount
        FROM
          building_fields bf
            JOIN building_ids bi ON bi.id = bf.building_id
            JOIN villages v ON v.id = bf.village_id
            JOIN players p ON p.id = v.player_id
            JOIN tribe_ids ti ON ti.id = p.tribe_id
            LEFT JOIN trapper_cages tc ON tc.village_id = v.id
        WHERE
          bi.building = 'TRAPPER';
      `,
      schema: z.strictObject({
        tribe: tribeSchema,
        level: z.number(),
        amount: z.number(),
      }),
    });

    expect(trappers.length).toBeGreaterThan(0);

    for (const { tribe, level, amount } of trappers) {
      expect(tribe).toBe('gauls');
      expect(amount).toBe(calculateTrapperCapacity(level));
    }
  });

  test('villages without a Trapper have no cages', async () => {
    using database = await prepareTestDatabase();

    const cagesWithoutTrapper = database.selectValue({
      sql: `
        SELECT COUNT(*)
        FROM
          trapper_cages tc
        WHERE
          NOT EXISTS (
            SELECT 1
            FROM
              building_fields bf
                JOIN building_ids bi ON bi.id = bf.building_id
            WHERE
              bf.village_id = tc.village_id
              AND bi.building = 'TRAPPER'
          );
      `,
      schema: z.number(),
    });

    expect(cagesWithoutTrapper).toBe(0);
  });
});
