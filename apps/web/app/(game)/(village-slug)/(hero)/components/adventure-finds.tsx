import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';
import type { HeroItemRarity } from '@pillage-first/types/models/hero-item';
import {
  HeroItemIcon,
  HeroItemSlotIcon,
} from 'app/(game)/(village-slug)/(hero)/components/hero-item-icon';
import { itemRarityClassNames } from 'app/(game)/(village-slug)/(hero)/components/item-tooltip';
import {
  type AdventureFind,
  getAdventureFinds,
} from 'app/(game)/(village-slug)/(hero)/components/utils/adventure-finds';

// t('Common equipment')
// t('Uncommon equipment')
// t('Rare equipment')
// t('Epic equipment')
const equipmentLabels = {
  common: 'Common equipment',
  uncommon: 'Uncommon equipment',
  rare: 'Rare equipment',
  epic: 'Epic equipment',
} satisfies Record<HeroItemRarity, string>;

// t('Common artifact')
// t('Uncommon artifact')
// t('Rare artifact')
// t('Epic artifact')
const artifactLabels = {
  common: 'Common artifact',
  uncommon: 'Uncommon artifact',
  rare: 'Rare artifact',
  epic: 'Epic artifact',
} satisfies Record<HeroItemRarity, string>;

const adventureFinds = getAdventureFinds();

const AdventureFindLabel = ({ item, minAmount, maxAmount }: AdventureFind) => {
  const { t } = useTranslation();

  if (item.category === 'wearable') {
    return t(equipmentLabels[item.rarity]);
  }

  if (item.category === 'artifact') {
    return t(artifactLabels[item.rarity]);
  }

  return (
    <>
      {maxAmount > 1 && `${minAmount}–${maxAmount}x `}
      {t(`ITEMS.${item.name}.NAME`, { count: maxAmount })}
    </>
  );
};

export const AdventureFinds = () => {
  return (
    <ul className="grid gap-x-6 sm:grid-cols-2">
      {adventureFinds.map((find) => {
        const { item, percentage } = find;
        const isGroup =
          item.category === 'wearable' || item.category === 'artifact';
        const iconClassName = clsx(
          'size-5 shrink-0',
          isGroup && itemRarityClassNames[item.rarity],
        );

        return (
          <li
            key={item.id}
            className="flex items-center gap-2 border-b py-1.5 text-sm dark:border-border"
          >
            {isGroup ? (
              <HeroItemSlotIcon
                className={iconClassName}
                slot={item.category === 'artifact' ? 'non-equipable' : 'torso'}
              />
            ) : (
              <HeroItemIcon
                className={iconClassName}
                item={item}
              />
            )}
            <span className="min-w-0 flex-1">
              <AdventureFindLabel {...find} />
            </span>
            <span className="font-medium tabular-nums">
              {Number(percentage.toFixed(2))}%
            </span>
          </li>
        );
      })}
    </ul>
  );
};
