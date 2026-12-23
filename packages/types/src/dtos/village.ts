import { z } from 'zod';
import { buildingIdSchema } from '../models/building';
import { celebrationSchema } from '../models/celebration';
import { resourceSchema } from '../models/resource';
import { unitIdSchema } from '../models/unit';
import {
  playerVillageListingDtoSchema,
  villageUnitCountDtoSchema,
} from './player';
import { troopMovementStatsItemDtoSchema } from './troop-movement';

export const rearrangeBuildingFieldsDtoSchema = z
  .array(
    z.strictObject({
      buildingFieldId: z.int().positive(),
      buildingId: buildingIdSchema.nullable(),
      sourceBuildingFieldId: z.int().positive().nullable(),
    }),
  )
  .refine(
    (updates) => {
      const sourceFieldIds = new Set<number>();

      for (const {
        buildingFieldId,
        buildingId,
        sourceBuildingFieldId,
      } of updates) {
        // Rearrangement ignores resource fields, the rally point, and the wall.
        if (
          buildingFieldId < 19 ||
          buildingFieldId > 38 ||
          buildingId === null ||
          sourceBuildingFieldId === null
        ) {
          continue;
        }

        if (sourceFieldIds.has(sourceBuildingFieldId)) {
          return false;
        }

        sourceFieldIds.add(sourceBuildingFieldId);
      }

      return true;
    },
    { message: 'Duplicate rearranged building source field' },
  );

export const villageStorageResourceDtoSchema = z.strictObject({
  resource: resourceSchema,
  incoming: z.strictObject({
    gathering: z.number(),
    marketplace: z.number(),
    troops: z.number(),
  }),
  fullAt: z.number().nullable(),
  emptyAt: z.number().nullable(),
});

export const villageStorageDtoSchema = z.strictObject({
  calculatedAt: z.number(),
  resources: z.array(villageStorageResourceDtoSchema),
});

export type VillageStorageResourceDto = z.infer<
  typeof villageStorageResourceDtoSchema
>;

export const villageResourceDtoSchema = z.strictObject({
  ...villageStorageResourceDtoSchema.shape,
  amount: z.number(),
  updatedAt: z.number(),
  capacity: z.number(),
  hourlyProduction: z.number(),
});

export type VillageResourceDto = z.infer<typeof villageResourceDtoSchema>;

export const villageConstructionDtoSchema = z.strictObject({
  buildingId: buildingIdSchema,
  level: z.int().positive(),
  // Upgrades, which are still waiting in the queue, don't have an end yet.
  endsAt: z.number().nullable(),
});

export type VillageConstructionDto = z.infer<
  typeof villageConstructionDtoSchema
>;

export const villageTrainingDtoSchema = z.strictObject({
  buildingId: buildingIdSchema,
  unitId: unitIdSchema,
  amount: z.int().positive(),
  endsAt: z.number(),
});

export type VillageTrainingDto = z.infer<typeof villageTrainingDtoSchema>;

export const villageTroopCountDtoSchema = z.strictObject({
  unitId: unitIdSchema,
  ...villageUnitCountDtoSchema.shape,
});

export type VillageTroopCountDto = z.infer<typeof villageTroopCountDtoSchema>;

export const villageOverviewDtoSchema = z.strictObject({
  ...playerVillageListingDtoSchema.shape,
  resources: z.array(villageResourceDtoSchema),
  merchants: z.strictObject({
    available: z.int().nonnegative(),
    total: z.int().nonnegative(),
  }),
  constructions: z.array(villageConstructionDtoSchema),
  training: z.array(villageTrainingDtoSchema),
  troopMovements: z.array(troopMovementStatsItemDtoSchema),
  troops: z.array(villageTroopCountDtoSchema),
  troopWheatConsumption: z.strictObject({ home: z.int(), away: z.int() }),
  culturePointsProduction: z.number(),
  celebration: celebrationSchema.nullable(),
});

export type VillageOverviewDto = z.infer<typeof villageOverviewDtoSchema>;

export const villageCulturePointsDtoSchema = z.strictObject({
  culturePoints: z.number(),
  villageCount: z.number(),
  currentVillageCulturePointsProduction: z.number(),
  playerCulturePointsProduction: z.number(),
  currentVillageCulturePointsRequirement: z.number(),
  nextVillageCulturePointsRequirement: z.number(),
});
