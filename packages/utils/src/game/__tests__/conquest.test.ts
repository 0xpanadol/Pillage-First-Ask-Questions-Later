import { describe, expect, test } from 'vitest';
import { units } from '@pillage-first/game-assets/units';
import { getUnitDefinition } from '@pillage-first/game-assets/utils/units';
import type { AdministratorUnit } from '@pillage-first/types/models/unit';
import { getLoyaltyReductionRange, isAdministrator } from '../conquest';

describe('isAdministrator', () => {
  test('should recognize the administrator of every tribe', () => {
    expect(units.filter(isAdministrator).map(({ id }) => id)).toStrictEqual([
      'ROMAN_CHIEF',
      'GAUL_CHIEF',
      'TEUTONIC_CHIEF',
      'EGYPTIAN_CHIEF',
      'HUN_CHIEF',
      'SPARTAN_CHIEF',
      'NATARIAN_CHIEF',
    ]);
  });
});

describe('getLoyaltyReductionRange', () => {
  test.each([
    [false, false, [20, 30]],
    [true, false, [20, 35]],
    [false, true, [15, 30]],
    [true, true, [15, 35]],
  ])(
    'should account for large celebrations (attacker: %s, defender: %s)',
    (isAttackerCelebrating, isDefenderCelebrating, expected) => {
      expect(
        getLoyaltyReductionRange(
          getUnitDefinition('ROMAN_CHIEF') as AdministratorUnit,
          isAttackerCelebrating,
          isDefenderCelebrating,
        ),
      ).toStrictEqual(expected);
    },
  );
});
