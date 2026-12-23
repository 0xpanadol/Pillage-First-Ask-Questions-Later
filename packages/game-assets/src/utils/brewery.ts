import type { Brew } from '@pillage-first/types/models/celebration';
import type { ResourceBundle } from '@pillage-first/types/models/resource';
import type { Server } from '@pillage-first/types/models/server';

type BrewDefinition = {
  // In percent, for every level of the Brewery
  attackBonusPerLevel: number;
  canCatapultsAim: boolean;
  // Share of the loyalty reduction that administrators still manage
  administratorEffectiveness: number;
};

// The more a brew strengthens the army, the less the army can be relied on.
export const BREWS = {
  war: {
    attackBonusPerLevel: 1,
    canCatapultsAim: false,
    administratorEffectiveness: 0.5,
  },
  siege: {
    attackBonusPerLevel: 0.5,
    canCatapultsAim: true,
    administratorEffectiveness: 0.5,
  },
  conquest: {
    attackBonusPerLevel: 0.25,
    canCatapultsAim: false,
    administratorEffectiveness: 1,
  },
} satisfies Record<Brew, BrewDefinition>;

export const BREWERY_CELEBRATION_COST = [
  3870, 1680, 215, 10_900,
] satisfies ResourceBundle;

const BREWERY_CELEBRATION_BASE_DURATION = 72 * 60 * 60 * 1000;

export const calculateBreweryCelebrationDuration = (
  serverSpeed: Server['configuration']['speed'],
): number => {
  return Math.ceil(BREWERY_CELEBRATION_BASE_DURATION / serverSpeed);
};

export const calculateBrewAttackBonus = (
  brew: Brew,
  breweryLevel: number,
): number => {
  return BREWS[brew].attackBonusPerLevel * breweryLevel;
};
