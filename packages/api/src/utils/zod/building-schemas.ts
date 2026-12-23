import { z } from 'zod';
import { buildingIdSchema } from '@pillage-first/types/models/building';
import { buildingFieldSchema } from '@pillage-first/types/models/building-field';
import { numberSchema } from './primitive-schemas';

export const buildingIdRowSchema = z.strictObject({
  id: numberSchema,
  building: buildingIdSchema,
});

export const villageBuildingFieldRowSchema = z.strictObject({
  fieldId: buildingFieldSchema.shape.id,
  buildingId: buildingFieldSchema.shape.buildingId,
  level: buildingFieldSchema.shape.level,
});

export type VillageBuildingField = z.infer<
  typeof villageBuildingFieldRowSchema
>;

export const nullableBuildingLevelSchema =
  buildingFieldSchema.shape.level.nullable();
