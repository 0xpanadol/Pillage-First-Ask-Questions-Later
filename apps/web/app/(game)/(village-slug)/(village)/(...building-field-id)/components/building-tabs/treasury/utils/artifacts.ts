import { getItemDefinition } from '@pillage-first/game-assets/utils/items';
import type { CapturableArtifactDto } from '@pillage-first/types/dtos/artifact';
import type { EffectId } from '@pillage-first/types/models/effect';
import type { HeroItem } from '@pillage-first/types/models/hero-item';

export type ArtifactPurpose =
  | 'production'
  | 'construction'
  | 'trade'
  | 'military'
  | 'travel'
  | 'protection';

export type ArtifactFilters = {
  purpose: ArtifactPurpose | 'any';
  rarity: HeroItem['rarity'] | 'any';
};

const effectIdsByPurpose = {
  production: [
    'woodProduction',
    'clayProduction',
    'ironProduction',
    'wheatProduction',
  ],
  construction: ['buildingDuration'],
  trade: ['merchantCapacity'],
  military: ['barracksTrainingDuration', 'unitImprovementDuration'],
  travel: ['unitSpeed', 'unitSpeedAfter20Fields'],
  protection: ['crannyCapacity', 'revealedIncomingTroopsAmount'],
} satisfies Record<ArtifactPurpose, EffectId[]>;

const servesPurpose = (
  { effects = [] }: HeroItem,
  purpose: ArtifactPurpose,
): boolean => {
  const effectIds: EffectId[] = effectIdsByPurpose[purpose];

  return effects.some(({ id }) => effectIds.includes(id));
};

export const selectArtifacts = (
  artifacts: CapturableArtifactDto[],
  { purpose, rarity }: ArtifactFilters,
): CapturableArtifactDto[] => {
  return artifacts.filter(({ itemId }) => {
    const item = getItemDefinition(itemId);

    return (
      (rarity === 'any' || item.rarity === rarity) &&
      (purpose === 'any' || servesPurpose(item, purpose))
    );
  });
};
