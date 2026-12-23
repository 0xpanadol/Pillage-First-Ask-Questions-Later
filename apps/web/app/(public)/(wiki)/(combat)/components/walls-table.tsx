import { useTranslation } from 'react-i18next';
import { wallDefenceByTribe } from '@pillage-first/game-assets/buildings';
import { getWallBuildingId } from '@pillage-first/game-assets/village';
import type { Tribe } from '@pillage-first/types/models/tribe';
import { formatNumber, formatPercentage } from '@pillage-first/utils/format';
import { getBuildingDefence } from '@pillage-first/utils/game/combat';
import { WikiBuildingLink } from 'app/(public)/(wiki)/components/wiki-building-link';
import { WikiTable } from 'app/(public)/(wiki)/components/wiki-table';
import { wikiTribes } from 'app/(public)/(wiki)/utils/wiki-content';

const WALL_LEVEL = 20;

const tribesWithWalls: Tribe[] = wikiTribes.filter(
  (tribe) => tribe !== 'nature',
);

export const WallsTable = () => {
  const { t } = useTranslation('public');
  const { t: tAssets } = useTranslation();

  return (
    <WikiTable
      caption={t('Walls of all tribes')}
      columns={[
        {
          id: 'wall',
          header: t('Wall'),
          renderCell: (tribe) => (
            <WikiBuildingLink buildingId={getWallBuildingId(tribe)} />
          ),
        },
        {
          id: 'tribe',
          header: t('Tribe'),
          renderCell: (tribe) => tAssets(`TRIBES.${tribe.toUpperCase()}`),
        },
        {
          id: 'defence-bonus',
          header: t('Defence bonus at level {{level}}', { level: WALL_LEVEL }),
          renderCell: (tribe) =>
            formatPercentage(
              getBuildingDefence(tribe, WALL_LEVEL, 0).wallMultiplier,
            ),
        },
        {
          id: 'defence',
          header: t('Defence at level {{level}}', { level: WALL_LEVEL }),
          renderCell: (tribe) =>
            formatNumber(getBuildingDefence(tribe, WALL_LEVEL, 0).flatDefence),
        },
        {
          id: 'durability',
          header: t('Durability'),
          renderCell: (tribe) => `${wallDefenceByTribe[tribe].durability}×`,
        },
      ]}
      rows={tribesWithWalls}
      getRowId={(tribe) => tribe}
    />
  );
};
