import { getUnitDefinition } from '@pillage-first/game-assets/utils/units';
import {
  type TroopAmounts,
  troopEntries,
} from '@pillage-first/types/models/troop';
import type { Unit } from '@pillage-first/types/models/unit';
import type { DbFacade } from '@pillage-first/utils/facades/database';
import { isScout } from '@pillage-first/utils/game/scouting';
import { randomFloat } from '@pillage-first/utils/math';
import { selectHomeTroopsQuery } from '../queries/npc-queries';
import { troopAmountsJsonSchema } from './zod/troop-schemas';

const isSoldier = (unit: Unit): boolean => {
  const { category } = unit;

  return (category === 'infantry' || category === 'cavalry') && !isScout(unit);
};

export const isOffensiveUnit = (unit: Unit): boolean => {
  return isSoldier(unit) && unit.attack >= unit.infantryDefence;
};

export const isDefensiveUnit = (unit: Unit): boolean => {
  return isSoldier(unit) && unit.attack < unit.infantryDefence;
};

export const getHomeTroops = (
  database: DbFacade,
  tileId: number,
): TroopAmounts => {
  return database.selectValue({
    sql: selectHomeTroopsQuery,
    bind: { $tile_id: tileId },
    schema: troopAmountsJsonSchema,
  })!;
};

export const pickTroops = (
  troops: TroopAmounts,
  isSuitable: (unit: Unit) => boolean,
  shareInterval: readonly [min: number, max: number],
): TroopAmounts => {
  const share = randomFloat(...shareInterval);
  const pickedTroops: TroopAmounts = {};

  for (const [unitId, amount] of troopEntries(troops)) {
    const pickedAmount = Math.floor(amount * share);

    if (pickedAmount > 0 && isSuitable(getUnitDefinition(unitId))) {
      pickedTroops[unitId] = pickedAmount;
    }
  }

  return pickedTroops;
};
