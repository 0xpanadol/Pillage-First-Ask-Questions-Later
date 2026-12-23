import { useSuspenseQuery } from '@tanstack/react-query';
import { use } from 'react';
import type { Village } from '@pillage-first/types/models/village';
import { villageTroopsCacheKey } from 'app/(game)/constants/query-keys';
import { ApiContext } from 'app/(game)/providers/api-context';

export const useStationedTroops = (tileId: Village['tileId']) => {
  const { apiClient } = use(ApiContext);

  const { data: stationedTroops } = useSuspenseQuery({
    queryKey: [villageTroopsCacheKey, tileId],
    queryFn: async () => {
      const { data } = await apiClient.get('/tiles/:tileId/stationed-troops', {
        path: {
          tileId,
        },
      });

      return data;
    },
  });

  return {
    stationedTroops,
  };
};
