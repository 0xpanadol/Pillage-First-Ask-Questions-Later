import {
  GIFTED_RESOURCES_PER_REPUTATION_POINT,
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

export const calculateGiftReputationGain = (
  giftedResourceAmount: number,
): number => {
  return Math.floor(
    giftedResourceAmount / GIFTED_RESOURCES_PER_REPUTATION_POINT,
  );
};
