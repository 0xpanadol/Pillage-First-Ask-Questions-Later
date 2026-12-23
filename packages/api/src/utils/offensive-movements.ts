import { getUnitDefinition } from '@pillage-first/game-assets/utils/units';
import type { UnitId } from '@pillage-first/types/models/unit';
import type { DbFacade } from '@pillage-first/utils/facades/database';
import { isScout } from '@pillage-first/utils/game/scouting';
import type {
  CreateEvents,
  EventCreationArgs,
  ResolverResult,
} from '../http/events/resolver';
import {
  selectFriendlyMovementTargetQuery,
  selectMovementTargetExistsQuery,
  selectMovementTargetIsVillageOrOasisQuery,
} from '../queries/troop-movement-queries';
import { selectVillageIdAndTileIdQuery } from '../queries/village-queries';
import { resolveBattle } from './battle';
import { sendTroopsHome } from './battle-aftermath';
import type { OffensiveMovement } from './combat';
import { resolveScouting } from './scouting';
import { getMovementDuration, getTravelDuration } from './troop-movements';
import { dispatchTroops } from './troops';
import { getVillagePlayerId, getVillageTileId } from './village';
import { battleTargetRowSchema } from './zod/battle-schemas';
import { coercedBooleanSchema } from './zod/primitive-schemas';
import { troopTargetRowSchema } from './zod/troop-movement-schemas';

export const createOffensiveMovementRules = (
  database: DbFacade,
  event: EventCreationArgs<'troopMovementAttack' | 'troopMovementRaid'>,
) => ({
  validate: () => {
    const { villageId, originTileId, targetTileId, troops, scoutingTarget } =
      event;

    const errors: string[] = [];

    if (getVillageTileId(database, villageId) !== originTileId) {
      errors.push('Troops can only be sent from their own village');
    }

    const tileExists = database.selectValue({
      sql: selectMovementTargetExistsQuery,
      bind: { $target_tile_id: targetTileId },
      schema: coercedBooleanSchema,
    });

    if (!tileExists) {
      errors.push('Target tile does not exist');
    }

    const isVillageOrOasis = database.selectValue({
      sql: selectMovementTargetIsVillageOrOasisQuery,
      bind: { $target_tile_id: targetTileId },
      schema: coercedBooleanSchema,
    });

    if (!isVillageOrOasis) {
      errors.push('Target must be a village or an oasis');
    }

    const isOwnTarget = database.selectObject({
      sql: selectFriendlyMovementTargetQuery,
      bind: {
        $target_tile_id: targetTileId,
        $village_id: villageId,
        $player_id: getVillagePlayerId(database, villageId),
      },
      schema: troopTargetRowSchema,
    })?.is_player_target;

    if (isOwnTarget) {
      errors.push('Own villages and oases cannot be attacked');
    }

    const unitIds = Object.keys(troops) as UnitId[];
    const isScoutingParty = unitIds.every((unitId) => {
      return isScout(getUnitDefinition(unitId));
    });

    if (isScoutingParty && scoutingTarget === undefined) {
      errors.push('Scouts need to know what to look for');
    }

    if (!isScoutingParty && scoutingTarget !== undefined) {
      errors.push('Only scouts can scout a target');
    }

    return errors;
  },
  duration: () => {
    return getMovementDuration(database, () => {
      return getTravelDuration(database, event);
    });
  },
  afterInsert: () => {
    dispatchTroops(database, event.originTileId, event.troops);
  },
});

export const resolveOffensiveMovement = (
  database: DbFacade,
  event: OffensiveMovement,
  createEvents: CreateEvents,
): ResolverResult => {
  const { villageId, originTileId, targetTileId, troops, scoutingTarget } =
    event;

  const target = database.selectObject({
    sql: selectVillageIdAndTileIdQuery,
    bind: { $tile_id: targetTileId },
    schema: battleTargetRowSchema,
  })!;

  const isTargetGone = target.tileType !== 'oasis' && target.villageId === null;
  const isOwnTarget =
    target.villageId !== null &&
    getVillagePlayerId(database, target.villageId) ===
      getVillagePlayerId(database, villageId);

  // The target can be destroyed or change owners before the troops arrive.
  if (isTargetGone || isOwnTarget) {
    sendTroopsHome(database, createEvents, event, troops);

    return {
      affectedVillageIds: [villageId],
      affectedTileIds: [originTileId, targetTileId],
    };
  }

  return scoutingTarget === undefined
    ? resolveBattle(database, event, target, createEvents)
    : resolveScouting(database, event, scoutingTarget, target, createEvents);
};
