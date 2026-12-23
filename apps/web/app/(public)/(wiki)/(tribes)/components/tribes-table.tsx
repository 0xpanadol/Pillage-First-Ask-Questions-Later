import { useTranslation } from 'react-i18next';
import { merchantsMap } from '@pillage-first/game-assets/merchants';
import { getWallBuildingId } from '@pillage-first/game-assets/village';
import {
  PLAYABLE_TRIBES,
  type PlayableTribe,
} from '@pillage-first/types/models/tribe';
import { formatNumber } from '@pillage-first/utils/format';
import { getBuildingTribe } from '@pillage-first/utils/game/building-requirements';
import { WikiBuildingLink } from 'app/(public)/(wiki)/components/wiki-building-link';
import { WikiIconLabel } from 'app/(public)/(wiki)/components/wiki-icon-label';
import { WikiTable } from 'app/(public)/(wiki)/components/wiki-table';
import { wikiBuildings } from 'app/(public)/(wiki)/utils/wiki-content';

const getSpecialBuildings = (tribe: PlayableTribe) => {
  const wallBuildingId = getWallBuildingId(tribe);

  return wikiBuildings.filter(
    (building) =>
      building.id !== wallBuildingId && getBuildingTribe(building) === tribe,
  );
};

export const TribesTable = () => {
  const { t } = useTranslation('public');
  const { t: tAssets } = useTranslation();

  return (
    <WikiTable
      caption={t('Differences between tribes')}
      columns={[
        {
          id: 'tribe',
          header: t('Tribe'),
          renderCell: (tribe) => tAssets(`TRIBES.${tribe.toUpperCase()}`),
        },
        {
          id: 'merchant-speed',
          header: t('Merchant speed'),
          renderCell: (tribe) => merchantsMap.get(tribe)!.merchantSpeed,
        },
        {
          id: 'merchant-capacity',
          header: <WikiIconLabel type="merchantCapacity" />,
          renderCell: (tribe) =>
            formatNumber(merchantsMap.get(tribe)!.merchantCapacity),
        },
        {
          id: 'wall',
          header: t('Wall'),
          renderCell: (tribe) => (
            <WikiBuildingLink buildingId={getWallBuildingId(tribe)} />
          ),
        },
        {
          id: 'special-buildings',
          header: t('Special buildings'),
          renderCell: (tribe) => (
            <ul className="flex flex-col gap-1">
              {getSpecialBuildings(tribe).map(({ id }) => (
                <li key={id}>
                  <WikiBuildingLink buildingId={id} />
                </li>
              ))}
            </ul>
          ),
        },
      ]}
      rows={PLAYABLE_TRIBES}
      getRowId={(tribe) => tribe}
    />
  );
};
