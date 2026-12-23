import type { Tribe } from '@pillage-first/types/models/tribe';
import {
  type TroopAmounts,
  troopEntries,
} from '@pillage-first/types/models/troop';
import type { Unit } from '@pillage-first/types/models/unit';
import { getUnitsByTribe } from './units';

export const FARM_LIST_TARGET_LIMIT = 100;

// Only units that fight and carry loot home are of any use in a raid.
export const getFarmListUnits = (tribe: Tribe): Unit[] => {
  return getUnitsByTribe(tribe).filter(({ category, tier }) => {
    return (
      (category === 'infantry' || category === 'cavalry') && tier !== 'scout'
    );
  });
};

// Targets are raided in order for as long as there are troops left. A target
// that asks for too many of them doesn't hold back the ones after it.
export const getAffordableRaids = <T extends { troops: TroopAmounts }>(
  targets: T[],
  availableTroops: TroopAmounts,
): T[] => {
  const remainingTroops = { ...availableTroops };

  return targets.filter(({ troops }) => {
    const requiredTroops = troopEntries(troops);

    const isAffordable = requiredTroops.every(([unitId, amount]) => {
      return (remainingTroops[unitId] ?? 0) >= amount;
    });

    if (!isAffordable) {
      return false;
    }

    for (const [unitId, amount] of requiredTroops) {
      remainingTroops[unitId]! -= amount;
    }

    return true;
  });
};
