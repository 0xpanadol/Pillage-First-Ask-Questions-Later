import { z } from 'zod';
import {
  villageConstructionDtoSchema,
  villageTrainingDtoSchema,
  villageTroopCountDtoSchema,
} from '@pillage-first/types/dtos/village';
import { positiveVillageIdSchema } from '@pillage-first/types/models/village';
import { nullableBuildingLevelSchema } from '../../../utils/zod/building-schemas';

export const villageConstructionRowSchema = z.strictObject({
  village_id: positiveVillageIdSchema,
  building_id: villageConstructionDtoSchema.shape.buildingId,
  level: villageConstructionDtoSchema.shape.level,
  ends_at: villageConstructionDtoSchema.shape.endsAt,
});

export const villageTrainingRowSchema = z.strictObject({
  village_id: positiveVillageIdSchema,
  building_id: villageTrainingDtoSchema.shape.buildingId,
  unit_id: villageTrainingDtoSchema.shape.unitId,
  amount: villageTrainingDtoSchema.shape.amount,
  ends_at: villageTrainingDtoSchema.shape.endsAt,
});

export const villageTroopCountRowSchema = z.strictObject({
  village_id: positiveVillageIdSchema,
  unit_id: villageTroopCountDtoSchema.shape.unitId,
  at_home: villageTroopCountDtoSchema.shape.atHome,
  in_transit: villageTroopCountDtoSchema.shape.inTransit,
  stationed_away: villageTroopCountDtoSchema.shape.stationedAway,
  horse_drinking_trough_level: nullableBuildingLevelSchema,
});
