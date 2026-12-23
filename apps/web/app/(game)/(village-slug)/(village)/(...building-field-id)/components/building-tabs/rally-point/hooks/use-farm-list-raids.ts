import { useMutation } from '@tanstack/react-query';
import { use } from 'react';
import { useTranslation } from 'react-i18next';
import type {
  FarmListDto,
  FarmListRaidsDto,
} from '@pillage-first/types/dtos/farm-list';
import type { Tile } from '@pillage-first/types/models/tile';
import type { Village } from '@pillage-first/types/models/village';
import {
  farmListsCacheKey,
  troopMovementsCacheKey,
  villageTroopsCacheKey,
  villageUnitCountCacheKey,
} from 'app/(game)/constants/query-keys';
import { useGameToast } from 'app/(game)/hooks/use-game-toast';
import { ApiContext } from 'app/(game)/providers/api-context';
import { invalidateQueries } from 'app/utils/react-query';

type FarmListRaids = {
  farmListId: FarmListDto['id'];
  // The whole list is raided if there are no targets to choose from it.
  tileIds?: Tile['id'][];
};

export const useFarmListRaids = ({
  id: villageId,
  tileId: villageTileId,
}: Pick<Village, 'id' | 'tileId'>) => {
  const { t } = useTranslation();
  const { apiClient } = use(ApiContext);
  const gameToast = useGameToast();

  const { mutate: sendFarmListRaids, isPending: isSendingFarmListRaids } =
    useMutation<FarmListRaidsDto, Error, FarmListRaids[]>({
      mutationFn: async (farmLists) => {
        let sentRaids = 0;
        let skippedRaids = 0;

        // Lists share the troops of the village, so they have to take turns.
        for (const { farmListId, tileIds } of farmLists) {
          const { data } = await apiClient.post(
            '/farm-lists/:farmListId/raids',
            {
              path: {
                farmListId,
              },
              body: { tileIds },
            },
          );

          sentRaids += data.sentRaids;
          skippedRaids += data.skippedRaids;
        }

        return { sentRaids, skippedRaids };
      },
      onSuccess: ({ sentRaids, skippedRaids }) => {
        if (sentRaids === 0) {
          gameToast(
            'farm-list-raids-sent',
            t("There aren't enough troops at home to raid any target"),
            { variant: 'warning' },
          );
          return;
        }

        gameToast(
          'farm-list-raids-sent',
          t('{{count}} raids sent', { count: sentRaids }),
          {
            variant: 'success',
            description:
              skippedRaids > 0
                ? t(
                    "{{count}} targets were skipped because there aren't enough troops at home",
                    { count: skippedRaids },
                  )
                : undefined,
          },
        );
      },
      // Some lists may have been raided already when another one fails.
      onSettled: async (_data, _error, _vars, _onMutateResult, context) => {
        await invalidateQueries(context, [
          [farmListsCacheKey],
          [villageTroopsCacheKey, villageTileId],
          [villageUnitCountCacheKey, villageId],
          [troopMovementsCacheKey],
        ]);
      },
    });

  return {
    sendFarmListRaids,
    isSendingFarmListRaids,
  };
};
