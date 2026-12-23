import type { GameEvent } from '@pillage-first/types/models/game-event';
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
import type { TroopTarget } from '../../../utils/zod/troop-movement-schemas';
import { defineEventResolver, type Resolver } from '../resolver';

const isReinforceable = ({
  is_player_target,
  is_ally_target,
}: TroopTarget): boolean => {
  return is_player_target === true || is_ally_target === true;
};

const resolveReinforcementMovement: Resolver<
  GameEvent<'troopMovementReinforcements'>
> = (database, args, createEvents) => {
  const { originTileId, targetTileId, troops, resolvesAt, villageId } = args;

  const target = getFriendlyMovementTarget(database, args);

  if (!target || !isReinforceable(target)) {
    return turnBackTroops(database, createEvents, args);
  }

  insertMovementReport(database, {
    ...args,
    // Allies don't keep reports, so it's up to the village they came to.
    villageId: target.is_player_target ? villageId : target.owning_village_id!,
    movementType: 'reinforcement',
  });

  addTroops(database, targetTileId, originTileId, troops);

  if (target.tile_type !== 'oasis') {
    moveTroopWheatConsumption(
      database,
      troops,
      originTileId,
      targetTileId,
      resolvesAt,
    );
  }

  return {
    affectedVillageIds: [
      villageId,
      target.tile_type === 'oasis' ? null : target.owning_village_id,
    ],
    affectedTileIds: [originTileId, targetTileId],
  };
};

export const reinforcementMovementResolver =
  defineEventResolver<'troopMovementReinforcements'>(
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

          if (!isReinforceable(targetVillageInfo)) {
            errors.push('Target tile must belong to you');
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
    resolveReinforcementMovement,
  );
