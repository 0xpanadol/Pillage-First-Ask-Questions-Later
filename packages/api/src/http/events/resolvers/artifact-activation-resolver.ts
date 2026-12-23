import { calculateArtifactActivationDuration } from '@pillage-first/game-assets/utils/artifacts';
import type { GameEvent } from '@pillage-first/types/models/game-event';
import { speedSchema } from '@pillage-first/types/models/server';
import {
  activateArtifact,
  getArtifactPlacementErrors,
  placeArtifactInTreasury,
} from '../../../utils/artifacts';
import { getVillageBuildingLevel } from '../../../utils/buildings';
import { getVillageTileId } from '../../../utils/village';
import { defineEventResolver, type Resolver } from '../resolver';

const resolveArtifactActivation: Resolver<GameEvent<'artifactActivation'>> = (
  database,
  { villageId, itemId, resolvesAt },
) => {
  const tileId = getVillageTileId(database, villageId);

  activateArtifact(database, tileId, itemId, resolvesAt);

  return {
    affectedVillageIds: [villageId],
    affectedTileIds: [tileId],
  };
};

export const artifactActivationResolver =
  defineEventResolver<'artifactActivation'>(
    (database, { villageId, itemId }) => ({
      validate: () => {
        return getArtifactPlacementErrors(
          database,
          villageId,
          getVillageBuildingLevel(database, villageId, 'TREASURY'),
          itemId,
        );
      },
      duration: () => {
        const speed = database.selectValue({
          sql: 'SELECT speed FROM servers LIMIT 1;',
          schema: speedSchema,
        })!;

        return calculateArtifactActivationDuration(speed);
      },
      afterInsert: () => placeArtifactInTreasury(database, villageId, itemId),
    }),
    resolveArtifactActivation,
  );
