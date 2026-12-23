import type { NpcAggression } from '@pillage-first/types/models/gameplay-settings';
import type { ReputationLevel } from '@pillage-first/types/models/reputation';

const HOUR_IN_MILLISECONDS = 60 * 60 * 1000;

export const DEFAULT_NPC_AGGRESSION: NpcAggression = 'normal';

// All durations are divided by the speed of the game world.
export const BEGINNERS_PROTECTION_DURATION = 72 * HOUR_IN_MILLISECONDS;

export const NPC_ACTIVITY_MIN_INTERVAL = HOUR_IN_MILLISECONDS;
export const NPC_ACTIVITY_MAX_INTERVAL = 3 * HOUR_IN_MILLISECONDS;

export const NPC_RECOVERY_INTERVAL = 3 * HOUR_IN_MILLISECONDS;

// Share of the full garrison and of the cages that is replaced at a time.
export const NPC_RECOVERY_RATE = 0.05;
export const NPC_REBUILT_LEVELS_PER_RECOVERY = 3;

// NPC players ignore everything further away than this share of the map size.
export const NPC_REACH = 0.3;

export const npcTroopShares = {
  scouting: [0.2, 0.5],
  raid: [0.5, 0.8],
  attack: [0.8, 1],
  reinforcement: [0.2, 0.4],
} as const;

// Share of their resources that NPC players are willing to part with.
export const npcGiftShare = [0.1, 0.25] as const;

export const NPC_MAX_OFFENSIVES_PER_ACTIVITY = 5;
export const NPC_MAX_ALLIES_PER_ATTACK = 3;
export const NPC_MIN_ARMY_SIZE = 5;

export const NPC_SCOUTING_CHANCE = 0.15;

type AggressionRules = {
  // How likely it is for a village to be targeted each time NPC players act.
  offensiveChance: number;
  // Population of the largest village that attacks, compared to its target.
  maxPopulationRatio: number;
};

export const npcAggressionRules: Record<NpcAggression, AggressionRules> = {
  peaceful: { offensiveChance: 0, maxPopulationRatio: 0 },
  normal: { offensiveChance: 0.15, maxPopulationRatio: 1.5 },
  aggressive: { offensiveChance: 0.35, maxPopulationRatio: 3 },
};

// Much smaller villages know better than to provoke their neighbour.
export const NPC_MIN_POPULATION_RATIO = 0.25;

type EnemyBehaviour = {
  weight: number;
  attackChance: number;
  retaliationChance: number;
  siegeUnits: ('siege-ram' | 'siege-catapult')[];
};

// Factions that aren't listed never attack.
export const npcEnemyBehaviours = new Map<ReputationLevel, EnemyBehaviour>([
  [
    'unfriendly',
    { weight: 1, attackChance: 0, retaliationChance: 0.02, siegeUnits: [] },
  ],
  [
    'hostile',
    {
      weight: 2,
      attackChance: 0.25,
      retaliationChance: 0.05,
      siegeUnits: ['siege-ram'],
    },
  ],
  [
    'hated',
    {
      weight: 4,
      attackChance: 0.5,
      retaliationChance: 0.1,
      siegeUnits: ['siege-ram', 'siege-catapult'],
    },
  ],
]);

type AllyBehaviour = {
  weight: number;
  reinforcementChance: number;
  giftChance: number;
};

// Factions that aren't listed never help.
export const npcAllyBehaviours = new Map<ReputationLevel, AllyBehaviour>([
  ['friendly', { weight: 1, reinforcementChance: 0.05, giftChance: 0.01 }],
  ['respected', { weight: 2, reinforcementChance: 0.1, giftChance: 0.02 }],
  ['honored', { weight: 3, reinforcementChance: 0.2, giftChance: 0.04 }],
  ['ecstatic', { weight: 4, reinforcementChance: 0.3, giftChance: 0.08 }],
]);
