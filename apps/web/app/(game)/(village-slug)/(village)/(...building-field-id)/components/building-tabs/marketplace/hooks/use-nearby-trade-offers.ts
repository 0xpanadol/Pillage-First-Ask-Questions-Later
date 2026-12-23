import { useMutation, useSuspenseQuery } from '@tanstack/react-query';
import { use } from 'react';
import { useTranslation } from 'react-i18next';
import type { NearbyTradeOffer } from '@pillage-first/types/models/trade-offer';
import { useCurrentVillage } from 'app/(game)/(village-slug)/hooks/current-village/use-current-village';
import {
  currentVillageCacheKey,
  eventsCacheKey,
  nearbyTradeOffersCacheKey,
} from 'app/(game)/constants/query-keys';
import { useGameToast } from 'app/(game)/hooks/use-game-toast';
import { ApiContext } from 'app/(game)/providers/api-context';
import { invalidateQueries } from 'app/utils/react-query';

const MIN_REFETCH_INTERVAL = 1000;

// Offers that expire make room for new ones.
const getTimeUntilNextExpiry = (offers: NearbyTradeOffer[] = []) => {
  if (offers.length === 0) {
    return false;
  }

  const nextExpiry = Math.min(...offers.map(({ expiresAt }) => expiresAt));

  return Math.max(MIN_REFETCH_INTERVAL, nextExpiry - Date.now());
};

export const useNearbyTradeOffers = () => {
  const { t } = useTranslation();
  const { apiClient } = use(ApiContext);
  const gameToast = useGameToast();
  const {
    currentVillage: { id: villageId },
  } = useCurrentVillage();

  const { data: nearbyTradeOffers } = useSuspenseQuery({
    queryKey: [nearbyTradeOffersCacheKey, villageId],
    queryFn: async () => {
      const { data } = await apiClient.get(
        '/villages/:villageId/nearby-trade-offers',
        { path: { villageId } },
      );

      return data;
    },
    refetchInterval: ({ state }) => getTimeUntilNextExpiry(state.data),
  });

  const { mutate: acceptTradeOffer, isPending: isAcceptingTradeOffer } =
    useMutation<void, Error, number>({
      mutationFn: async (offerId) => {
        await apiClient.post(
          '/villages/:villageId/nearby-trade-offers/:offerId/accept',
          { path: { villageId, offerId } },
        );
      },
      onSuccess: () => {
        gameToast('trade-offer-taken', t('Merchants are on their way'), {
          variant: 'success',
        });
      },
      // Offers that couldn't be accepted aren't available anymore either.
      onSettled: async (_, _error, _offerId, _onMutateResult, context) => {
        await invalidateQueries(context, [
          [nearbyTradeOffersCacheKey],
          [currentVillageCacheKey],
          [eventsCacheKey, 'resourceTransfer', villageId],
        ]);
      },
    });

  return {
    nearbyTradeOffers,
    acceptTradeOffer,
    isAcceptingTradeOffer,
  };
};
