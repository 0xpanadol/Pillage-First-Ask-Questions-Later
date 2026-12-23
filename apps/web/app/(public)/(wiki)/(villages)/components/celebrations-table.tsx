import { useTranslation } from 'react-i18next';
import {
  CULTURE_POINTS_CELEBRATION_COSTS,
  calculateCulturePointsCelebrationDuration,
  calculateCulturePointsCelebrationReward,
  LARGE_CELEBRATION_TOWN_HALL_LEVEL,
} from '@pillage-first/game-assets/utils/culture-points';
import { culturePointsCelebrationTypeSchema } from '@pillage-first/types/models/celebration';
import { formatNumber } from '@pillage-first/utils/format';
import { WikiResources } from 'app/(public)/(wiki)/components/wiki-resources';
import { WikiTable } from 'app/(public)/(wiki)/components/wiki-table';
import { formatTime } from 'app/utils/time';

const requiredTownHallLevels = {
  small: 1,
  large: LARGE_CELEBRATION_TOWN_HALL_LEVEL,
} as const;

export const CelebrationsTable = () => {
  const { t } = useTranslation('public');

  return (
    <WikiTable
      caption={t('Celebrations in the Town Hall')}
      columns={[
        {
          id: 'celebration',
          header: t('Celebration'),
          renderCell: (celebrationType) =>
            celebrationType === 'small' ? t('Small') : t('Large'),
        },
        {
          id: 'town-hall',
          header: t('Town Hall level'),
          renderCell: (celebrationType) =>
            requiredTownHallLevels[celebrationType],
        },
        {
          id: 'cost',
          header: t('Cost'),
          renderCell: (celebrationType) => (
            <WikiResources
              resources={CULTURE_POINTS_CELEBRATION_COSTS[celebrationType]}
            />
          ),
        },
        {
          id: 'duration',
          header: t('Longest duration'),
          renderCell: (celebrationType) =>
            formatTime(
              calculateCulturePointsCelebrationDuration({
                celebrationType,
                townHallLevel: requiredTownHallLevels[celebrationType],
                serverSpeed: 1,
              }),
            ),
        },
        {
          id: 'reward',
          header: t('Culture points'),
          renderCell: (celebrationType) =>
            t('up to {{amount}}', {
              amount: formatNumber(
                calculateCulturePointsCelebrationReward(
                  celebrationType,
                  Number.MAX_SAFE_INTEGER,
                ),
              ),
            }),
        },
      ]}
      rows={culturePointsCelebrationTypeSchema.options}
      getRowId={(celebrationType) => celebrationType}
    />
  );
};
