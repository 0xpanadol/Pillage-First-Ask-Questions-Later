import { useSuspenseQuery } from '@tanstack/react-query';
import { use } from 'react';
import { useOngoing } from 'app/(game)/(village-slug)/hooks/use-ongoing';
import { breweryCacheKey } from 'app/(game)/constants/query-keys';
import { ApiContext } from 'app/(game)/providers/api-context';

export const useBrewery = () => {
  const { apiClient } = use(ApiContext);

  const {
    data: { level, celebration },
  } = useSuspenseQuery({
    queryKey: [breweryCacheKey],
    queryFn: async () => {
      const { data } = await apiClient.get('/me/brewery');

      return data;
    },
  });

  return {
    breweryLevel: level,
    breweryCelebration: useOngoing(celebration),
  };
};
