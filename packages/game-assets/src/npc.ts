import type {
  EditableGameplaySettings,
  NpcAggression,
} from '@pillage-first/types/models/gameplay-settings';
import type { ReputationLevel } from '@pillage-first/types/models/reputation';

const HOUR_IN_MILLISECONDS = 60 * 60 * 1000;

export const defaultGameplaySettings: EditableGameplaySettings = {
  npcAggression: 'normal',
  areAttacksWhileAwayEnabled: true,
};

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

export const NPC_NEARBY_TRADE_OFFER_AMOUNT = 40;
export const NPC_TRADE_OFFER_MIN_DURATION = 2 * HOUR_IN_MILLISECONDS;
export const NPC_TRADE_OFFER_MAX_DURATION = 24 * HOUR_IN_MILLISECONDS;

// NPC players never offer more than this share of what they have.
export const NPC_MAX_TRADED_STOCK_SHARE = 0.5;
export const npcTradeAmountShare = [0.2, 1] as const;

// How many NPC players consider an offer of the player each time they act.
export const NPC_MAX_BUYERS_PER_TRADE_OFFER = 3;

// How much NPC players want to receive for each resource they give away.
// Factions that aren't listed don't trade with the player.
export const npcTradeRatios = new Map<
  ReputationLevel,
  readonly [min: number, max: number]
>([
  ['neutral', [1.2, 2]],
  ['friendly', [1.1, 1.6]],
  ['respected', [1, 1.4]],
  ['honored', [0.9, 1.2]],
  ['ecstatic', [0.8, 1.1]],
]);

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
