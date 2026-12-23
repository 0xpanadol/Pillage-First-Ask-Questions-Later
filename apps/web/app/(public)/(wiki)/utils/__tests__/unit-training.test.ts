import { describe, expect, test } from 'vitest';
import { getUnitDefinition } from '@pillage-first/game-assets/utils/units';
import { getHealingBuildingId } from 'app/(public)/(wiki)/utils/unit-training';

describe(getHealingBuildingId, () => {
  test.each([
    ['PHALANX', 'HOSPITAL'],
    ['PIKEMAN', 'HOSPITAL'],
    ['HOPLITE', 'ASCLEPEION'],
    ['SPARTAN_RAM', null],
    ['RAT', null],
  ] as const)('%s recovers in the %s', (unitId, buildingId) => {
    expect(getHealingBuildingId(getUnitDefinition(unitId))).toBe(buildingId);
  });
});
