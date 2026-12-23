import type { GameEvent } from '@pillage-first/types/models/game-event';
import {
  destroyBuilding,
  getBuildingChangeDuration,
  validateDowngrade,
} from '../../../utils/buildings';
import { defineEventResolver, type Resolver } from '../resolver';

const resolveBuildingDestruction: Resolver<GameEvent<'buildingDestruction'>> = (
  database,
  args,
) => {
  const tileId = destroyBuilding(database, args);

  return {
    affectedVillageIds: [args.villageId],
    affectedTileIds: [tileId],
  };
};

export const buildingDestructionResolver =
  defineEventResolver<'buildingDestruction'>(
    (database, event) => ({
      validate: () => validateDowngrade(database, event.villageId),
      duration: () => getBuildingChangeDuration(database, event, true),
    }),
    resolveBuildingDestruction,
  );
