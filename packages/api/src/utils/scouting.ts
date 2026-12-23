import { PLAYER_ID } from '@pillage-first/game-assets/player';
import { getUnitDefinition } from '@pillage-first/game-assets/utils/units';
import type { ScoutingTarget } from '@pillage-first/types/models/game-event';
import type { DbFacade } from '@pillage-first/utils/facades/database';
import {
  calculateScoutingLossRate,
  isScout,
  type ScoutingTroop,
} from '@pillage-first/utils/game/scouting';
import type { CreateEvents, ResolverResult } from '../http/events/resolver';
import { selectVillageDefensiveStructuresQuery } from '../queries/battle-queries';
import {
  creditEnemyCasualties,
  getLosses,
  sumUnitAmounts,
} from './battle-aftermath';
import {
  getCombatParticipants,
  type MovementParticipant,
  type OffensiveMovement,
} from './combat';
import { reactToHostileAct } from './npc-reactions';
import { scheduleNpcRecovery } from './npc-recovery';
import { removeTroopWheatConsumption } from './reinforcements';
import { insertScoutingReport } from './report';
import { calculateResourceSiteResourcesAt } from './resource-site';
import { sendTroopsHome } from './troop-movements';
import { getWorldItemOnTile } from './world-items';
import {
  type BattleTargetRow,
  defensiveStructureRowSchema,
} from './zod/battle-schemas';

type ScoutingReport = Parameters<typeof insertScoutingReport>[1];

type ScoutingIntelligence = Pick<
  ScoutingReport,
  'resources' | 'itemId' | 'itemAmount' | 'defensiveStructures'
>;

const toScoutingTroops = (
  participants: readonly MovementParticipant[],
): ScoutingTroop[] => {
  return participants.flatMap(({ troops }) =>
    troops.map(({ unitId, amount, smithyImprovementLevel }) => ({
      definition: getUnitDefinition(unitId),
      amount,
      smithyImprovementLevel,
    })),
  );
};

const gatherIntelligence = (
  database: DbFacade,
  scoutingTarget: ScoutingTarget,
  { tileId, tileType, villageId }: BattleTargetRow,
  timestamp: number,
): ScoutingIntelligence => {
  if (scoutingTarget === 'defensiveStructures') {
    // Buildings of the occupying village don't protect its oases.
    if (tileType === 'oasis') {
      return {};
    }

    return {
      defensiveStructures: database.selectObjects({
        sql: selectVillageDefensiveStructuresQuery,
        bind: { $village_id: villageId },
        schema: defensiveStructureRowSchema,
      }),
    };
  }

  const { currentWood, currentClay, currentIron, currentWheat } =
    calculateResourceSiteResourcesAt(database, tileId, timestamp);
  const worldItem = getWorldItemOnTile(database, tileId);

  return {
    resources: {
      wood: currentWood,
      clay: currentClay,
      iron: currentIron,
      wheat: currentWheat,
    },
    itemId: worldItem?.itemId,
    itemAmount: worldItem?.amount,
  };
};

export const resolveScouting = (
  database: DbFacade,
  event: OffensiveMovement,
  scoutingTarget: ScoutingTarget,
  target: BattleTargetRow,
  createEvents: CreateEvents,
): ResolverResult => {
  const { villageId, originTileId, targetTileId, resolvesAt } = event;

  const { attacker, defender, reinforcements } = getCombatParticipants(
    database,
    event,
  );

  const defendingTroops = toScoutingTroops([defender, ...reinforcements]);
  const lossRate = calculateScoutingLossRate(
    toScoutingTroops([attacker]),
    defendingTroops,
  );

  const scouts = attacker.troops.map(({ unitId, amount }) => ({
    unitId,
    amountBefore: amount,
    amountAfter: amount - Math.round(amount * lossRate),
  }));

  const losses = sumUnitAmounts(
    scouts,
    ({ amountBefore, amountAfter }) => amountBefore - amountAfter,
  );
  const survivors = sumUnitAmounts(scouts, ({ amountAfter }) => amountAfter);
  const isSuccessful = Object.keys(survivors).length > 0;

  removeTroopWheatConsumption(database, losses, originTileId, resolvesAt);

  const report = {
    timestamp: resolvesAt,
    originTileId,
    targetTileId,
    successful: isSuccessful,
    target: scoutingTarget,
    attacker: { tribe: attacker.tribe, units: scouts },
    defender: {
      playerId: defender.ownerId,
      tribe: defender.tribe,
      units: defender.troops,
      reinforcements: reinforcements.map(({ tileId, tribe, troops }) => ({
        tileId,
        tribe,
        units: troops,
      })),
    },
    ...(isSuccessful &&
      gatherIntelligence(database, scoutingTarget, target, resolvesAt)),
  } satisfies Partial<ScoutingReport>;

  if (attacker.ownerId === PLAYER_ID) {
    insertScoutingReport(database, {
      ...report,
      villageId,
      perspective: 'attacker',
      outcome: `scoutAttacker${getLosses(scouts)}`,
    });
  }

  // Scouts can only be noticed by other scouts.
  const areScoutsNoticed = defendingTroops.some(({ definition, amount }) => {
    return amount > 0 && isScout(definition);
  });

  if (defender.ownerId === PLAYER_ID && areScoutsNoticed) {
    insertScoutingReport(database, {
      ...report,
      villageId: target.villageId!,
      perspective: 'defender',
      outcome: 'scoutDefenderNoLoss',
    });

    creditEnemyCasualties(database, losses, resolvesAt);
  }

  sendTroopsHome(database, createEvents, event, survivors);

  if (
    attacker.ownerId === PLAYER_ID &&
    target.villageId !== null &&
    areScoutsNoticed
  ) {
    reactToHostileAct(database, createEvents, {
      act: 'scouting',
      originVillageId: villageId,
      attackedVillageId: target.villageId,
      timestamp: resolvesAt,
    });
  }

  scheduleNpcRecovery(database, createEvents, [villageId], resolvesAt);

  return {
    affectedVillageIds: [...new Set([villageId, target.villageId])],
    affectedTileIds: [originTileId, targetTileId],
  };
};
