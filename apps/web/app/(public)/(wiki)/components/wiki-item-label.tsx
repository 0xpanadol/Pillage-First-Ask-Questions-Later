import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';
import type { HeroItem } from '@pillage-first/types/models/hero-item';
import { HeroItemIcon } from 'app/(game)/(village-slug)/(hero)/components/hero-item-icon';
import { itemRarityClassNames } from 'app/(game)/(village-slug)/(hero)/components/item-tooltip';

type WikiItemLabelProps = {
  item: HeroItem;
};

export const WikiItemLabel = ({ item }: WikiItemLabelProps) => {
  const { t } = useTranslation();

  return (
    <span className="inline-flex items-center gap-2 text-start align-middle">
      <HeroItemIcon
        item={item}
        aria-hidden="true"
        className={clsx('size-5 shrink-0', itemRarityClassNames[item.rarity])}
      />
      {t(`ITEMS.${item.name}.NAME`)}
    </span>
  );
};
