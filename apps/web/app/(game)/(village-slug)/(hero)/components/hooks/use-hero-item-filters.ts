import type { HeroItemSlot } from '@pillage-first/types/models/hero-item';
import { heroItemSlots } from 'app/(game)/(village-slug)/(hero)/components/utils/hero-items';
import { useFilters } from 'app/hooks/use-filters';

const defaultFilters: HeroItemSlot[] = [...heroItemSlots];

export const useHeroItemFilters = () => {
  const { filters, onFiltersChange, page, handlePageChange } =
    useFilters<HeroItemSlot>({
      paramName: 'slot',
      defaultFilters,
    });

  return {
    itemFilters: filters,
    onItemFiltersChange: onFiltersChange,
    page,
    handlePageChange,
  };
};
