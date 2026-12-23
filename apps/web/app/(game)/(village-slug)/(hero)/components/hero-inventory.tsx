import { clsx } from 'clsx';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { silverItem } from '@pillage-first/game-assets/items';
import { formatNumber } from '@pillage-first/utils/format';
import { HeroEquipment } from 'app/(game)/(village-slug)/(hero)/components/hero-equipment';
import { HeroItemAction } from 'app/(game)/(village-slug)/(hero)/components/hero-item-action';
import { HeroItemFilters } from 'app/(game)/(village-slug)/(hero)/components/hero-item-filters';
import { HeroItemIcon } from 'app/(game)/(village-slug)/(hero)/components/hero-item-icon';
import { useHeroItemFilters } from 'app/(game)/(village-slug)/(hero)/components/hooks/use-hero-item-filters';
import { itemRarityClassNames } from 'app/(game)/(village-slug)/(hero)/components/item-tooltip';
import { SilverBalance } from 'app/(game)/(village-slug)/(hero)/components/silver-balance';
import {
  getInventoryItems,
  getOwnedHeroItemAmount,
} from 'app/(game)/(village-slug)/(hero)/components/utils/hero-items';
import {
  Section,
  SectionContent,
} from 'app/(game)/(village-slug)/components/building-layout';
import { useHeroInventory } from 'app/(game)/(village-slug)/hooks/use-hero-inventory';
import { usePagination } from 'app/(game)/(village-slug)/hooks/use-pagination';
import { InformationPopover } from 'app/(game)/components/information-popover';
import { Text } from 'app/components/text';
import { Pagination } from 'app/components/ui/pagination';

export const HeroInventory = () => {
  const { t } = useTranslation();
  const { heroInventory } = useHeroInventory();
  const { page, handlePageChange, ...filters } = useHeroItemFilters();

  const items = useMemo(() => {
    return getInventoryItems(heroInventory, filters.itemFilters);
  }, [heroInventory, filters.itemFilters]);

  const pagination = usePagination(items, 20, page);
  const hasItems = heroInventory.some(({ id }) => id !== silverItem.id);

  return (
    <Section>
      <SectionContent>
        <InformationPopover ariaLabel={t('Inventory')}>
          <Text>
            {t(
              "Your hero's equipment will give you advantages that will help you outperform your opponents. You may change your hero's equipment whenever your hero is not travelling. Items that affect villages or buildings apply to the village the hero is currently assigned to.",
            )}
          </Text>
        </InformationPopover>
        <Text as="h2">{t('Inventory')}</Text>
      </SectionContent>
      <SilverBalance
        amount={getOwnedHeroItemAmount(heroInventory, silverItem.id)}
      />
      <HeroEquipment />
      <SectionContent>
        <Text as="h3">{t('Items')}</Text>
      </SectionContent>
      <HeroItemFilters {...filters} />
      {items.length === 0 ? (
        <Text variant="muted">
          {hasItems
            ? t('No inventory items match your filters')
            : t(
                "Your hero doesn't have any items yet. Go on adventures or visit auctions to get some.",
              )}
        </Text>
      ) : (
        <ul className="flex flex-col gap-2">
          {pagination.currentPageItems.map(({ item, amount }) => (
            <li
              key={item.id}
              className="flex items-center gap-3 rounded-md border border-border p-2"
            >
              <HeroItemIcon
                item={item}
                className={clsx(
                  'size-8 shrink-0',
                  itemRarityClassNames[item.rarity],
                )}
              />
              <div className="flex min-w-0 flex-1 flex-col">
                <Text className="font-medium">
                  {formatNumber(amount)}x{' '}
                  {t(`ITEMS.${item.name}.NAME`, { count: amount })}
                </Text>
                <Text
                  variant="muted"
                  className="text-sm"
                >
                  {t(`ITEMS.${item.name}.DESCRIPTION`)}
                </Text>
              </div>
              <HeroItemAction
                item={item}
                amount={amount}
              />
            </li>
          ))}
        </ul>
      )}
      <div className="flex w-full justify-end">
        <Pagination
          {...pagination}
          setPage={handlePageChange}
        />
      </div>
    </Section>
  );
};
