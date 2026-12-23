import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import type { NpcAggression } from '@pillage-first/types/models/gameplay-settings';

type NpcAggressionOption = {
  value: NpcAggression;
  label: string;
  description: string;
};

export const useNpcAggressionOptions = (): NpcAggressionOption[] => {
  const { t } = useTranslation();

  return useMemo(
    () => [
      {
        value: 'peaceful',
        label: t('Peaceful'),
        description: t('Other players never attack your villages.'),
      },
      {
        value: 'normal',
        label: t('Normal'),
        description: t(
          'Factions that dislike you attack from time to time, but only from villages of a similar size.',
        ),
      },
      {
        value: 'aggressive',
        label: t('Aggressive'),
        description: t(
          'Factions that dislike you attack often, even from much larger villages.',
        ),
      },
    ],
    [t],
  );
};
