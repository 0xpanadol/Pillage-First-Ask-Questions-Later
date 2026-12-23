import { z } from 'zod';
import { capturableArtifactDtoSchema } from '@pillage-first/types/dtos/artifact';
import { coordinatesSchema } from '@pillage-first/types/models/coordinates';

const { itemId, village, player } = capturableArtifactDtoSchema.shape;

export const getArtifactsAroundVillageRowSchema = z.strictObject({
  item_id: itemId,
  x: coordinatesSchema.shape.x,
  y: coordinatesSchema.shape.y,
  origin_x: coordinatesSchema.shape.x,
  origin_y: coordinatesSchema.shape.y,
  village_name: village.shape.name,
  player_name: player.shape.name,
  player_slug: player.shape.slug,
});
