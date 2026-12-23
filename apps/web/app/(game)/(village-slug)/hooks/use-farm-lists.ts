import { useMutation, useSuspenseQuery } from '@tanstack/react-query';
import { use } from 'react';
import type { FarmListDto } from '@pillage-first/types/dtos/farm-list';
import type { Tile } from '@pillage-first/types/models/tile';
import { farmListsCacheKey } from 'app/(game)/constants/query-keys';
import { ApiContext } from 'app/(game)/providers/api-context';
import { invalidateQueries } from 'app/utils/react-query';

type CreateFarmListArgs = Pick<FarmListDto, 'name' | 'villageId'>;

type UpdateFarmListArgs = Pick<FarmListDto, 'id' | 'name' | 'villageId'>;

export const useFarmLists = () => {
  const { apiClient } = use(ApiContext);

  const { data: farmLists } = useSuspenseQuery({
    queryKey: [farmListsCacheKey],
    queryFn: async () => {
      const { data } = await apiClient.get('/me/farm-lists');

      return data;
    },
  });

  const { mutate: createFarmList } = useMutation({
    mutationFn: async ({ name, villageId }: CreateFarmListArgs) => {
      await apiClient.post('/villages/:villageId/farm-lists', {
        path: {
          villageId,
        },
        body: { name },
      });
    },
    onSuccess: async (_data, _vars, _onMutateResult, context) => {
      await invalidateQueries(context, [[farmListsCacheKey]]);
    },
  });

  const { mutate: updateFarmList } = useMutation({
    mutationFn: async ({ id, name, villageId }: UpdateFarmListArgs) => {
      await apiClient.patch('/farm-lists/:farmListId', {
        path: {
          farmListId: id,
        },
        body: { name, villageId },
      });
    },
    onSuccess: async (_data, _vars, _onMutateResult, context) => {
      await invalidateQueries(context, [[farmListsCacheKey]]);
    },
  });

  const { mutate: cloneFarmList } = useMutation({
    mutationFn: async ({ id, name, villageId }: UpdateFarmListArgs) => {
      await apiClient.post('/farm-lists/:farmListId/clone', {
        path: {
          farmListId: id,
        },
        body: { name, villageId },
      });
    },
    onSuccess: async (_data, _vars, _onMutateResult, context) => {
      await invalidateQueries(context, [[farmListsCacheKey]]);
    },
  });

  const { mutate: deleteFarmList } = useMutation({
    mutationFn: async (farmListId: FarmListDto['id']) => {
      await apiClient.delete('/farm-lists/:farmListId', {
        path: {
          farmListId,
        },
      });
    },
    onSuccess: async (_data, farmListId, _onMutateResult, { client }) => {
      // Targets of a list that no longer exists can't be fetched again.
      await client.invalidateQueries({
        queryKey: [farmListsCacheKey],
        exact: true,
      });
      client.removeQueries({ queryKey: [farmListsCacheKey, farmListId] });
    },
  });

  const { mutate: removeTileFromFarmLists } = useMutation({
    mutationFn: async (tileId: Tile['id']) => {
      await apiClient.delete('/me/farm-lists/targets/:tileId', {
        path: {
          tileId,
        },
      });
    },
    onSuccess: async (_data, _vars, _onMutateResult, context) => {
      await invalidateQueries(context, [[farmListsCacheKey]]);
    },
  });

  return {
    farmLists,
    createFarmList,
    updateFarmList,
    cloneFarmList,
    deleteFarmList,
    removeTileFromFarmLists,
  };
};
