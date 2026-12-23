import { expect, test } from 'vitest';
import type { FarmListTargetDto } from '@pillage-first/types/dtos/farm-list';
import { filterFarmListTargets } from '../farm-list-targets';

const createTarget = (
  tileId: number,
  target: Partial<FarmListTargetDto> = {},
): FarmListTargetDto => {
  return {
    tileId,
    coordinates: { x: tileId, y: 0 },
    villageName: null,
    population: null,
    owner: null,
    troops: { PHALANX: 10 },
    attacksUnderway: 0,
    nextArrivalAt: null,
    lastBattle: null,
    ...target,
  };
};

const createLastBattle = (
  lastBattle: Partial<FarmListTargetDto['lastBattle']>,
): FarmListTargetDto['lastBattle'] => {
  return {
    reportId: 1,
    timestamp: 0,
    outcome: 'attackerNoLoss',
    loot: 0,
    carryCapacity: 350,
    ...lastBattle,
  };
};

const newTarget = createTarget(1);
const raidedTarget = createTarget(2, {
  attacksUnderway: 2,
  nextArrivalAt: 1000,
  lastBattle: createLastBattle({ loot: 350 }),
});
const costlyTarget = createTarget(3, {
  lastBattle: createLastBattle({ outcome: 'attackerSomeLoss', loot: 100 }),
});
const lostTarget = createTarget(4, {
  lastBattle: createLastBattle({
    outcome: 'attackerFullLoss',
    carryCapacity: 0,
  }),
});

const targets = [newTarget, raidedTarget, costlyTarget, lostTarget];

test('finds targets that nobody is on the way to', () => {
  expect(filterFarmListTargets(targets, 'no-raids-underway')).toStrictEqual([
    newTarget,
    costlyTarget,
    lostTarget,
  ]);
});

test('finds targets that did not cost any troops', () => {
  expect(filterFarmListTargets(targets, 'no-losses')).toStrictEqual([
    newTarget,
    raidedTarget,
  ]);
});

test('finds targets that may have had more to loot', () => {
  expect(filterFarmListTargets(targets, 'full-loot')).toStrictEqual([
    raidedTarget,
  ]);
});
