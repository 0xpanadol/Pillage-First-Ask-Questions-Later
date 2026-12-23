import { describe, expect, test } from 'vitest';
import { getItemByName } from '@pillage-first/game-assets/utils/items';
import type { HeroItem } from '@pillage-first/types/models/hero-item';
import {
  type CombatSimulatorHeroFormValues,
  calculateSimulatorHeroStats,
  getSimulatorHeroFormValues,
} from '../combat-simulator-form';

const getItemId = (name: HeroItem['name']) => getItemByName(name).id;

const heroStats: CombatSimulatorHeroFormValues = {
  hp: 80,
  strength: 10,
  attackBonus: 5,
  defenceBonus: 0,
  mounted: false,
  itemIdsBySlot: {},
};

describe(getSimulatorHeroFormValues, () => {
  test('only takes over the equipment that matters in a battle', () => {
    const values = getSimulatorHeroFormValues(
      80,
      {
        attackPower: 10,
        attackBonus: 5,
        defenceBonus: 0,
        resourceProduction: 4,
      },
      [
        { slot: 'head', itemId: getItemId('RARE_HELMET') },
        { slot: 'left-hand', itemId: getItemId('COMMON_SHIELD') },
        { slot: 'boots', itemId: getItemId('COMMON_BOOTS') },
        { slot: 'horse', itemId: getItemId('COMMON_HORSE') },
      ],
    );

    expect(values).toEqual({
      ...heroStats,
      mounted: true,
      itemIdsBySlot: {
        head: getItemId('RARE_HELMET'),
        'left-hand': getItemId('COMMON_SHIELD'),
      },
    });
  });
});

describe(calculateSimulatorHeroStats, () => {
  test('turns points into the values the combat engine works with', () => {
    expect(calculateSimulatorHeroStats('gauls', heroStats)).toMatchObject({
      health: 80,
      attackPower: 880,
      attackBonus: 10,
      defenceBonus: 0,
    });
    expect(calculateSimulatorHeroStats('romans', heroStats).attackPower).toBe(
      1100,
    );
  });

  test('includes the bonuses of all chosen items', () => {
    const unequipped = calculateSimulatorHeroStats('gauls', heroStats);
    const equipped = calculateSimulatorHeroStats('gauls', {
      ...heroStats,
      itemIdsBySlot: {
        head: getItemId('RARE_HELMET'),
        torso: getItemId('UNCOMMON_LEATHER_BODY_ARMOR'),
        'right-hand': getItemId('COMMON_SWORD'),
        'left-hand': undefined,
      },
    });

    expect(unequipped.experienceModifier).toBe(0);
    expect(equipped.experienceModifier).toBe(15);
    expect(equipped.damageReduction).toBeGreaterThan(0);
    expect(equipped.attackPower).toBeGreaterThan(unequipped.attackPower);
  });

  test('leaves out items which have no influence on battles', () => {
    const { itemIdsBySlot } = getSimulatorHeroFormValues(
      100,
      {
        attackPower: 0,
        resourceProduction: 4,
        attackBonus: 0,
        defenceBonus: 0,
      },
      [
        { slot: 'left-hand', itemId: getItemId('RARE_MAP') },
        { slot: 'right-hand', itemId: getItemId('COMMON_SWORD') },
      ],
    );

    expect(itemIdsBySlot).toMatchObject({
      'left-hand': undefined,
      'right-hand': getItemId('COMMON_SWORD'),
    });
  });
});
