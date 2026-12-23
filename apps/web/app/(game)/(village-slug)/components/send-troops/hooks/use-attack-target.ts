import { skipToken, useQuery, useQueryClient } from '@tanstack/react-query';
import { use, useCallback } from 'react';
import type { Tile } from '@pillage-first/types/models/tile';
import { attackTargetCacheKey } from 'app/(game)/constants/query-keys';
import { ApiContext } from 'app/(game)/providers/api-context';

export const useAttackTarget = (tileId: Tile['id'] | undefined) => {
  const { apiClient } = use(ApiContext);
  const queryClient = useQueryClient();

  const getAttackTarget = useCallback(
    async (targetTileId: Tile['id']) => {
      const { data } = await apiClient.get('/tiles/:tileId/attack-target', {
        path: {
          tileId: targetTileId,
        },
      });

      return data;
    },
    [apiClient],
  );

  const { data: attackTarget = null, isSuccess: isAttackTargetFetched } =
    useQuery({
      queryKey: [attackTargetCacheKey, tileId],
      queryFn: tileId === undefined ? skipToken : () => getAttackTarget(tileId),
    });

  // Targets can change hands while the form is open.
  const refetchAttackTarget = useCallback(
    (targetTileId: Tile['id']) => {
      return queryClient.fetchQuery({
        queryKey: [attackTargetCacheKey, targetTileId],
        queryFn: () => getAttackTarget(targetTileId),
        staleTime: 0,
      });
    },
    [getAttackTarget, queryClient],
  );

  return {
    attackTarget,
    isAttackTargetFetched,
    refetchAttackTarget,
  };
};
