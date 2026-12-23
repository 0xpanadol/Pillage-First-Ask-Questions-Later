import { describe, expect, test } from 'vitest';
import { getBuildingDefinition } from '@pillage-first/game-assets/utils/buildings';
import { calculateBuildingBenefits } from '../building-benefits';

describe(calculateBuildingBenefits, () => {
  test('shows what a wall adds to the defence', () => {
    expect(
      calculateBuildingBenefits(
        getBuildingDefinition('SPARTAN_WALL'),
        0,
        'spartans',
      ),
    ).toStrictEqual([
      {
        effectId: 'defence',
        type: 'base',
        currentLevelValue: 0,
        nextLevelValue: 10,
        areEffectValuesRising: true,
      },
      {
        effectId: 'defenceBonus',
        type: 'bonus',
        currentLevelValue: 1,
        nextLevelValue: 1.02,
        areEffectValuesRising: true,
      },
    ]);
  });

  test('uses the tribe of the wall instead of the tribe of the player', () => {
    const [defence, defenceBonus] = calculateBuildingBenefits(
      getBuildingDefinition('ROMAN_WALL'),
      20,
      'huns',
    );

    expect(defence.currentLevelValue).toBe(200);
    expect(defenceBonus.currentLevelValue).toBe(1.806);
  });

  test.each(['RESIDENCE', 'COMMAND_CENTER'] as const)(
    'shows what the %s adds to the defence',
    (buildingId) => {
      expect(
        calculateBuildingBenefits(
          getBuildingDefinition(buildingId),
          9,
          'romans',
        ),
      ).toContainEqual({
        effectId: 'defence',
        type: 'base',
        currentLevelValue: 162,
        nextLevelValue: 200,
        areEffectValuesRising: true,
      });
    },
  );

  test('leaves other buildings with nothing but their effects', () => {
    expect(
      calculateBuildingBenefits(
        getBuildingDefinition('BARRACKS'),
        1,
        'romans',
      ).map(({ effectId }) => effectId),
    ).toEqual(['barracksTrainingDuration']);
  });
});
