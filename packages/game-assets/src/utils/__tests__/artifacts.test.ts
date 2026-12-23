import { describe, expect, test } from 'vitest';
import { artifacts } from '../../items';
import {
  calculateArtifactActivationDuration,
  getRequiredTreasuryLevel,
} from '../artifacts';

describe(getRequiredTreasuryLevel, () => {
  test('rises with the rarity of the artifact', () => {
    expect(getRequiredTreasuryLevel({ rarity: 'common' })).toBe(10);
    expect(getRequiredTreasuryLevel({ rarity: 'uncommon' })).toBe(15);
    expect(getRequiredTreasuryLevel({ rarity: 'rare' })).toBe(20);
  });
});

describe(calculateArtifactActivationDuration, () => {
  test('takes a day, divided by the server speed', () => {
    expect(calculateArtifactActivationDuration(1)).toBe(86_400_000);
    expect(calculateArtifactActivationDuration(3)).toBe(28_800_000);
    expect(calculateArtifactActivationDuration(10)).toBe(8_640_000);
  });
});

describe('artifacts', () => {
  test('always do something for the village that keeps them', () => {
    for (const { effects, slot } of artifacts) {
      expect(slot).toBe('non-equipable');
      expect(effects).not.toHaveLength(0);
      expect(
        effects?.every(({ scope, source }) => {
          return scope === 'village' && source === 'artifact';
        }),
      ).toBe(true);
    }
  });
});
