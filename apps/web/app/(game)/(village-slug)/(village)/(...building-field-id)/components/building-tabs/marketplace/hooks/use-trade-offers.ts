import { useMutation, useSuspenseQuery } from '@tanstack/react-query';
import { use } from 'react';
import { useTranslation } from 'react-i18next';
import type { NewTradeOffer } from '@pillage-first/types/models/trade-offer';
import { useCurrentVillage } from 'app/(game)/(village-slug)/hooks/current-village/use-current-village';
import { tradeOffersCacheKey } from 'app/(game)/constants/query-keys';
import { useGameToast } from 'app/(game)/hooks/use-game-toast';
import { ApiContext } from 'app/(game)/providers/api-context';
import { invalidateQueries } from 'app/utils/react-query';

export const useTradeOffers = () => {
  const { t } = useTranslation();
  const { apiClient } = use(ApiContext);
  const gameToast = useGameToast();
  const {
    currentVillage: { id: villageId },
  } = useCurrentVillage();
  const queryKey = [tradeOffersCacheKey, villageId];

  const { data: tradeOffers } = useSuspenseQuery({
    queryKey,
    queryFn: async () => {
      const { data } = await apiClient.get(
        '/villages/:villageId/trade-offers',
        {
          path: { villageId },
        },
      );

      return data;
    },
  });

  const { mutate: postTradeOffer, isPending: isPostingTradeOffer } =
    useMutation<void, Error, NewTradeOffer>({
      mutationFn: async (body) => {
        await apiClient.post('/villages/:villageId/trade-offers', {
          path: { villageId },
          body,
        });
      },
      onSuccess: async (_, _offer, _onMutateResult, context) => {
        gameToast('trade-offer-posted', t('Trade offer posted'), {
          variant: 'success',
        });

        await invalidateQueries(context, [queryKey]);
      },
    });

  const { mutate: withdrawTradeOffer, isPending: isWithdrawingTradeOffer } =
    useMutation<void, Error, number>({
      mutationFn: async (offerId) => {
        await apiClient.delete('/trade-offers/:offerId', {
          path: { offerId },
        });
      },
      onSuccess: () => {
        gameToast('trade-offer-withdrawn', t('Trade offer withdrawn'), {
          variant: 'success',
        });
      },
      // Somebody might have accepted the offer in the meantime.
      onSettled: async (_, _error, _offerId, _onMutateResult, context) => {
        await invalidateQueries(context, [queryKey]);
      },
    });

  return {
    tradeOffers,
    postTradeOffer,
    isPostingTradeOffer,
    withdrawTradeOffer,
    isWithdrawingTradeOffer,
  };
};
