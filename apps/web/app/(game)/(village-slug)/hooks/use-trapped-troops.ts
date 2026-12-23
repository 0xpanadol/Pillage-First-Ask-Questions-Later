import { useMutation, useSuspenseQuery } from '@tanstack/react-query';
import { use } from 'react';
import type { Village } from '@pillage-first/types/models/village';
import { useCurrentVillage } from 'app/(game)/(village-slug)/hooks/current-village/use-current-village';
import {
  currentVillageCacheKey,
  effectsCacheKey,
  heroCacheKey,
  trappedTroopsCacheKey,
  trapperCagesCacheKey,
  troopMovementsCacheKey,
  villageUnitCountCacheKey,
} from 'app/(game)/constants/query-keys';
import { ApiContext } from 'app/(game)/providers/api-context';
import { invalidateQueries } from 'app/utils/react-query';

export const useTrappedTroops = () => {
  const { apiClient } = use(ApiContext);
  const { currentVillage } = useCurrentVillage();

  const { data: trappedTroops } = useSuspenseQuery({
    queryKey: [trappedTroopsCacheKey, currentVillage.id],
    queryFn: async () => {
      const { data } = await apiClient.get(
        '/villages/:villageId/trapped-troops',
        {
          path: {
            villageId: currentVillage.id,
          },
        },
      );

      return data;
    },
  });

  const { mutate: releasePrisoners, isPending: isReleasingPrisoners } =
    useMutation({
      mutationFn: async (homeVillageId: Village['id']) => {
        await apiClient.post('/villages/:villageId/trapped-troops/release', {
          path: {
            villageId: currentVillage.id,
          },
          body: {
            villageId: homeVillageId,
          },
        });
      },
      onSuccess: async (_data, _vars, _onMutateResult, context) => {
        await invalidateQueries(context, [
          [trappedTroopsCacheKey],
          [trapperCagesCacheKey, currentVillage.id],
          [troopMovementsCacheKey],
        ]);
      },
    });

  const { mutate: disbandCaptives, isPending: isDisbandingCaptives } =
    useMutation({
      mutationFn: async (captorVillageId: Village['id']) => {
        await apiClient.post('/villages/:villageId/trapped-troops/disband', {
          path: {
            villageId: currentVillage.id,
          },
          body: {
            villageId: captorVillageId,
          },
        });
      },
      onSuccess: async (_data, _vars, _onMutateResult, context) => {
        await invalidateQueries(context, [
          [trappedTroopsCacheKey],
          [villageUnitCountCacheKey, currentVillage.id],
          [currentVillageCacheKey, currentVillage.slug],
          [effectsCacheKey, currentVillage.tileId],
          [heroCacheKey],
        ]);
      },
    });

  return {
    ...trappedTroops,
    releasePrisoners,
    isReleasingPrisoners,
    disbandCaptives,
    isDisbandingCaptives,
  };
};
