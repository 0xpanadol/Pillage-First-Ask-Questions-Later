import { useMutation } from '@tanstack/react-query';
import { use } from 'react';
import { useTranslation } from 'react-i18next';
import type { HeroItem } from '@pillage-first/types/models/hero-item';
import { useCurrentVillage } from 'app/(game)/(village-slug)/hooks/current-village/use-current-village';
import { useCreateEvent } from 'app/(game)/(village-slug)/hooks/use-create-event';
import {
  currentVillageCacheKey,
  effectsCacheKey,
  heroInventoryCacheKey,
  treasuryArtifactsCacheKey,
} from 'app/(game)/constants/query-keys';
import { useGameToast } from 'app/(game)/hooks/use-game-toast';
import { ApiContext } from 'app/(game)/providers/api-context';
import { invalidateQueries } from 'app/utils/react-query';

export const useArtifactActions = () => {
  const { t } = useTranslation();
  const gameToast = useGameToast();
  const { apiClient } = use(ApiContext);
  const { currentVillage } = useCurrentVillage();
  const { createEvent, isPending: isActivatingArtifact } =
    useCreateEvent('artifactActivation');

  const { mutate: removeArtifact, isPending: isRemovingArtifact } = useMutation(
    {
      mutationFn: async () => {
        await apiClient.delete('/villages/:villageId/treasury-artifact', {
          path: { villageId: currentVillage.id },
        });
      },
      onSuccess: async (_data, _args, _onMutateResult, context) => {
        await invalidateQueries(context, [
          [treasuryArtifactsCacheKey],
          [heroInventoryCacheKey],
          [effectsCacheKey],
          [currentVillageCacheKey, currentVillage.slug],
        ]);

        gameToast('artifact-removed', t('Artifact returned to your hero'), {
          variant: 'success',
        });
      },
    },
  );

  const activateArtifact = (itemId: HeroItem['id']) => {
    createEvent({
      itemId,
      cachesToClearImmediately: [
        [treasuryArtifactsCacheKey],
        [heroInventoryCacheKey],
      ],
    });
  };

  return {
    activateArtifact,
    removeArtifact,
    isPending: isActivatingArtifact || isRemovingArtifact,
  };
};
