import { useSuspenseQuery } from '@tanstack/react-query';
import { use, useMemo } from 'react';
import { usePreferences } from 'app/(game)/(village-slug)/hooks/use-preferences';
import { sortVillages } from 'app/(game)/(village-slug)/utils/sort-villages';
import { villageListingCacheKey } from 'app/(game)/constants/query-keys';
import { ApiContext } from 'app/(game)/providers/api-context';

export const usePlayerVillageListing = () => {
  const { apiClient } = use(ApiContext);
  const { preferences } = usePreferences();

  const { data: playerVillages } = useSuspenseQuery({
    queryKey: [villageListingCacheKey],
    queryFn: async () => {
      const { data } = await apiClient.get('/me/villages');

      return data;
    },
  });

  const sortedPlayerVillages = useMemo(() => {
    return sortVillages(playerVillages, preferences.villageSort);
  }, [playerVillages, preferences.villageSort]);

  return {
    playerVillages: sortedPlayerVillages,
  };
};
