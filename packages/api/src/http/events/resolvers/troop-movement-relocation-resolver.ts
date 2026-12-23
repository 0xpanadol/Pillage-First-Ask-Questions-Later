import type { GameEvent } from '@pillage-first/types/models/game-event';
import { relocateHero } from '../../../utils/hero';
import { insertMovementReport } from '../../../utils/report';
import { getTroopDepartureErrors } from '../../../utils/troop-departure';
import {
  getFriendlyMovementTarget,
  getMovementDuration,
  getTravelDuration,
  turnBackTroops,
} from '../../../utils/troop-movements';
import { moveTroopWheatConsumption } from '../../../utils/troop-upkeep';
import { addTroops, dispatchTroops } from '../../../utils/troops';
import { defineEventResolver, type Resolver } from '../resolver';

const resolveRelocationMovement: Resolver<
  GameEvent<'troopMovementRelocation'>
> = (database, args, createEvents) => {
  const { originTileId, targetTileId, troops, resolvesAt, villageId } = args;

  const target = getFriendlyMovementTarget(database, args);

  if (!target?.is_player_target) {
    return turnBackTroops(database, createEvents, args);
  }

  const targetVillageId = target.owning_village_id!;

  insertMovementReport(database, {
    ...args,
    movementType: 'relocation',
  });

  addTroops(database, targetTileId, targetTileId, troops);

  if (troops.HERO !== undefined) {
    relocateHero(database, villageId, targetVillageId, resolvesAt);
  }

  moveTroopWheatConsumption(
    database,
    troops,
    originTileId,
    targetTileId,
    resolvesAt,
  );

  return {
    affectedVillageIds: [villageId, targetVillageId],
    affectedTileIds: [originTileId, targetTileId],
  };
};

export const relocationMovementResolver =
  defineEventResolver<'troopMovementRelocation'>(
    (database, event) => ({
      validate: () => {
        const errors = getTroopDepartureErrors(database, event);

        const targetVillageInfo = getFriendlyMovementTarget(database, event);

        if (targetVillageInfo?.owning_village_id === null) {
          errors.push(
            'Reinforcements and relocations can only be sent to your own villages or oases',
          );
        } else if (targetVillageInfo) {
          if (
            targetVillageInfo.tile_id ===
            targetVillageInfo.current_village_tile_id
          ) {
            errors.push('Target tile cannot be the current village');
          }

          if (!targetVillageInfo.is_player_target) {
            errors.push('Target tile must belong to you');
          }
          if (targetVillageInfo.tile_type === 'oasis') {
            errors.push('Troops can not be relocated to oasis');
          }
        } else {
          errors.push('Target tile does not exist');
        }

        return errors;
      },
      duration: () => {
        return getMovementDuration(database, () => {
          return getTravelDuration(database, event);
        });
      },
      afterInsert: () => {
        const { originTileId, troops } = event;

        dispatchTroops(database, originTileId, troops);
      },
    }),
    resolveRelocationMovement,
  );
