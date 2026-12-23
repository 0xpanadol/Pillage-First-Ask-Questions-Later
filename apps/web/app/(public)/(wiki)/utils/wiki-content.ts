import { buildings } from '@pillage-first/game-assets/buildings';
import { getUnitsByTribe } from '@pillage-first/game-assets/utils/units';
import type { Building } from '@pillage-first/types/models/building';
import { TRIBES } from '@pillage-first/types/models/tribe';
import type { Unit } from '@pillage-first/types/models/unit';
import { getBuildingTribe } from '@pillage-first/utils/game/building-requirements';

// Animals live in oases, so there's nowhere to see what they'd build.
export const wikiBuildings: Building[] = buildings.filter((building) => {
  return getBuildingTribe(building) !== 'nature';
});

export const wikiUnits: Unit[] = TRIBES.flatMap(getUnitsByTribe);
