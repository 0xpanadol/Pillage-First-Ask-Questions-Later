import { z } from 'zod';
import { villageOverviewDtoSchema } from '@pillage-first/types/dtos/village';
import { selectTroopMovementStatsByTileIdQuery } from '../../queries/event-queries';
import { selectPlayerVillageListingQuery } from '../../queries/player-queries';
import {
  selectPlayerConstructionsQuery,
  selectPlayerTroopCountsQuery,
  selectPlayerTroopTrainingQuery,
} from '../../queries/village-overview-queries';
import { getActiveCelebration } from '../../utils/celebration';
import { calculateVillageCulturePointsProduction } from '../../utils/culture-points';
import { getVillageMerchantStats } from '../../utils/marketplace';
import { calculateVillageStorageAt } from '../../utils/storage';
import { createController } from '../controller';
import { mapPlayerVillageListing } from './mappers/player-mapper';
import { mapTroopMovementStatsRowToDto } from './mappers/troop-movement-mapper';
import {
  mapVillageConstruction,
  mapVillageTraining,
  mapVillageTroopCount,
} from './mappers/village-overview-mapper';
import { getVillagesByPlayerSchema } from './schemas/player-schemas';
import { getVillageTroopMovementStatsRowSchema } from './schemas/troop-movement-schemas';
import {
  villageConstructionRowSchema,
  villageTrainingRowSchema,
  villageTroopCountRowSchema,
} from './schemas/village-overview-schemas';

export const getPlayerVillagesOverview = createController(
  '/me/villages/overview',
  {
    summary: 'Get what is going on in every village of the player',
    response: z.array(villageOverviewDtoSchema),
  },
)(({ database, context: { playerId } }) => {
  const now = Date.now();
  const bind = { $player_id: playerId };

  const villages = database.selectObjects({
    sql: selectPlayerVillageListingQuery,
    bind,
    schema: getVillagesByPlayerSchema,
  });

  const constructions = Map.groupBy(
    database.selectObjects({
      sql: selectPlayerConstructionsQuery,
      bind,
      schema: villageConstructionRowSchema,
    }),
    (row) => row.village_id,
  );

  const training = Map.groupBy(
    database.selectObjects({
      sql: selectPlayerTroopTrainingQuery,
      bind,
      schema: villageTrainingRowSchema,
    }),
    (row) => row.village_id,
  );

  const troops = Map.groupBy(
    database.selectObjects({
      sql: selectPlayerTroopCountsQuery,
      bind,
      schema: villageTroopCountRowSchema,
    }),
    (row) => row.village_id,
  );

  return villages.map((row) => {
    const village = mapPlayerVillageListing(row);
    const { marketplaceLevel, usedMerchantAmount } = getVillageMerchantStats(
      database,
      village.id,
    );

    const troopMovements = database.selectObjects({
      sql: selectTroopMovementStatsByTileIdQuery,
      bind: { $tile_id: village.tileId },
      schema: getVillageTroopMovementStatsRowSchema,
    });

    return {
      ...village,
      resources: calculateVillageStorageAt(database, village, now),
      merchants: {
        // A marketplace can lose levels, while its merchants are on the road.
        available: Math.max(0, marketplaceLevel - usedMerchantAmount),
        total: marketplaceLevel,
      },
      constructions: (constructions.get(village.id) ?? []).map(
        mapVillageConstruction,
      ),
      training: (training.get(village.id) ?? []).map(mapVillageTraining),
      // Adventures belong to the hero, every village would repeat them.
      troopMovements: troopMovements
        .filter(({ movement_type }) => movement_type !== 'adventure')
        .map(mapTroopMovementStatsRowToDto),
      troops: (troops.get(village.id) ?? []).map(mapVillageTroopCount),
      culturePointsProduction: calculateVillageCulturePointsProduction(
        database,
        village.id,
      ),
      celebration: getActiveCelebration(database, village.id, now),
    };
  });
});
