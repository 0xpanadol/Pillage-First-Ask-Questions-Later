import { z } from 'zod';
import { heroSchema } from '@pillage-first/types/models/hero';
import { heroAdventuresSchema } from '@pillage-first/types/models/hero-adventures';
import { playerSchema } from '@pillage-first/types/models/player';
import { tileIdSchema, tileTypeSchema } from '@pillage-first/types/models/tile';
import {
  nullableVillageIdSchema,
  villageSchema,
} from '@pillage-first/types/models/village';
import { coercedBooleanSchema } from './primitive-schemas';

export const troopTargetRowSchema = z.strictObject({
  tile_id: tileIdSchema,
  tile_type: tileTypeSchema,
  current_village_tile_id: villageSchema.shape.tileId,
  owning_village_id: nullableVillageIdSchema,
  is_player_target: coercedBooleanSchema.nullable(),
  is_ally_target: coercedBooleanSchema.nullable(),
});

export type TroopTarget = z.infer<typeof troopTargetRowSchema>;

export const heroAdventureContextRowSchema = z.strictObject({
  heroId: heroSchema.shape.id,
  playerId: playerSchema.shape.id,
  damageReduction: heroSchema.shape.stats.shape.damageReduction,
  experienceModifier: heroSchema.shape.stats.shape.experienceModifier,
  completedAdventures: heroAdventuresSchema.shape.completed,
});
