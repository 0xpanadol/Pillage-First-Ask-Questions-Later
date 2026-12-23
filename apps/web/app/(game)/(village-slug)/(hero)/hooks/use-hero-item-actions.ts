import { type QueryKey, useMutation } from '@tanstack/react-query';
import { use } from 'react';
import { useTranslation } from 'react-i18next';
import type { HeroItem } from '@pillage-first/types/models/hero-item';
import type { HeroLoadoutSlot } from '@pillage-first/types/models/hero-loadout';
import {
  adventurePointsCacheKey,
  currentVillageCacheKey,
  effectsCacheKey,
  eventsCacheKey,
  heroCacheKey,
  heroInventoryCacheKey,
  heroLoadoutCacheKey,
  loyaltyCacheKey,
  villageTroopsCacheKey,
} from 'app/(game)/constants/query-keys';
import { useGameToast } from 'app/(game)/hooks/use-game-toast';
import { ApiContext } from 'app/(game)/providers/api-context';
import { invalidateQueries } from 'app/utils/react-query';

type HeroItemActionArgs = {
  item: HeroItem;
  amount: number;
};

const equipmentQueryKeys: QueryKey[] = [
  [heroCacheKey],
  [heroLoadoutCacheKey],
  [heroInventoryCacheKey],
];

const queryKeysByUsedItem: Partial<Record<HeroItem['name'], QueryKey[]>> = {
  HEALING_POTION: [[heroCacheKey]],
  EXPERIENCE_SCROLL: [[heroCacheKey]],
  BOOK_OF_WISDOM: [[heroCacheKey], [effectsCacheKey], [currentVillageCacheKey]],
  REVIVAL_POTION: [
    [heroCacheKey],
    [effectsCacheKey],
    [currentVillageCacheKey],
    [villageTroopsCacheKey],
    [eventsCacheKey, 'heroRevival'],
  ],
  ADVENTURE_MAP: [[adventurePointsCacheKey]],
  LOYALTY_SEAL: [[loyaltyCacheKey]],
};

export const useHeroItemActions = () => {
  const { apiClient } = use(ApiContext);
  const { t } = useTranslation();
  const gameToast = useGameToast();

  const { mutate: equipItem, isPending: isEquippingItem } = useMutation({
    mutationFn: async ({ item, amount }: HeroItemActionArgs) => {
      await apiClient.patch('/me/hero/equipped-items', {
        body: { itemId: item.id, amount },
      });
    },
    onSuccess: async (_data, _args, _onMutateResult, context) => {
      await invalidateQueries(context, equipmentQueryKeys);
    },
  });

  const { mutate: unequipItem, isPending: isUnequippingItem } = useMutation({
    mutationFn: async (slot: HeroLoadoutSlot) => {
      await apiClient.delete('/me/hero/equipped-items/:slot', {
        path: { slot },
      });
    },
    onSuccess: async (_data, _args, _onMutateResult, context) => {
      await invalidateQueries(context, equipmentQueryKeys);
    },
  });

  const { mutate: consumeItem, isPending: isConsumingItem } = useMutation({
    mutationFn: async ({ item, amount }: HeroItemActionArgs) => {
      await apiClient.post('/me/hero/item', {
        body: { itemId: item.id, amount },
      });
    },
    onSuccess: async (_data, { item, amount }, _onMutateResult, context) => {
      await invalidateQueries(context, [
        [heroInventoryCacheKey],
        ...(queryKeysByUsedItem[item.name] ?? []),
      ]);

      gameToast(
        'hero-item-used',
        t('Used {{count}} {{itemName}}', {
          count: amount,
          itemName: t(`ITEMS.${item.name}.NAME`, { count: amount }),
        }),
        { variant: 'success' },
      );
    },
  });

  return {
    equipItem,
    unequipItem,
    consumeItem,
    isPending: isEquippingItem || isUnequippingItem || isConsumingItem,
  };
};
