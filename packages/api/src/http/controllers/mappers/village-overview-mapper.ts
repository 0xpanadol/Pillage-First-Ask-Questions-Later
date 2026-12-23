import type { z } from 'zod';
import {
  getUnitDefinition,
  getUnitWheatUpkeep,
} from '@pillage-first/game-assets/utils/units';
import type {
  VillageConstructionDto,
  VillageOverviewDto,
  VillageTrainingDto,
  VillageTroopCountDto,
} from '@pillage-first/types/dtos/village';
import type { UnitId } from '@pillage-first/types/models/unit';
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

// Every unit has a row for each village that feeds some of its troops.
export const mapVillageTroops = (
  rows: z.infer<typeof villageTroopCountRowSchema>[],
): Pick<VillageOverviewDto, 'troops' | 'troopWheatConsumption'> => {
  const troops = new Map<UnitId, VillageTroopCountDto>();
  const troopWheatConsumption = { home: 0, away: 0 };

  for (const {
    unit_id,
    at_home,
    in_transit,
    stationed_away,
    horse_drinking_trough_level,
  } of rows) {
    const troop = troops.get(unit_id);
    const wheatUpkeep = getUnitWheatUpkeep(
      getUnitDefinition(unit_id),
      horse_drinking_trough_level ?? 0,
    );

    troops.set(unit_id, {
      unitId: unit_id,
      atHome: (troop?.atHome ?? 0) + at_home,
      inTransit: (troop?.inTransit ?? 0) + in_transit,
      stationedAway: (troop?.stationedAway ?? 0) + stationed_away,
    });
    troopWheatConsumption.home += at_home * wheatUpkeep;
    troopWheatConsumption.away += (in_transit + stationed_away) * wheatUpkeep;
  }

  return { troops: [...troops.values()], troopWheatConsumption };
};
