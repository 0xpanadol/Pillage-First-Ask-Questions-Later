import { PLAYER_ID } from '@pillage-first/game-assets/player';
import type { TroopAmounts } from '@pillage-first/types/models/troop';
import type { UnitId } from '@pillage-first/types/models/unit';
import type { DbFacade } from '@pillage-first/utils/facades/database';
import { insertEnemyCasualtiesQuery } from '../queries/battle-queries';
import { assessBattleQuestCompletion } from './quests';

export const sumUnitAmounts = <T extends { unitId: UnitId }>(
  units: readonly T[],
  getAmount: (unit: T) => number,
): TroopAmounts => {
  const amounts: TroopAmounts = {};

  for (const unit of units) {
    const amount = getAmount(unit);

    if (amount > 0) {
      amounts[unit.unitId] = (amounts[unit.unitId] ?? 0) + amount;
    }
  }

  return amounts;
};

export const getLosses = (
  units: readonly { amountBefore: number; amountAfter: number }[],
) => {
  let amountBefore = 0;
  let amountAfter = 0;

  for (const unit of units) {
    amountBefore += unit.amountBefore;
    amountAfter += unit.amountAfter;
  }

  if (amountBefore === amountAfter) {
    return 'NoLoss';
  }

  return amountAfter === 0 ? 'FullLoss' : 'SomeLoss';
};

export const creditEnemyCasualties = (
  database: DbFacade,
  casualties: TroopAmounts,
  timestamp: number,
): void => {
  if (Object.keys(casualties).length === 0) {
    return;
  }

  database.exec({
    sql: insertEnemyCasualtiesQuery,
    bind: {
      $player_id: PLAYER_ID,
      $amounts: JSON.stringify(casualties),
    },
  });

  assessBattleQuestCompletion(database, timestamp, PLAYER_ID);
};
