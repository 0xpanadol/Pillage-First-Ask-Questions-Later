import { useSuspenseQuery } from '@tanstack/react-query';
import { use } from 'react';
import { useCurrentVillage } from 'app/(game)/(village-slug)/hooks/current-village/use-current-village';
import { treasuryArtifactsCacheKey } from 'app/(game)/constants/query-keys';
import { ApiContext } from 'app/(game)/providers/api-context';

export const useTreasuryArtifacts = () => {
  const { apiClient } = use(ApiContext);
  const { currentVillage } = useCurrentVillage();

  const { data: treasuryArtifacts } = useSuspenseQuery({
    queryKey: [treasuryArtifactsCacheKey],
    queryFn: async () => {
      const { data } = await apiClient.get('/me/treasury-artifacts');

      return data;
    },
  });

  return {
    treasuryArtifacts,
    currentVillageArtifact:
      treasuryArtifacts.find(({ villageId }) => {
        return villageId === currentVillage.id;
      }) ?? null,
  };
};
