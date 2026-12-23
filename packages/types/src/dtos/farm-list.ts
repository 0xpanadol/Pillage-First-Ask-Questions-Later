import { z } from 'zod';
import { tileIdSchema } from '@pillage-first/types/models/tile';
import { coordinatesSchema } from '../models/coordinates';
import { factionSchema } from '../models/faction';
import { battleResultIdSchema } from '../models/report';
import {
  nonEmptyTroopAmountsSchema,
  troopAmountsSchema,
} from '../models/troop';
import { villageSchema } from '../models/village';

export const FARM_LIST_NAME_MAX_LENGTH = 40;

const farmListNameSchema = z
  .string()
  .trim()
  .min(1)
  .max(FARM_LIST_NAME_MAX_LENGTH);

export const farmListDtoSchema = z.strictObject({
  id: z.int().positive(),
  name: z.string(),
  villageId: villageSchema.shape.id,
  tileIds: z.array(tileIdSchema),
});

export type FarmListDto = z.infer<typeof farmListDtoSchema>;

export const farmListTargetDtoSchema = z.strictObject({
  tileId: tileIdSchema,
  coordinates: coordinatesSchema,
  // Oases have no name of their own.
  villageName: villageSchema.shape.name.nullable(),
  population: z.int().nonnegative().nullable(),
  owner: z
    .strictObject({
      name: z.string(),
      slug: z.string(),
      faction: factionSchema,
    })
    .nullable(),
  troops: troopAmountsSchema,
  attacksUnderway: z.int().nonnegative(),
  nextArrivalAt: z.number().nullable(),
  lastBattle: z
    .strictObject({
      reportId: z.int().positive(),
      timestamp: z.number(),
      outcome: battleResultIdSchema,
      loot: z.int().nonnegative(),
      carryCapacity: z.int().nonnegative(),
    })
    .nullable(),
});

export type FarmListTargetDto = z.infer<typeof farmListTargetDtoSchema>;

export const farmListDetailsDtoSchema = z.strictObject({
  id: farmListDtoSchema.shape.id,
  name: farmListDtoSchema.shape.name,
  villageId: farmListDtoSchema.shape.villageId,
  // Closest to the village first.
  targets: z.array(farmListTargetDtoSchema),
});

export type FarmListDetailsDto = z.infer<typeof farmListDetailsDtoSchema>;

export const createFarmListDtoSchema = z.strictObject({
  name: farmListNameSchema,
});

export const cloneFarmListDtoSchema = z.strictObject({
  name: farmListNameSchema,
  villageId: villageSchema.shape.id,
});

export const updateFarmListDtoSchema = z.strictObject({
  name: farmListNameSchema.optional(),
  villageId: villageSchema.shape.id.optional(),
});

export const farmListTileIdsDtoSchema = z.array(tileIdSchema).min(1);

export const setFarmListTargetsDtoSchema = z.strictObject({
  tileIds: farmListTileIdsDtoSchema,
  troops: nonEmptyTroopAmountsSchema,
});

export const sendFarmListRaidsDtoSchema = z.strictObject({
  // The whole list is raided if there are no targets to choose from it.
  tileIds: farmListTileIdsDtoSchema.optional(),
});

export const farmListRaidsDtoSchema = z.strictObject({
  sentRaids: z.int().nonnegative(),
  // Targets there weren't enough troops for.
  skippedRaids: z.int().nonnegative(),
});

export type FarmListRaidsDto = z.infer<typeof farmListRaidsDtoSchema>;
