import type { ReputationLevel } from '@pillage-first/types/models/reputation';

export const reputationLevels = new Map<ReputationLevel, number>([
  ['ecstatic', 63_000],
  ['honored', 57_000],
  ['respected', 48_000],
  ['friendly', 45_000],
  ['neutral', 42_000],
  ['unfriendly', 39_000],
  ['hostile', 36_000],
  ['hated', 0],
]);

export const MAX_REPUTATION = 64_000;

// How factions react to what the player does to one of their villages.
export const reputationChanges = {
  scouting: -10,
  raid: -25,
  attack: -50,
  villageLoss: -1500,
} as const;

// Factions don't forget who helped them out, either.
export const GIFTED_RESOURCES_PER_REPUTATION_POINT = 50;
