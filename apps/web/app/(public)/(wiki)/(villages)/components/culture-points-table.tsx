import { useTranslation } from 'react-i18next';
import { calculateCulturePointsRequirementForVillageCount } from '@pillage-first/game-assets/utils/culture-points';
import { formatNumber } from '@pillage-first/utils/format';
import { WikiIconLabel } from 'app/(public)/(wiki)/components/wiki-icon-label';
import { WikiTable } from 'app/(public)/(wiki)/components/wiki-table';

const FIRST_VILLAGE_COUNT = 2;
const LAST_VILLAGE_COUNT = 20;

const villageCounts = Array.from(
  { length: LAST_VILLAGE_COUNT - FIRST_VILLAGE_COUNT + 1 },
  (_, index) => FIRST_VILLAGE_COUNT + index,
);

export const CulturePointsTable = () => {
  const { t } = useTranslation('public');

  return (
    <WikiTable
      caption={t('Culture points required for every village')}
      columns={[
        {
          id: 'villages',
          header: t('Villages'),
          renderCell: (villageCount) => villageCount,
        },
        {
          id: 'culture-points',
          header: <WikiIconLabel type="culturePoints" />,
          renderCell: (villageCount) =>
            formatNumber(
              calculateCulturePointsRequirementForVillageCount(villageCount, 1),
            ),
        },
      ]}
      rows={villageCounts}
      getRowId={(villageCount) => villageCount}
    />
  );
};
