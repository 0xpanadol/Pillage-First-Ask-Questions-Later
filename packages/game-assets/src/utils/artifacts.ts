import type { HeroItem } from '@pillage-first/types/models/hero-item';
import type { Server } from '@pillage-first/types/models/server';

const treasuryLevelByRarity = {
  common: 10,
  uncommon: 15,
  rare: 20,
  epic: 20,
} satisfies Record<HeroItem['rarity'], number>;

const ARTIFACT_ACTIVATION_BASE_DURATION = 24 * 60 * 60 * 1000;

export const getRequiredTreasuryLevel = ({
  rarity,
}: Pick<HeroItem, 'rarity'>): number => {
  return treasuryLevelByRarity[rarity];
};

export const calculateArtifactActivationDuration = (
  serverSpeed: Server['configuration']['speed'],
): number => {
  return Math.ceil(ARTIFACT_ACTIVATION_BASE_DURATION / serverSpeed);
};
