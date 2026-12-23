import { useMutation, useSuspenseQuery } from '@tanstack/react-query';
import { use } from 'react';
import type { FarmListDto } from '@pillage-first/types/dtos/farm-list';
import type { Tile } from '@pillage-first/types/models/tile';
import type { TroopAmounts } from '@pillage-first/types/models/troop';
import { farmListsCacheKey } from 'app/(game)/constants/query-keys';
import { ApiContext } from 'app/(game)/providers/api-context';
import { invalidateQueries } from 'app/utils/react-query';

type SetFarmListTargetsArgs = {
  tileIds: Tile['id'][];
  troops: TroopAmounts;
};

export const useFarmList = (farmListId: FarmListDto['id']) => {
  const { apiClient } = use(ApiContext);

  const { data: farmList } = useSuspenseQuery({
    queryKey: [farmListsCacheKey, farmListId],
    queryFn: async () => {
      const { data } = await apiClient.get('/farm-lists/:farmListId', {
        path: {
          farmListId,
        },
      });

      return data;
    },
  });

  const { mutate: setFarmListTargets, isPending: isSettingFarmListTargets } =
    useMutation({
      mutationFn: async ({ tileIds, troops }: SetFarmListTargetsArgs) => {
        await apiClient.patch('/farm-lists/:farmListId/targets', {
          path: {
            farmListId,
          },
          body: { tileIds, troops },
        });
      },
      onSuccess: async (_data, _vars, _onMutateResult, context) => {
        await invalidateQueries(context, [[farmListsCacheKey]]);
      },
    });

  const { mutate: removeFarmListTargets } = useMutation({
    mutationFn: async (tileIds: Tile['id'][]) => {
      await apiClient.delete('/farm-lists/:farmListId/targets', {
        path: {
          farmListId,
        },
        body: tileIds,
      });
    },
    onSuccess: async (_data, _vars, _onMutateResult, context) => {
      await invalidateQueries(context, [[farmListsCacheKey]]);
    },
  });

  return {
    farmList,
    setFarmListTargets,
    isSettingFarmListTargets,
    removeFarmListTargets,
  };
};
