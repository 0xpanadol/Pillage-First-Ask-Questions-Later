import { useTranslation } from 'react-i18next';
import {
  BREWS,
  calculateBrewAttackBonus,
} from '@pillage-first/game-assets/utils/brewery';
import { brewSchema } from '@pillage-first/types/models/celebration';
import { formatPercentage } from '@pillage-first/utils/format';
import { WikiTable } from 'app/(public)/(wiki)/components/wiki-table';

const BREWERY_LEVEL = 20;

export const BrewsTable = () => {
  const { t } = useTranslation('public');
  const { t: tAssets } = useTranslation();

  return (
    <WikiTable
      caption={t('Effects of brews')}
      columns={[
        {
          id: 'brew',
          header: t('Brew'),
          renderCell: (brew) => tAssets(`BREWS.${brew}.NAME`),
        },
        {
          id: 'attack-bonus',
          header: t('Attack bonus per level'),
          renderCell: (brew) => `${BREWS[brew].attackBonusPerLevel}%`,
        },
        {
          id: 'highest-attack-bonus',
          header: t('Attack bonus at level {{level}}', {
            level: BREWERY_LEVEL,
          }),
          renderCell: (brew) =>
            `${calculateBrewAttackBonus(brew, BREWERY_LEVEL)}%`,
        },
        {
          id: 'catapults',
          header: t('Catapults'),
          renderCell: (brew) =>
            BREWS[brew].canCatapultsAim ? t('Aimed') : t('Random targets'),
        },
        {
          id: 'loyalty',
          header: t('Loyalty reduction'),
          renderCell: (brew) =>
            formatPercentage(BREWS[brew].administratorEffectiveness, false),
        },
      ]}
      rows={brewSchema.options}
      getRowId={(brew) => brew}
    />
  );
};
