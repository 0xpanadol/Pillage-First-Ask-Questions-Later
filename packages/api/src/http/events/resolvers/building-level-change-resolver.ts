import { getBuildingDefinition } from '@pillage-first/game-assets/utils/buildings';
import type { GameEvent } from '@pillage-first/types/models/game-event';
import {
  applyBuildingLevelChange,
  getBuildingChangeDuration,
  getBuildingLevelChangeCost,
  validateBuildingQueue,
  validateDowngrade,
} from '../../../utils/buildings';
import { assessBuildingQuestCompletion } from '../../../utils/quests';
import { promoteNextScheduledBuildingUpgrade } from '../../../utils/scheduled-building-upgrades';
import { removeExcessTrapperCages } from '../../../utils/trapper';
import { defineEventResolver, type Resolver } from '../resolver';

const resolveBuildingLevelChange: Resolver<GameEvent<'buildingLevelChange'>> = (
  database,
  args,
  createEvents,
) => {
  const {
    buildingFieldId,
    level,
    buildingId,
    villageId,
    previousLevel,
    resolvesAt,
  } = args;

  const tileId = applyBuildingLevelChange(database, args);

  if (buildingId === 'TRAPPER' && level < previousLevel) {
    removeExcessTrapperCages(database, villageId);
  }

  if (previousLevel < level) {
    assessBuildingQuestCompletion(
      database,
      villageId,
      buildingId,
      level,
      resolvesAt,
    );

    promoteNextScheduledBuildingUpgrade(
      createEvents,
      database,
      villageId,
      resolvesAt,
      buildingFieldId,
    );
  }

  return {
    affectedVillageIds: [villageId],
    affectedTileIds: [tileId],
  };
};

export const buildingLevelChangeResolver =
  defineEventResolver<'buildingLevelChange'>(
    (database, event) => ({
      validate: () => {
        const { villageId, buildingId, level, previousLevel } = event;

        if (previousLevel > level) {
          return validateDowngrade(database, villageId);
        }

        const queueErrors = validateBuildingQueue(database, event);

        if (queueErrors.length > 0) {
          return queueErrors;
        }

        const { maxLevel } = getBuildingDefinition(buildingId);

        if (level > maxLevel) {
          return ['Building level cannot exceed max level'];
        }

        return [];
      },
      cost: () => getBuildingLevelChangeCost(database, event),
      duration: () =>
        getBuildingChangeDuration(
          database,
          event,
          event.previousLevel > event.level,
        ),
      chargeAt: (startsAt) => startsAt,
    }),
    resolveBuildingLevelChange,
  );
