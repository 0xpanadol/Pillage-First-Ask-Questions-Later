import { useSuspenseQuery } from '@tanstack/react-query';
import { use } from 'react';
import { getLoyaltyAt } from '@pillage-first/game-assets/utils/loyalty';
import type { Tile } from '@pillage-first/types/models/tile';
import { useCurrentVillage } from 'app/(game)/(village-slug)/hooks/current-village/use-current-village';
import { useCountdown } from 'app/(game)/(village-slug)/hooks/use-countdown';
import { loyaltyCacheKey } from 'app/(game)/constants/query-keys';
import { ApiContext } from 'app/(game)/providers/api-context';

export const useLoyalty = (villageTileId?: Tile['id']) => {
  const { apiClient } = use(ApiContext);
  const { currentVillage } = useCurrentVillage();
  const currentTime = useCountdown();
  const tileId = villageTileId ?? currentVillage.tileId;

  const { data: loyaltySnapshot } = useSuspenseQuery({
    queryKey: [loyaltyCacheKey, tileId],
    queryFn: async () => {
      const { data } = await apiClient.get('/tiles/:tileId/loyalty', {
        path: {
          tileId,
        },
      });

      return data;
    },
  });

  return getLoyaltyAt(loyaltySnapshot, currentTime);
};
