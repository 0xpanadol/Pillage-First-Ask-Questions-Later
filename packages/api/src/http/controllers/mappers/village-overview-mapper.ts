import type { z } from 'zod';
import type {
  VillageConstructionDto,
  VillageTrainingDto,
  VillageTroopCountDto,
} from '@pillage-first/types/dtos/village';
import type {
  villageConstructionRowSchema,
  villageTrainingRowSchema,
  villageTroopCountRowSchema,
} from '../schemas/village-overview-schemas';

export const mapVillageConstruction = (
  row: z.infer<typeof villageConstructionRowSchema>,
): VillageConstructionDto => ({
  buildingId: row.building_id,
  level: row.level,
  endsAt: row.ends_at,
});

export const mapVillageTraining = (
  row: z.infer<typeof villageTrainingRowSchema>,
): VillageTrainingDto => ({
  buildingId: row.building_id,
  unitId: row.unit_id,
  amount: row.amount,
  endsAt: row.ends_at,
});

export const mapVillageTroopCount = (
  row: z.infer<typeof villageTroopCountRowSchema>,
): VillageTroopCountDto => ({
  unitId: row.unit_id,
  atHome: row.at_home,
  inTransit: row.in_transit,
  stationedAway: row.stationed_away,
});
