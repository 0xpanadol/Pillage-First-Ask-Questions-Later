import { buildings } from '@pillage-first/game-assets/buildings';
import { getUnitsByTribe } from '@pillage-first/game-assets/utils/units';
import type { Building } from '@pillage-first/types/models/building';
import {
  NPC_ONLY_TRIBES,
  PLAYABLE_TRIBES,
  type Tribe,
} from '@pillage-first/types/models/tribe';
import type { Unit } from '@pillage-first/types/models/unit';

// Tribes that aren't a part of the game yet are left out.
export const wikiTribes: readonly Tribe[] = [
  ...PLAYABLE_TRIBES,
  ...NPC_ONLY_TRIBES,
];

export const getBuildingTribe = ({
  buildingRequirements,
}: Building): Tribe | null => {
  const tribeRequirement = buildingRequirements.find(
    ({ type }) => type === 'tribe',
  );

  return tribeRequirement?.type === 'tribe' ? tribeRequirement.tribe : null;
};

// Animals live in oases, so there's nowhere to see what they'd build.
export const wikiBuildings: Building[] = buildings.filter((building) => {
  const tribe = getBuildingTribe(building);

  return tribe === null || (tribe !== 'nature' && wikiTribes.includes(tribe));
});

export const wikiUnits: Unit[] = wikiTribes.flatMap(getUnitsByTribe);
