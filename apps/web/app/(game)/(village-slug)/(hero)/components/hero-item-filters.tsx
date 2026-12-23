import { useTranslation } from 'react-i18next';
import { LuListFilter } from 'react-icons/lu';
import type { HeroItemSlot } from '@pillage-first/types/models/hero-item';
import { HeroItemSlotIcon } from 'app/(game)/(village-slug)/(hero)/components/hero-item-icon';
import type { useHeroItemFilters } from 'app/(game)/(village-slug)/(hero)/components/hooks/use-hero-item-filters';
import {
  heroItemSlotLabels,
  heroItemSlots,
} from 'app/(game)/(village-slug)/(hero)/components/utils/hero-items';
import { SectionContent } from 'app/(game)/(village-slug)/components/building-layout';
import { Text } from 'app/components/text';
import { Badge } from 'app/components/ui/badge';
import { Button } from 'app/components/ui/button';
import { Checkbox } from 'app/components/ui/checkbox';
import { Label } from 'app/components/ui/label';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from 'app/components/ui/popover';

type HeroItemFiltersProps = Pick<
  ReturnType<typeof useHeroItemFilters>,
  'itemFilters' | 'onItemFiltersChange'
>;

export const HeroItemFilters = ({
  itemFilters,
  onItemFiltersChange,
}: HeroItemFiltersProps) => {
  const { t } = useTranslation();

  const updateFilter = (filter: HeroItemSlot, isChecked: boolean) => {
    onItemFiltersChange(
      isChecked
        ? Array.from(new Set([...itemFilters, filter]))
        : itemFilters.filter((value) => value !== filter),
    );
  };

  return (
    <SectionContent>
      <Text className="font-medium">{t('Filter items')}</Text>
      <Popover>
        <PopoverTrigger
          render={
            <Button
              aria-label={t('Item filters')}
              className="w-fit"
              size="sm"
              variant="outline"
            >
              <LuListFilter className="size-4" />
              {t('Item filters')}
              <Badge variant="secondary">{itemFilters.length}</Badge>
            </Button>
          }
        />
        <PopoverContent
          align="start"
          className="w-72 p-3"
          disableAnchorTracking
        >
          <div className="grid gap-1">
            {heroItemSlots.map((slot) => {
              const id = `hero-item-filter-${slot}`;

              return (
                <div
                  key={slot}
                  className="flex items-center gap-2 rounded-sm px-1 py-1 text-sm hover:bg-accent"
                >
                  <Checkbox
                    id={id}
                    checked={itemFilters.includes(slot)}
                    onCheckedChange={(checked) => updateFilter(slot, checked)}
                  />
                  <Label
                    className="min-w-0 flex-1 cursor-pointer justify-between gap-3"
                    htmlFor={id}
                  >
                    <span className="truncate">
                      {t(heroItemSlotLabels[slot])}
                    </span>
                    <span className="text-muted-foreground grayscale">
                      <HeroItemSlotIcon
                        slot={slot}
                        className="size-4"
                      />
                    </span>
                  </Label>
                </div>
              );
            })}
          </div>
        </PopoverContent>
      </Popover>
    </SectionContent>
  );
};
