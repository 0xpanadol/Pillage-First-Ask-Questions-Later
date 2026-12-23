import { useTranslation } from 'react-i18next';
import { merchantsMap } from '@pillage-first/game-assets/merchants';
import { getBuildingDefinition } from '@pillage-first/game-assets/utils/buildings';
import {
  PLAYABLE_TRIBES,
  type PlayableTribe,
} from '@pillage-first/types/models/tribe';
import { formatNumber } from '@pillage-first/utils/format';
import { WikiTable } from 'app/(public)/(wiki)/components/wiki-table';

const tradeOffice = getBuildingDefinition('TRADE_OFFICE');

const calculateHighestCapacity = (tribe: PlayableTribe): number => {
  const [{ valuesPerLevel }] = tradeOffice.effects(tribe);

  return Math.round(
    merchantsMap.get(tribe)!.merchantCapacity *
      valuesPerLevel[tradeOffice.maxLevel],
  );
};

export const MerchantsTable = () => {
  const { t } = useTranslation('public');
  const { t: tAssets } = useTranslation();

  return (
    <WikiTable
      caption={t('Merchants of all tribes')}
      columns={[
        {
          id: 'tribe',
          header: t('Tribe'),
          renderCell: (tribe) => tAssets(`TRIBES.${tribe.toUpperCase()}`),
        },
        {
          id: 'speed',
          header: t('Fields per hour'),
          renderCell: (tribe) => merchantsMap.get(tribe)!.merchantSpeed,
        },
        {
          id: 'capacity',
          header: t('Capacity'),
          renderCell: (tribe) =>
            formatNumber(merchantsMap.get(tribe)!.merchantCapacity),
        },
        {
          id: 'highest-capacity',
          header: t('Capacity with a Trade Office at level {{level}}', {
            level: tradeOffice.maxLevel,
          }),
          renderCell: (tribe) => formatNumber(calculateHighestCapacity(tribe)),
        },
      ]}
      rows={PLAYABLE_TRIBES}
      getRowId={(tribe) => tribe}
    />
  );
};
