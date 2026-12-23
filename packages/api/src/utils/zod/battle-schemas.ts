import { z } from 'zod';
import { buildingIdSchema } from '@pillage-first/types/models/building';
import { buildingFieldSchema } from '@pillage-first/types/models/building-field';
import { combatHeroStatsSchema } from '@pillage-first/types/models/combat';
import { tileIdSchema, tileTypeSchema } from '@pillage-first/types/models/tile';
import { tribeSchema } from '@pillage-first/types/models/tribe';
import { unitIdSchema } from '@pillage-first/types/models/unit';
import {
  nullableVillageIdSchema,
  villageSchema,
} from '@pillage-first/types/models/village';
import { coercedBooleanSchema, numberSchema } from './primitive-schemas';

export const combatParticipantRowSchema = z.strictObject({
  tribe: tribeSchema,
  village_id: numberSchema.nullable(),
  troop_id: numberSchema.nullable(),
  improvement: numberSchema,
  role: z.enum(['attacker', 'defender', 'reinforcement']),
  tile_id: tileIdSchema,
  player_id: villageSchema.shape.playerId.nullable(),
  unit_id: unitIdSchema.nullable(),
  amount: numberSchema.nullable(),
});

export const battleTargetRowSchema = z.strictObject({
  tileId: tileIdSchema,
  tileType: tileTypeSchema,
  // Oases belong to the village that occupies them.
  villageId: nullableVillageIdSchema,
});

export type BattleTargetRow = z.infer<typeof battleTargetRowSchema>;

export const hospitalBuildingIdSchema = z.enum(['HOSPITAL', 'ASCLEPEION']);

export const defensiveStructureRowSchema = z.strictObject({
  buildingId: buildingIdSchema,
  level: numberSchema,
});

export const siegeBuildingFieldRowSchema = z.strictObject({
  fieldId: buildingFieldSchema.shape.id,
  buildingId: buildingFieldSchema.shape.buildingId,
  level: buildingFieldSchema.shape.level,
});

export const combatDefensesSchema = z.strictObject({
  wallLevel: numberSchema,
  residenceLevel: numberSchema,
  stonemasonLevel: numberSchema,
});

export const combatHeroRowSchema = combatHeroStatsSchema
  .omit({ health: true })
  .extend({ id: numberSchema, mounted: coercedBooleanSchema });
