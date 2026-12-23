import { adventureLootTable } from '@pillage-first/game-assets/loot-tables';
import { getItemDefinition } from '@pillage-first/game-assets/utils/items';
import type { HeroItem } from '@pillage-first/types/models/hero-item';
import { getLootTableDrops } from '@pillage-first/utils/loot-table';

export type AdventureFind = {
  item: HeroItem;
  percentage: number;
  minAmount: number;
  maxAmount: number;
};

// Every piece of equipment and every artifact is rare on its own, so only their rarities are told apart.
const getAdventureFindId = ({ category, id, rarity }: HeroItem) => {
  return category === 'wearable' || category === 'artifact'
    ? `${category}-${rarity}`
    : id;
};

/**
 * Sums up what heroes can find on adventures, with the most likely finds first.
 */
export const getAdventureFinds = (): AdventureFind[] => {
  const finds = new Map<ReturnType<typeof getAdventureFindId>, AdventureFind>();

  for (const { percentage, result } of getLootTableDrops(adventureLootTable)) {
    const item = getItemDefinition(result.itemId);
    const [minAmount, maxAmount] =
      typeof result.amount === 'number'
        ? [result.amount, result.amount]
        : result.amount;
    const findId = getAdventureFindId(item);
    const find = finds.get(findId);

    finds.set(findId, {
      item: find?.item ?? item,
      percentage: (find?.percentage ?? 0) + percentage,
      minAmount: Math.min(find?.minAmount ?? minAmount, minAmount),
      maxAmount: Math.max(find?.maxAmount ?? maxAmount, maxAmount),
    });
  }

  return [...finds.values()].toSorted((a, b) => b.percentage - a.percentage);
};
