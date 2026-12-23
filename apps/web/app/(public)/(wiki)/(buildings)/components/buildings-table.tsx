import { useTranslation } from 'react-i18next';
import type { Building } from '@pillage-first/types/models/building';
import { BuildingRequirementList } from 'app/(public)/(wiki)/(buildings)/components/building-requirement-list';
import { WikiBuildingLink } from 'app/(public)/(wiki)/components/wiki-building-link';
import { WikiTable } from 'app/(public)/(wiki)/components/wiki-table';
import {
  getBuildingTribe,
  wikiBuildings,
} from 'app/(public)/(wiki)/utils/wiki-content';

type BuildingsTableProps = {
  category: Building['category'];
};

export const BuildingsTable = ({ category }: BuildingsTableProps) => {
  const { t } = useTranslation('public');
  const { t: tAssets } = useTranslation();

  return (
    <WikiTable
      caption={t('Buildings and their requirements')}
      columns={[
        {
          id: 'building',
          header: t('Building'),
          renderCell: ({ id }) => <WikiBuildingLink buildingId={id} />,
        },
        {
          id: 'tribe',
          header: t('Tribe'),
          renderCell: (building) => {
            const tribe = getBuildingTribe(building);

            return tribe ? tAssets(`TRIBES.${tribe.toUpperCase()}`) : t('All');
          },
        },
        {
          id: 'level',
          header: t('Highest level'),
          renderCell: ({ maxLevel }) => maxLevel,
        },
        {
          id: 'requirements',
          header: t('Requirements'),
          renderCell: (building) => (
            <BuildingRequirementList building={building} />
          ),
        },
      ]}
      rows={wikiBuildings.filter((building) => building.category === category)}
      getRowId={({ id }) => id}
    />
  );
};
