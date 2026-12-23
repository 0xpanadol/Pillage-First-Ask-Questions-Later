import {
  GIFTED_RESOURCES_PER_REPUTATION_POINT,
  MAX_REPUTATION,
  reputationLevels,
} from '@pillage-first/game-assets/reputation';
import type { ReputationLevel } from '@pillage-first/types/models/reputation';

const entries = [...reputationLevels.entries()];

export const getReputationLevel = (value: number | null): ReputationLevel => {
  if (value === null) {
    return 'player';
  }

  // Iterate from highest threshold to lowest to find the first matching level
  for (const [level, threshold] of entries) {
    if (value >= threshold) {
      return level;
    }
  }

  return 'hated';
};

// How far away the next better level is. There's nothing better than the first.
export const getReputationProgress = (reputation: number) => {
  const index = entries.findIndex(([, threshold]) => reputation >= threshold);
  const [, currentThreshold] = entries[index];
  const [nextLevel, nextThreshold] = entries[index - 1] ?? [
    null,
    MAX_REPUTATION,
  ];

  return {
    nextLevel,
    missingReputation: nextThreshold - reputation,
    percentage:
      ((reputation - currentThreshold) / (nextThreshold - currentThreshold)) *
      100,
  };
};

export const calculateGiftReputationGain = (
  giftedResourceAmount: number,
): number => {
  return Math.floor(
    giftedResourceAmount / GIFTED_RESOURCES_PER_REPUTATION_POINT,
  );
};
