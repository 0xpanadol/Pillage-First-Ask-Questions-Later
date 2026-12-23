import { getUnitDefinition } from '@pillage-first/game-assets/utils/units';
import type {
  BattleOutcome,
  OasisCaptureFailureReason,
  VillageConquestFailureReason,
} from '@pillage-first/types/models/battle';
import {
  type TroopAmounts,
  troopEntries,
} from '@pillage-first/types/models/troop';
import type { AdministratorUnit } from '@pillage-first/types/models/unit';
import type { DbFacade } from '@pillage-first/utils/facades/database';
import {
  getLoyaltyReductionRange,
  isAdministrator,
} from '@pillage-first/utils/game/conquest';
import { calculateOasisLoyaltyReduction } from '@pillage-first/utils/game/oasis';
import { randomInt } from '@pillage-first/utils/math';
import { selectIsPlayerHoldingLargeCelebrationQuery } from '../queries/conquest-queries';
import { selectCombatDefensesQuery } from '../queries/troop-movement-queries';
import { getAdministratorEffectiveness } from './brewery';
import type { OffensiveMovement } from './combat';
import { hasCulturePointsForNextVillage } from './culture-points';
import { lowerLoyalty, restoreLoyalty } from './loyalty';
import {
  getOasisOccupation,
  hasFreeOasisSlot,
  occupyOasisForVillage,
} from './oasis';
import { getVillagePlayerId } from './village';
import { getSuccessorVillage } from './village-removal';
import {
  type BattleTargetRow,
  combatDefensesSchema,
} from './zod/battle-schemas';
import { coercedBooleanSchema } from './zod/primitive-schemas';

type ConquestAttempt = Pick<
  BattleOutcome,
  'loyaltyBefore' | 'loyaltyAfter' | 'conquest'
>;

export type BattleAftermath = {
  survivors: TroopAmounts;
  isTargetDefeated: boolean;
};

type Administrators = {
  definition: AdministratorUnit;
  amount: number;
};

const noConquestAttempt: ConquestAttempt = {
  loyaltyBefore: null,
  loyaltyAfter: null,
  conquest: null,
};

export const getAdministrators = (troops: TroopAmounts): Administrators[] => {
  return troopEntries(troops).flatMap(([unitId, amount]) => {
    const definition = getUnitDefinition(unitId);

    return isAdministrator(definition) ? [{ definition, amount }] : [];
  });
};

const isPlayerHoldingLargeCelebration = (
  database: DbFacade,
  playerId: number,
  timestamp: number,
): boolean => {
  return database.selectValue({
    sql: selectIsPlayerHoldingLargeCelebrationQuery,
    bind: { $player_id: playerId, $timestamp: timestamp },
    schema: coercedBooleanSchema,
  })!;
};

const rollLoyaltyReduction = (
  administrators: Administrators[],
  isAttackerCelebrating: boolean,
  isDefenderCelebrating: boolean,
): number => {
  let loyaltyReduction = 0;

  for (const { definition, amount } of administrators) {
    const [min, max] = getLoyaltyReductionRange(
      definition,
      isAttackerCelebrating,
      isDefenderCelebrating,
    );

    for (let i = 0; i < amount; i += 1) {
      loyaltyReduction += randomInt(min, max);
    }
  }

  return loyaltyReduction;
};

const getVillageConquestObstacle = (
  database: DbFacade,
  { villageId, resolvesAt }: OffensiveMovement,
  targetVillageId: number,
  { survivors, isTargetDefeated }: BattleAftermath,
): VillageConquestFailureReason | null => {
  if (getAdministrators(survivors).length === 0) {
    return 'no-surviving-administrator';
  }

  if (!isTargetDefeated) {
    return 'defenders-survived';
  }

  const { residenceLevel } = database.selectObject({
    sql: selectCombatDefensesQuery,
    bind: { $village_id: targetVillageId },
    schema: combatDefensesSchema,
  })!;

  if (residenceLevel > 0) {
    return 'administration-building-present';
  }

  if (!getSuccessorVillage(database, targetVillageId)) {
    return 'target-is-last-village';
  }

  const attackerId = getVillagePlayerId(database, villageId);

  return hasCulturePointsForNextVillage(database, resolvesAt, attackerId)
    ? null
    : 'insufficient-culture-points';
};

