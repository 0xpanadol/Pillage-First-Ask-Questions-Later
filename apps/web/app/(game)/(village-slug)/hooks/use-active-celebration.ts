import { useSuspenseQuery } from '@tanstack/react-query';
import { use } from 'react';
import { useCurrentVillage } from 'app/(game)/(village-slug)/hooks/current-village/use-current-village';
import { useOngoing } from 'app/(game)/(village-slug)/hooks/use-ongoing';
import { villageCelebrationCacheKey } from 'app/(game)/constants/query-keys';
import { ApiContext } from 'app/(game)/providers/api-context';

export const useActiveCelebration = () => {
  const { apiClient } = use(ApiContext);
  const { currentVillage } = useCurrentVillage();

  const { data: celebration } = useSuspenseQuery({
    queryKey: [villageCelebrationCacheKey, currentVillage.id],
    queryFn: async () => {
      const { data } = await apiClient.get('/villages/:villageId/celebration', {
        path: { villageId: currentVillage.id },
      });

      return data;
    },
  });

  return useOngoing(celebration);
};
