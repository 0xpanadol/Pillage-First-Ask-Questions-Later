import { describe, expect, test } from 'vitest';
import { artifacts, silverItem } from '@pillage-first/game-assets/items';
import { getItemByName } from '@pillage-first/game-assets/utils/items';
import type { HeroItem } from '@pillage-first/types/models/hero-item';
import {
  getInventoryItems,
  getOwnedHeroItemAmount,
  heroItemSlots,
  isHeroItemVisible,
} from '../hero-items';

const owned = (name: HeroItem['name'], amount = 1) => ({
  id: getItemByName(name).id,
  amount,
});

describe(getInventoryItems, () => {
  test('lists wearables by slot and rarity, followed by consumables and artifacts', () => {
    const inventory = [
      { id: artifacts[0].id, amount: 1 },
      owned('HEALING_POTION', 20),
      owned('COMMON_HORSE'),
      owned('COMMON_HELMET'),
      owned('RARE_HELMET', 2),
    ];

    const items = getInventoryItems(inventory, [...heroItemSlots]);

    expect(items.map(({ item }) => item.name)).toEqual([
      'RARE_HELMET',
      'COMMON_HELMET',
      'COMMON_HORSE',
      'HEALING_POTION',
      artifacts[0].name,
    ]);
    expect(items[0].amount).toBe(2);
  });

  test('leaves out silver and filtered items', () => {
    const inventory = [
      { id: silverItem.id, amount: 500 },
      owned('COMMON_HELMET'),
      owned('COMMON_BOOTS'),
    ];

    const items = getInventoryItems(inventory, ['boots', 'non-equipable']);

    expect(items.map(({ item }) => item.name)).toEqual(['COMMON_BOOTS']);
  });
});

describe(isHeroItemVisible, () => {
  test('treats every consumable as a consumable, even without an equipment slot', () => {
    const { id } = getItemByName('HEALING_POTION');

    expect(isHeroItemVisible(id, ['consumable'])).toBe(true);
    expect(isHeroItemVisible(id, ['non-equipable'])).toBe(false);
  });
});

describe(getOwnedHeroItemAmount, () => {
  test('returns 0 for items hero does not own', () => {
    const inventory = [owned('ADVENTURE_MAP', 3)];

    expect(
      getOwnedHeroItemAmount(inventory, getItemByName('ADVENTURE_MAP').id),
    ).toBe(3);
    expect(getOwnedHeroItemAmount(inventory, silverItem.id)).toBe(0);
  });
});
