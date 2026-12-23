import { useTranslation } from 'react-i18next';
import type { Building } from '@pillage-first/types/models/building';
import { BuildingRequirementList } from 'app/(public)/(wiki)/(buildings)/components/building-requirement-list';
import { BuildingTribe } from 'app/(public)/(wiki)/(buildings)/components/building-tribe';
import { WikiBuildingLink } from 'app/(public)/(wiki)/components/wiki-building-link';
import { WikiTable } from 'app/(public)/(wiki)/components/wiki-table';
import { wikiBuildings } from 'app/(public)/(wiki)/utils/wiki-content';

type BuildingsTableProps = {
  category: Building['category'];
};

export const BuildingsTable = ({ category }: BuildingsTableProps) => {
  const { t } = useTranslation('public');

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
          renderCell: (building) => <BuildingTribe building={building} />,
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
