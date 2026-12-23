import type { GameEvent } from '@pillage-first/types/models/game-event';
import {
  destroyBuilding,
  getBuildingChangeDuration,
  validateDowngrade,
} from '../../../utils/buildings';
import { removeExcessTrapperCages } from '../../../utils/trapper';
import { defineEventResolver, type Resolver } from '../resolver';

const resolveBuildingDestruction: Resolver<GameEvent<'buildingDestruction'>> = (
  database,
  args,
) => {
  const { villageId, buildingId } = args;

  const tileId = destroyBuilding(database, args);

  if (buildingId === 'TRAPPER') {
    removeExcessTrapperCages(database, villageId);
  }

  return {
    affectedVillageIds: [villageId],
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
