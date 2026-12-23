import { describe, expect, test } from 'vitest';
import { villageMock } from '@pillage-first/mocks/village';
import type { BuildingField } from '@pillage-first/types/models/building-field';
import type { Village } from '@pillage-first/types/models/village';
import { assessUnitResearchReadiness } from 'app/(game)/(village-slug)/(village)/(...building-field-id)/components/building-tabs/academy/utils/unit-research-requirements';

const createVillage = (
  buildingLevels: Partial<Record<BuildingField['buildingId'], number>>,
): Village => ({
  ...villageMock,
  buildingFields: Object.entries(buildingLevels).map(
    ([buildingId, level], index) => ({
      id: 19 + index,
      buildingId: buildingId as BuildingField['buildingId'],
      level,
    }),
  ),
});

describe('unit-research-requirements', () => {
  test('should not be able to research swordsman without lvl. 3 academy', () => {
    const { canResearch } = assessUnitResearchReadiness(
      'SWORDSMAN',
      createVillage({ ACADEMY: 2 }),
    );

    expect(canResearch).toBe(false);
  });

  test('should be able to research swordsman with lvl. 3 academy', () => {
    const { canResearch } = assessUnitResearchReadiness(
      'SWORDSMAN',
      createVillage({ ACADEMY: 3 }),
    );

    expect(canResearch).toBe(true);
  });

  test('should accept buildings above the required level', () => {
    const { canResearch } = assessUnitResearchReadiness(
      'SWORDSMAN',
      createVillage({ ACADEMY: 20 }),
    );

    expect(canResearch).toBe(true);
  });

  test('should require every building and report which ones are missing', () => {
    const { unitId, canResearch, assessedRequirements } =
      assessUnitResearchReadiness(
        'THEUTATES_THUNDER',
        createVillage({ ACADEMY: 5, STABLE: 2 }),
      );

    expect(unitId).toBe('THEUTATES_THUNDER');
    expect(canResearch).toBe(false);
    expect(assessedRequirements).toStrictEqual([
      { buildingId: 'ACADEMY', level: 5, fulfilled: true },
      { buildingId: 'STABLE', level: 3, fulfilled: false },
    ]);
  });

  test('should treat buildings which were never built as missing', () => {
    const { assessedRequirements } = assessUnitResearchReadiness(
      'THEUTATES_THUNDER',
      createVillage({}),
    );

    expect(assessedRequirements.every(({ fulfilled }) => !fulfilled)).toBe(
      true,
    );
  });

  test('should always be able to research units without requirements', () => {
    const { canResearch, assessedRequirements } = assessUnitResearchReadiness(
      'PHALANX',
      createVillage({}),
    );

    expect(canResearch).toBe(true);
    expect(assessedRequirements).toStrictEqual([]);
  });
});