// Villages can only be persuaded by administrators that survived an attack.
const attemptVillageConquest = (
  database: DbFacade,
  event: OffensiveMovement,
  targetVillageId: number,
  aftermath: BattleAftermath,
): ConquestAttempt => {
  const { type, villageId, targetTileId, troops, resolvesAt } = event;

  if (
    type !== 'troopMovementAttack' ||
    getAdministrators(troops).length === 0
  ) {
    return noConquestAttempt;
  }

  const obstacle = getVillageConquestObstacle(
    database,
    event,
    targetVillageId,
    aftermath,
  );

  if (obstacle !== null) {
    return {
      ...noConquestAttempt,
      conquest: {
        target: 'village',
        succeeded: false,
        failureReason: obstacle,
      },
    };
  }

  const attackerId = getVillagePlayerId(database, villageId);
  const defenderId = getVillagePlayerId(database, targetVillageId);

  const loyaltyReduction =
    rollLoyaltyReduction(
      getAdministrators(aftermath.survivors),
      isPlayerHoldingLargeCelebration(database, attackerId, resolvesAt),
      isPlayerHoldingLargeCelebration(database, defenderId, resolvesAt),
    ) * getAdministratorEffectiveness(database, attackerId, resolvesAt);

  const loyalty = lowerLoyalty(
    database,
    targetTileId,
    Math.round(loyaltyReduction),
    resolvesAt,
  );
  const succeeded = loyalty.loyaltyAfter === 0;

  return {
    ...loyalty,
    conquest: {
      target: 'village',
      succeeded,
      failureReason: succeeded ? null : 'loyalty-not-zero',
    },
  };
};

const getOasisCaptureObstacle = (
  database: DbFacade,
  villageId: number,
  { survivors, isTargetDefeated }: BattleAftermath,
): OasisCaptureFailureReason | null => {
  if (survivors.HERO === undefined) {
    return 'no-surviving-hero';
  }

  if (!isTargetDefeated) {
    return 'defenders-survived';
  }

  return hasFreeOasisSlot(database, villageId) ? null : 'no-free-oasis-slot';
};

// Wild oases give in at once. Occupied ones stay loyal to their village for as
// long as it doesn't have to share its attention between many of them.
const attemptOasisCapture = (
  database: DbFacade,
  { type, villageId, targetTileId, resolvesAt }: OffensiveMovement,
  target: BattleTargetRow,
  aftermath: BattleAftermath,
): ConquestAttempt => {
  if (type !== 'troopMovementOasisOccupation') {
    return noConquestAttempt;
  }

  const obstacle = getOasisCaptureObstacle(database, villageId, aftermath);

  if (obstacle !== null) {
    return {
      ...noConquestAttempt,
      conquest: { target: 'oasis', succeeded: false, failureReason: obstacle },
    };
  }

  const loyalty = lowerLoyalty(
    database,
    targetTileId,
    target.villageId === null
      ? 100
      : calculateOasisLoyaltyReduction(
          getOasisOccupation(database, target.villageId).occupiedOases,
        ),
    resolvesAt,
  );
  const succeeded = loyalty.loyaltyAfter === 0;

  if (succeeded) {
    occupyOasisForVillage(database, villageId, targetTileId, resolvesAt);
    restoreLoyalty(database, targetTileId, resolvesAt);
  }

  return {
    ...loyalty,
    conquest: {
      target: 'oasis',
      succeeded,
      failureReason: succeeded ? null : 'loyalty-not-zero',
    },
  };
};

export const attemptConquest = (
  database: DbFacade,
  event: OffensiveMovement,
  target: BattleTargetRow,
  aftermath: BattleAftermath,
  isTargetDestroyed: boolean,
): ConquestAttempt => {
  if (target.tileType === 'oasis') {
    return attemptOasisCapture(database, event, target, aftermath);
  }

  return target.villageId === null || isTargetDestroyed
    ? noConquestAttempt
    : attemptVillageConquest(database, event, target.villageId, aftermath);
};
