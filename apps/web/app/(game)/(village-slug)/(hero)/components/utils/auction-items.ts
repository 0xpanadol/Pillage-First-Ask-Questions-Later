import { getItemDefinition } from '@pillage-first/game-assets/utils/items';
import type { HeroItem } from '@pillage-first/types/models/hero-item';
import { heroItemRarityOrder } from 'app/(game)/(village-slug)/(hero)/components/utils/hero-items';

type HeroItemEntry = {
  id: number;
};

type HeroLoadoutEntry = {
  itemId: number;
};

export type AuctionWearableOwnershipStatus =
  'owned' | 'better-owned' | 'equipped' | 'better-equipped';

export const isAuctionSellableItem = (itemId: number): boolean => {
  const item = getItemDefinition(itemId);

  return item.basePrice !== null;
};

const isBetterWearableItem = (
  ownedItem: HeroItem,
  auctionItem: HeroItem,
): boolean => {
  return (
    ownedItem.category === 'wearable' &&
    ownedItem.slot === auctionItem.slot &&
    (heroItemRarityOrder[ownedItem.rarity] >
      heroItemRarityOrder[auctionItem.rarity] ||
      (heroItemRarityOrder[ownedItem.rarity] ===
        heroItemRarityOrder[auctionItem.rarity] &&
        (ownedItem.basePrice ?? 0) > (auctionItem.basePrice ?? 0)))
  );
};

export const getAuctionWearableOwnershipStatus = (
  itemId: number,
  inventory: HeroItemEntry[],
  loadout: HeroLoadoutEntry[],
): AuctionWearableOwnershipStatus | null => {
  const auctionItem = getItemDefinition(itemId);

  if (auctionItem.category !== 'wearable') {
    return null;
  }

  const equippedItemIds = loadout.map(({ itemId }) => itemId);
  const inventoryItemIds = inventory.map(({ id }) => id);

  if (equippedItemIds.includes(itemId)) {
    return 'equipped';
  }

  if (
    equippedItemIds.some((equippedItemId) =>
      isBetterWearableItem(getItemDefinition(equippedItemId), auctionItem),
    )
  ) {
    return 'better-equipped';
  }

  if (inventoryItemIds.includes(itemId)) {
    return 'owned';
  }

  if (
    inventoryItemIds.some((inventoryItemId) =>
      isBetterWearableItem(getItemDefinition(inventoryItemId), auctionItem),
    )
  ) {
    return 'better-owned';
  }

  return null;
};
