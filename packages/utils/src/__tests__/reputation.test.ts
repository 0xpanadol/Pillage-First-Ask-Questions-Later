import { describe, expect, test } from 'vitest';
import {
  MAX_REPUTATION,
  reputationLevels,
} from '@pillage-first/game-assets/reputation';
import {
  calculateGiftReputationGain,
  getReputationLevel,
  getReputationProgress,
} from '../reputation';

describe(getReputationLevel, () => {
  const entries = [...reputationLevels.entries()]; // ordered: highest -> lowest

  test('returns "player" for null value', () => {
    expect(getReputationLevel(null)).toBe('player');
  });

  test('exact thresholds map to their levels', () => {
    for (const [level, threshold] of entries) {
      expect(getReputationLevel(threshold)).toBe(level);
    }
  });

  test('values just below a threshold map to the next lower level', () => {
    for (let i = 0; i < entries.length - 1; i += 1) {
      const [, threshold] = entries[i];
      const [nextLevel] = entries[i + 1];

      expect(getReputationLevel(threshold - 1)).toBe(nextLevel);
    }
  });

  test('negative values are "hated"', () => {
    expect(getReputationLevel(-1)).toBe('hated');
  });
});

describe(getReputationProgress, () => {
  test('starts over at the threshold of each level', () => {
    expect(getReputationProgress(0)).toStrictEqual({
      nextLevel: 'hostile',
      missingReputation: 36_000,
      percentage: 0,
    });
    expect(getReputationProgress(42_000)).toStrictEqual({
      nextLevel: 'friendly',
      missingReputation: 3000,
      percentage: 0,
    });
  });

  test('is measured towards the next better level', () => {
    expect(getReputationProgress(43_500)).toStrictEqual({
      nextLevel: 'friendly',
      missingReputation: 1500,
      percentage: 50,
    });
    expect(getReputationProgress(44_999).missingReputation).toBe(1);
  });

  test('ends at the highest possible reputation', () => {
    expect(getReputationProgress(63_250)).toStrictEqual({
      nextLevel: null,
      missingReputation: 750,
      percentage: 25,
    });
    expect(getReputationProgress(MAX_REPUTATION)).toStrictEqual({
      nextLevel: null,
      missingReputation: 0,
      percentage: 100,
    });
  });
});

describe(calculateGiftReputationGain, () => {
  test('a point is gained for every 50 resources', () => {
    expect(calculateGiftReputationGain(50)).toBe(1);
    expect(calculateGiftReputationGain(5000)).toBe(100);
  });

  test('resources that are not enough for another point are ignored', () => {
    expect(calculateGiftReputationGain(0)).toBe(0);
    expect(calculateGiftReputationGain(49)).toBe(0);
    expect(calculateGiftReputationGain(149)).toBe(2);
  });
});
