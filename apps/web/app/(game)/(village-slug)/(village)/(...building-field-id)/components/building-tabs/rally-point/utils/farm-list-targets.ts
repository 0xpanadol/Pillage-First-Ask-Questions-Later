import type { FarmListTargetDto } from '@pillage-first/types/dtos/farm-list';

export const farmListTargetFilterIds = [
  'no-raids-underway',
  'no-losses',
  'full-loot',
] as const;

export type FarmListTargetFilterId = (typeof farmListTargetFilterIds)[number];

const farmListTargetFilters: Record<
  FarmListTargetFilterId,
  (target: FarmListTargetDto) => boolean
> = {
  'no-raids-underway': ({ attacksUnderway }) => attacksUnderway === 0,
  // Targets that haven't been raided yet didn't cost any troops either.
  'no-losses': ({ lastBattle }) => {
    return lastBattle === null || lastBattle.outcome === 'attackerNoLoss';
  },
  // There may be more to loot than the troops were able to carry.
  'full-loot': ({ lastBattle }) => {
    return (
      lastBattle !== null &&
      lastBattle.carryCapacity > 0 &&
      lastBattle.loot >= lastBattle.carryCapacity
    );
  },
};

export const filterFarmListTargets = (
  targets: FarmListTargetDto[],
  filterId: FarmListTargetFilterId,
): FarmListTargetDto[] => {
  return targets.filter(farmListTargetFilters[filterId]);
};
