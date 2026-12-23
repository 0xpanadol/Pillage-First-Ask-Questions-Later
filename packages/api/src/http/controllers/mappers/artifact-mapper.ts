import type { z } from 'zod';
import type { CapturableArtifactDto } from '@pillage-first/types/dtos/artifact';
import {
  calculateDistanceBetweenPoints,
  roundToNDecimalPoints,
} from '@pillage-first/utils/math';
import type { getArtifactsAroundVillageRowSchema } from '../schemas/artifact-schemas';

export const mapCapturableArtifactRowToDto = (
  row: z.infer<typeof getArtifactsAroundVillageRowSchema>,
): CapturableArtifactDto => {
  const coordinates = { x: row.x, y: row.y };

  return {
    itemId: row.item_id,
    distance: roundToNDecimalPoints(
      calculateDistanceBetweenPoints(coordinates, {
        x: row.origin_x,
        y: row.origin_y,
      }),
    ),
    village: { name: row.village_name, coordinates },
    player: { name: row.player_name, slug: row.player_slug },
  };
};
