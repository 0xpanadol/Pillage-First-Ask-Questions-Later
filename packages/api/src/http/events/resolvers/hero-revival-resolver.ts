import { z } from 'zod';
import { PLAYER_ID } from '@pillage-first/game-assets/player';
import {
  calculateHeroLevel,
  calculateHeroRevivalCost,
  calculateHeroRevivalTime,
} from '@pillage-first/game-assets/utils/hero';
import type { GameEvent } from '@pillage-first/types/models/game-event';
import { heroSchema } from '@pillage-first/types/models/hero';
import { speedSchema } from '@pillage-first/types/models/server';
import { playableTribeSchema } from '@pillage-first/types/models/tribe';
import { selectEventExistsByTypeQuery } from '../../../queries/event-queries';
import { reviveHero } from '../../../utils/hero';
import { coercedBooleanSchema } from '../../../utils/zod/primitive-schemas';
import { defineEventResolver, type Resolver } from '../resolver';

const heroRevivalTribeRowSchema = z.strictObject({
  experience: heroSchema.shape.stats.shape.experience,
  tribe: playableTribeSchema,
});

const heroRevivalSpeedRowSchema = z.strictObject({
  experience: heroSchema.shape.stats.shape.experience,
  speed: speedSchema,
});

const resolveHeroRevival: Resolver<GameEvent<'heroRevival'>> = (
  database,
  { resolvesAt },
) => {
  const { villageId, tileId } = reviveHero(database, PLAYER_ID, resolvesAt);

  return {
    affectedVillageIds: [villageId],
    affectedTileIds: [tileId],
  };
};

export const heroRevivalResolver = defineEventResolver<'heroRevival'>(
  (database) => ({
    validate: () => {
      const isHeroAlive = database.selectValue({
        sql: 'SELECT health > 0 FROM heroes WHERE player_id = $player_id;',
        bind: { $player_id: PLAYER_ID },
        schema: coercedBooleanSchema,
      });

      if (isHeroAlive) {
        return ['Hero is already alive'];
      }

      const isHeroBeingRevived = database.selectValue({
        sql: selectEventExistsByTypeQuery,
        bind: { $type: 'heroRevival' },
        schema: coercedBooleanSchema,
      });

      if (isHeroBeingRevived) {
        return ['Hero is already being revived'];
      }

      return [];
    },
    cost: () => {
      const isFreeHeroReviveEnabled = database.selectValue({
        sql: 'SELECT is_free_hero_revive_enabled FROM developer_settings',
        schema: coercedBooleanSchema,
      });

      if (isFreeHeroReviveEnabled) {
        return [0, 0, 0, 0];
      }

      const { experience, tribe } = database.selectObject({
        sql: `
          SELECT
            h.experience,
            ti.tribe
          FROM
            heroes h
            JOIN players p ON h.player_id = p.id
            JOIN tribe_ids ti ON p.tribe_id = ti.id
          WHERE
            h.player_id = $player_id;
        `,
        bind: { $player_id: PLAYER_ID },
        schema: heroRevivalTribeRowSchema,
      })!;

      const { level } = calculateHeroLevel(experience);

      return calculateHeroRevivalCost(tribe, level);
    },
    duration: () => {
      const isInstantHeroReviveEnabled = database.selectValue({
        sql: 'SELECT is_instant_hero_revive_enabled FROM developer_settings',
        schema: coercedBooleanSchema,
      });

      if (isInstantHeroReviveEnabled) {
        return 0;
      }

      const { experience, speed } = database.selectObject({
        sql: `
          SELECT
            h.experience,
            s.speed
          FROM
            heroes h
            CROSS JOIN servers s
          WHERE
            h.player_id = $player_id;
        `,
        bind: { $player_id: PLAYER_ID },
        schema: heroRevivalSpeedRowSchema,
      })!;
      const { level } = calculateHeroLevel(experience);

      return calculateHeroRevivalTime(level) / speed;
    },
  }),
  resolveHeroRevival,
);
