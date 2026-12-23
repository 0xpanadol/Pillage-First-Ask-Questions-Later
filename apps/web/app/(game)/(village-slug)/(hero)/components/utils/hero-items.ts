import { silverItem } from '@pillage-first/game-assets/items';
import { getItemDefinition } from '@pillage-first/game-assets/utils/items';
import type {
  HeroItem,
  HeroItemRarity,
  HeroItemSlot,
} from '@pillage-first/types/models/hero-item';

export const heroItemSlots = [
  'head',
  'torso',
  'legs',
  'boots',
  'right-hand',
  'left-hand',
  'horse',
  'consumable',
  'non-equipable',
] as const satisfies HeroItemSlot[];

// t('Head')
// t('Torso')
// t('Legs')
// t('Boots')
// t('Right Hand')
// t('Left Hand')
// t('Horse')
// t('Consumable')
// t('Artifact')
export const heroItemSlotLabels = {
  head: 'Head',
  torso: 'Torso',
  legs: 'Legs',
  boots: 'Boots',
  'right-hand': 'Right Hand',
  'left-hand': 'Left Hand',
  horse: 'Horse',
  consumable: 'Consumable',
  'non-equipable': 'Artifact',
} satisfies Record<HeroItemSlot, string>;

const categoryOrder = {
  wearable: 1,
  consumable: 2,
  artifact: 3,
  currency: 4,
} satisfies Record<HeroItem['category'], number>;

export const heroItemRarityOrder = {
  common: 1,
  uncommon: 2,
  rare: 3,
  epic: 4,
} satisfies Record<HeroItemRarity, number>;

// Consumables are used from inventory instead of being worn, so most of them don't have an equipment slot
const getHeroItemFilter = ({ category, slot }: HeroItem): HeroItemSlot => {
  return category === 'consumable' ? 'consumable' : slot;
};

export const isHeroItemVisible = (
  itemId: HeroItem['id'],
  filters: HeroItemSlot[],
): boolean => {
  return filters.includes(getHeroItemFilter(getItemDefinition(itemId)));
};

type OwnedHeroItem = { id: HeroItem['id']; amount: number };

export const getOwnedHeroItemAmount = (
  heroInventory: OwnedHeroItem[],
  itemId: HeroItem['id'],
): number => {
  return heroInventory.find(({ id }) => id === itemId)?.amount ?? 0;
};

// Wearables come first. Better items are listed before worse ones.
const compareHeroItems = (a: HeroItem, b: HeroItem): number => {
  return (
    categoryOrder[a.category] - categoryOrder[b.category] ||
    heroItemSlots.indexOf(a.slot) - heroItemSlots.indexOf(b.slot) ||
    heroItemRarityOrder[b.rarity] - heroItemRarityOrder[a.rarity] ||
    a.id - b.id
  );
};

// Silver is displayed as a balance instead of an inventory item
export const getInventoryItems = (
  heroInventory: OwnedHeroItem[],
  filters: HeroItemSlot[],
): { item: HeroItem; amount: number }[] => {
  return heroInventory
    .filter(({ id }) => id !== silverItem.id && isHeroItemVisible(id, filters))
    .map(({ id, amount }) => ({ item: getItemDefinition(id), amount }))
    .toSorted((a, b) => compareHeroItems(a.item, b.item));
};
