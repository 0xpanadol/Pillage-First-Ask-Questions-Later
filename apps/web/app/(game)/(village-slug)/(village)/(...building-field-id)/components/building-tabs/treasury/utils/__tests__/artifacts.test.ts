import { describe, expect, test } from 'vitest';
import { artifacts as artifactItems } from '@pillage-first/game-assets/items';
import { getItemByName } from '@pillage-first/game-assets/utils/items';
import type { CapturableArtifactDto } from '@pillage-first/types/dtos/artifact';
import type { ArtifactId } from '@pillage-first/types/models/hero-item';
import {
  type ArtifactFilters,
  type ArtifactPurpose,
  selectArtifacts,
} from '../artifacts';

const createArtifact = (itemId: number): CapturableArtifactDto => ({
  itemId,
  distance: 1,
  village: { name: 'Village', coordinates: { x: 1, y: 1 } },
  player: { name: 'Player', slug: 'player' },
});

const names = [
  'COMMON_ARTIFACT_WOOD_PRODUCTION',
  'RARE_ARTIFACT_WHEAT_PRODUCTION_BONUS',
  'UNCOMMON_ARTIFACT_UNIT_SPEED',
  'RARE_ARTIFACT_UNIT_SPEED',
] as const satisfies ArtifactId[];

const select = (filters: Partial<ArtifactFilters>) => {
  const selectedIds = selectArtifacts(
    names.map((name) => createArtifact(getItemByName(name).id)),
    { purpose: 'any', rarity: 'any', ...filters },
  ).map(({ itemId }) => itemId);

  return names.filter((name) => selectedIds.includes(getItemByName(name).id));
};

describe(selectArtifacts, () => {
  test('keeps everything without filters', () => {
    expect(select({})).toStrictEqual(names);
  });

  test('filters by purpose and rarity', () => {
    expect(select({ purpose: 'production' })).toStrictEqual([
      'COMMON_ARTIFACT_WOOD_PRODUCTION',
      'RARE_ARTIFACT_WHEAT_PRODUCTION_BONUS',
    ]);
    expect(select({ rarity: 'rare' })).toStrictEqual([
      'RARE_ARTIFACT_WHEAT_PRODUCTION_BONUS',
      'RARE_ARTIFACT_UNIT_SPEED',
    ]);
    expect(select({ purpose: 'travel', rarity: 'rare' })).toStrictEqual([
      'RARE_ARTIFACT_UNIT_SPEED',
    ]);
    expect(select({ purpose: 'trade' })).toStrictEqual([]);
  });

  test('every artifact serves exactly one purpose', () => {
    const purposes: ArtifactPurpose[] = [
      'production',
      'construction',
      'trade',
      'military',
      'travel',
      'protection',
    ];

    for (const { id } of artifactItems) {
      const matchingPurposes = purposes.filter((purpose) => {
        return (
          selectArtifacts([createArtifact(id)], { purpose, rarity: 'any' })
            .length > 0
        );
      });

      expect(matchingPurposes).toHaveLength(1);
    }
  });
});
