import { useMutation } from '@tanstack/react-query';
import { use } from 'react';
import { useTranslation } from 'react-i18next';
import { gameplaySettingsCacheKey } from 'app/(game)/constants/query-keys';
import { useGameToast } from 'app/(game)/hooks/use-game-toast';
import { ApiContext } from 'app/(game)/providers/api-context';
import { gameWorldQueryFilters } from 'app/(game)/utils/game-world-queries';
import { useIntl } from 'app/hooks/use-intl';
import { invalidateQueries } from 'app/utils/react-query';
import { formatDuration } from 'app/utils/time';

export const usePauseWorld = () => {
  const { apiClient } = use(ApiContext);

  const { mutate: pauseWorld, isPending: isPausing } = useMutation({
    mutationFn: async () => {
      await apiClient.post('/server/pause');
    },
    onSuccess: async (_, _args, _onMutateResult, context) => {
      await invalidateQueries(context, [[gameplaySettingsCacheKey]]);
    },
  });

  return { pauseWorld, isPausing };
};

export const useResumeWorld = () => {
  const { apiClient } = use(ApiContext);

  const { mutate: resumeWorld, isPending: isResuming } = useMutation({
    mutationFn: async () => {
      await apiClient.post('/server/resume');
    },
    onSuccess: async (_, _args, _onMutateResult, { client }) => {
      // Whatever was loaded before still counts down to the wrong moment.
      client.removeQueries({ ...gameWorldQueryFilters, type: 'inactive' });
      await client.invalidateQueries(gameWorldQueryFilters);
    },
  });

  return { resumeWorld, isResuming };
};

export const useSkipTime = () => {
  const { t } = useTranslation();
  const intl = useIntl();
  const { apiClient } = use(ApiContext);
  const gameToast = useGameToast();

  const { mutate: skipTime, isPending: isSkippingTime } = useMutation<
    void,
    Error,
    number
  >({
    mutationFn: async (duration) => {
      await apiClient.post('/server/skip-time', { body: { duration } });
    },
    onSuccess: async (_, duration, _onMutateResult, { client }) => {
      await client.invalidateQueries(gameWorldQueryFilters);

      gameToast(
        'time-skipped',
        t('Skipped {{duration}}', {
          duration: formatDuration(duration, intl, {
            omitZeroSeconds: true,
            spellOutDays: true,
          }),
        }),
        { variant: 'success' },
      );
    },
  });

  return { skipTime, isSkippingTime };
};
