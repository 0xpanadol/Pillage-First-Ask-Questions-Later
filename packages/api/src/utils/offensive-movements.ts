import { PLAYER_ID } from '@pillage-first/game-assets/player';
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
  selectMovementTargetExistsQuery,
  selectMovementTargetIsVillageOrOasisQuery,
} from '../queries/troop-movement-queries';
import { selectVillageIdAndTileIdQuery } from '../queries/village-queries';
import { getAnimalCaptureErrors, resolveAnimalCapture } from './animal-capture';
import { resolveBattle } from './battle';
import type { OffensiveMovement, OffensiveMovementType } from './combat';
import { isPlayerLeftAloneAt } from './gameplay-settings';
import { resolveScouting } from './scouting';
import { getCatapultTargetErrors } from './siege';
import {
  getFriendlyMovementTarget,
  getMovementDuration,
  getTravelDuration,
  turnBackTroops,
} from './troop-movements';
import { dispatchTroops } from './troops';
import { getVillagePlayerId, getVillageTileId } from './village';
import { battleTargetRowSchema } from './zod/battle-schemas';
import { coercedBooleanSchema } from './zod/primitive-schemas';

export const createOffensiveMovementRules = (
  database: DbFacade,
  event: EventCreationArgs<OffensiveMovementType>,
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

    if (getFriendlyMovementTarget(database, event)?.is_player_target) {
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

    return [
      ...errors,
      ...getCatapultTargetErrors(database, event),
      ...getAnimalCaptureErrors(database, event),
    ];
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
  const {
    villageId,
    targetTileId,
    scoutingTarget,
    heroOasisAnimalAction,
    resolvesAt,
  } = event;

  const target = database.selectObject({
    sql: selectVillageIdAndTileIdQuery,
    bind: { $tile_id: targetTileId },
    schema: battleTargetRowSchema,
  })!;

  const isTargetGone = target.tileType !== 'oasis' && target.villageId === null;
  const defenderId =
    target.villageId === null
      ? null
      : getVillagePlayerId(database, target.villageId);
  const isOwnTarget = defenderId === getVillagePlayerId(database, villageId);
  const isTargetLeftAlone =
    defenderId === PLAYER_ID && isPlayerLeftAloneAt(database, resolvesAt);

  if (isTargetGone || isOwnTarget || isTargetLeftAlone) {
    return turnBackTroops(database, createEvents, event);
  }

  if (heroOasisAnimalAction === 'capture') {
    return resolveAnimalCapture(database, event, target, createEvents);
  }

  return scoutingTarget === undefined
    ? resolveBattle(database, event, target, createEvents)
    : resolveScouting(database, event, scoutingTarget, target, createEvents);
};
