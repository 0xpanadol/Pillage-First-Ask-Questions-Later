import { useMutation, useSuspenseQuery } from '@tanstack/react-query';
import { use } from 'react';
import type { EditableGameplaySettings } from '@pillage-first/types/models/gameplay-settings';
import { gameplaySettingsCacheKey } from 'app/(game)/constants/query-keys';
import { ApiContext } from 'app/(game)/providers/api-context';
import { invalidateQueries } from 'app/utils/react-query';

export const useGameplaySettings = () => {
  const { apiClient } = use(ApiContext);

  const { data: gameplaySettings } = useSuspenseQuery({
    queryKey: [gameplaySettingsCacheKey],
    queryFn: async () => {
      const { data } = await apiClient.get('/gameplay-settings');

      return data;
    },
    staleTime: Number.POSITIVE_INFINITY,
    gcTime: Number.POSITIVE_INFINITY,
  });

  const { mutate: updateGameplaySettings } = useMutation<
    void,
    Error,
    Partial<EditableGameplaySettings>
  >({
    mutationFn: async (body) => {
      await apiClient.patch('/gameplay-settings', { body });
    },
    onSuccess: async (_, _args, _onMutateResult, context) => {
      await invalidateQueries(context, [[gameplaySettingsCacheKey]]);
    },
  });

  return {
    gameplaySettings,
    updateGameplaySettings,
  };
};
