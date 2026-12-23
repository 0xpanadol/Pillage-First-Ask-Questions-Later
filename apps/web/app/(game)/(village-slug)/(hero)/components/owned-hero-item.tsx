import { useTranslation } from 'react-i18next';
import { getItemByName } from '@pillage-first/game-assets/utils/items';
import type { HeroItem } from '@pillage-first/types/models/hero-item';
import { formatNumber } from '@pillage-first/utils/format';
import { HeroItemAction } from 'app/(game)/(village-slug)/(hero)/components/hero-item-action';
import { HeroItemIcon } from 'app/(game)/(village-slug)/(hero)/components/hero-item-icon';
import { ItemTooltip } from 'app/(game)/(village-slug)/(hero)/components/item-tooltip';
import { getOwnedHeroItemAmount } from 'app/(game)/(village-slug)/(hero)/components/utils/hero-items';
import { useHeroInventory } from 'app/(game)/(village-slug)/hooks/use-hero-inventory';

type OwnedHeroItemProps = {
  name: HeroItem['name'];
};

// Lets player use an item outside of the inventory. Renders nothing if hero doesn't own the item.
export const OwnedHeroItem = ({ name }: OwnedHeroItemProps) => {
  const { t } = useTranslation();
  const { heroInventory } = useHeroInventory();

  const item = getItemByName(name);
  const amount = getOwnedHeroItemAmount(heroInventory, item.id);

  if (amount === 0) {
    return null;
  }

  return (
    <div className="flex w-fit items-center gap-3 rounded-md border border-border p-2">
      <HeroItemIcon
        item={item}
        className="size-6 shrink-0"
      />
      <ItemTooltip item={item}>
        <span className="font-medium">
          {formatNumber(amount)}x{' '}
          {t(`ITEMS.${item.name}.NAME`, { count: amount })}
        </span>
      </ItemTooltip>
      <HeroItemAction
        item={item}
        amount={amount}
      />
    </div>
  );
};
