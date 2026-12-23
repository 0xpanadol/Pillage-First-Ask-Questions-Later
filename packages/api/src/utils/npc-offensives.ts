import {
  NPC_MAX_OFFENSIVES_PER_ACTIVITY,
  NPC_MIN_ARMY_SIZE,
  NPC_MIN_POPULATION_RATIO,
  NPC_SCOUTING_CHANCE,
  npcEnemyBehaviours,
  npcTroopShares,
} from '@pillage-first/game-assets/npc';
import { scoutingTargetSchema } from '@pillage-first/types/models/game-event';
import type { ReputationLevel } from '@pillage-first/types/models/reputation';
import {
  getTroopAmount,
  type TroopAmounts,
} from '@pillage-first/types/models/troop';
import type { DbFacade } from '@pillage-first/utils/facades/database';
import { isScout } from '@pillage-first/utils/game/scouting';
import {
  randomArrayElement,
  randomArrayElements,
  randomWeightedArrayElement,
} from '@pillage-first/utils/random';
import type { CreateEvents, EventCreationArgs } from '../http/events/resolver';
import type { OffensiveMovementType } from './combat';
import { getNpcAggressionRulesAt } from './gameplay-settings';
import { getHomeTroops, isOffensiveUnit, pickTroops } from './npc-army';
import {
  getNpcNeighbours,
  getPlayerVillage,
  type NpcNeighbour,
} from './npc-neighbours';
import { sendNpcReinforcements } from './npc-support';
import { calculateMovementDuration } from './troop-movements';
import type { PlayerVillage } from './zod/npc-schemas';

type OffensivePlan = Pick<
  EventCreationArgs<OffensiveMovementType>,
  'type' | 'troops' | 'scoutingTarget'
>;

const planOffensive = (
  homeTroops: TroopAmounts,
  reputationLevel: ReputationLevel,
): OffensivePlan | null => {
  if (Math.random() < NPC_SCOUTING_CHANCE) {
    const scouts = pickTroops(homeTroops, isScout, npcTroopShares.scouting);

    if (getTroopAmount(scouts) > 0) {
      return {
        type: 'troopMovementRaid',
        troops: scouts,
        scoutingTarget: randomArrayElement(scoutingTargetSchema.options),
      };
    }
  }

  const { attackChance, siegeUnits } = npcEnemyBehaviours.get(reputationLevel)!;
  const isAttack = Math.random() < attackChance;

  const army = pickTroops(
    homeTroops,
    isOffensiveUnit,
    isAttack ? npcTroopShares.attack : npcTroopShares.raid,
  );

  if (getTroopAmount(army) < NPC_MIN_ARMY_SIZE) {
    return null;
  }

  if (!isAttack) {
    return { type: 'troopMovementRaid', troops: army };
  }

  const siegeTrain = pickTroops(
    homeTroops,
    ({ tier }) => siegeUnits.some((siegeUnit) => siegeUnit === tier),
    npcTroopShares.attack,
  );

  return { type: 'troopMovementAttack', troops: { ...army, ...siegeTrain } };
};

const isEnemy = ({ reputationLevel }: NpcNeighbour): boolean => {
  return npcEnemyBehaviours.has(reputationLevel);
};

const getPotentialAttackers = (
  neighbours: NpcNeighbour[],
  target: PlayerVillage,
  maxPopulationRatio: number,
): NpcNeighbour[] => {
  return neighbours.filter((neighbour) => {
    const populationRatio = neighbour.population / target.population;

    return (
      isEnemy(neighbour) &&
      populationRatio >= NPC_MIN_POPULATION_RATIO &&
      populationRatio <= maxPopulationRatio
    );
  });
};

const launchNpcOffensive = (
  database: DbFacade,
  createEvents: CreateEvents,
  attackers: NpcNeighbour[],
  neighbours: NpcNeighbour[],
  target: PlayerVillage,
  startsAt: number,
): boolean => {
  const attacker = randomWeightedArrayElement(
    attackers.filter(({ hasRallyPoint }) => hasRallyPoint),
    ({ reputationLevel, distance }) => {
      return npcEnemyBehaviours.get(reputationLevel)!.weight / distance;
    },
  );

  if (!attacker) {
    return false;
  }

  const plan = planOffensive(
    getHomeTroops(database, attacker.tileId),
    attacker.reputationLevel,
  );

  if (!plan) {
    return false;
  }

  const movement = {
    ...plan,
    villageId: attacker.id,
    originTileId: attacker.tileId,
    targetTileId: target.tileId,
    startsAt,
  };
  const duration = calculateMovementDuration(database, movement);

  createEvents<OffensiveMovementType>(database, { ...movement, duration });

  // Nobody notices scouts before they arrive.
  if (plan.scoutingTarget === undefined) {
    sendNpcReinforcements(
      database,
      createEvents,
      neighbours,
      target,
      startsAt,
      duration,
    );
  }

  return true;
};

export const launchNpcOffensives = (
  database: DbFacade,
  createEvents: CreateEvents,
  playerVillages: PlayerVillage[],
  timestamp: number,
): PlayerVillage[] => {
  const { offensiveChance, maxPopulationRatio } = getNpcAggressionRulesAt(
    database,
    timestamp,
  );
  const targets = randomArrayElements(
    playerVillages.filter(() => Math.random() < offensiveChance),
    NPC_MAX_OFFENSIVES_PER_ACTIVITY,
  );

  return targets.filter((target) => {
    const neighbours = getNpcNeighbours(database, target);

    return launchNpcOffensive(
      database,
      createEvents,
      getPotentialAttackers(neighbours, target, maxPopulationRatio),
      neighbours,
      target,
      timestamp,
    );
  });
};

// Factions that already dislike the player don't always let an attack slide.
export const retaliate = (
  database: DbFacade,
  createEvents: CreateEvents,
  {
    originVillageId,
    attackedVillageId,
    factionId,
    reputationLevel,
    timestamp,
  }: {
    originVillageId: number;
    attackedVillageId: number;
    factionId: number;
    reputationLevel: ReputationLevel;
    timestamp: number;
  },
): void => {
  const retaliationChance =
    npcEnemyBehaviours.get(reputationLevel)?.retaliationChance ?? 0;

  if (Math.random() >= retaliationChance) {
    return;
  }

  const { maxPopulationRatio } = getNpcAggressionRulesAt(database, timestamp);

  if (maxPopulationRatio === 0) {
    return;
  }

  const target = getPlayerVillage(database, originVillageId)!;
  const neighbours = getNpcNeighbours(database, target);

  launchNpcOffensive(
    database,
    createEvents,
    getPotentialAttackers(neighbours, target, maxPopulationRatio).filter(
      (attacker) => {
        return (
          attacker.factionId === factionId && attacker.id !== attackedVillageId
        );
      },
    ),
    neighbours,
    target,
    timestamp,
  );
};

// Developer tools skip the rules that would otherwise hold NPC players back.
export const provokeNpcOffensive = (
  database: DbFacade,
  createEvents: CreateEvents,
  villageId: number,
  timestamp: number,
): void => {
  const target = getPlayerVillage(database, villageId);

  if (!target) {
    throw new Error('Village does not belong to player');
  }

  const neighbours = getNpcNeighbours(database, target);

  const isLaunched = launchNpcOffensive(
    database,
    createEvents,
    neighbours.filter(isEnemy),
    neighbours,
    target,
    timestamp,
  );

  if (!isLaunched) {
    throw new Error('Nobody is able to attack this village');
  }
};
