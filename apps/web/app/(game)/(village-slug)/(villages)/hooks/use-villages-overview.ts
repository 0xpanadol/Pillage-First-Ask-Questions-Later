import { useSuspenseQuery } from '@tanstack/react-query';
import { use, useMemo } from 'react';
import { usePreferences } from 'app/(game)/(village-slug)/hooks/use-preferences';
import { sortVillages } from 'app/(game)/(village-slug)/utils/sort-villages';
import { villagesOverviewCacheKey } from 'app/(game)/constants/query-keys';
import { ApiContext } from 'app/(game)/providers/api-context';

export const useVillagesOverview = () => {
  const { apiClient } = use(ApiContext);
  const { preferences } = usePreferences();

  const { data } = useSuspenseQuery({
    queryKey: [villagesOverviewCacheKey],
    queryFn: async () => {
      const { data } = await apiClient.get('/me/villages/overview');

      return data;
    },
  });

  const villages = useMemo(() => {
    return sortVillages(data, preferences.villageSort);
  }, [data, preferences.villageSort]);

  return { villages };
};
