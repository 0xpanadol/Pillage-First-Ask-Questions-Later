import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router';
import { BuildingFacts } from 'app/(public)/(wiki)/(buildings)/(...building-slug)/components/building-facts';
import { BuildingLevelTable } from 'app/(public)/(wiki)/(buildings)/(...building-slug)/components/building-level-table';
import { BuildingNotes } from 'app/(public)/(wiki)/(buildings)/(...building-slug)/components/building-notes';
import { BuildingUnits } from 'app/(public)/(wiki)/(buildings)/(...building-slug)/components/building-units';
import { WikiNotFound } from 'app/(public)/(wiki)/components/wiki-not-found';
import { WikiPage } from 'app/(public)/(wiki)/components/wiki-page';
import { wikiBuildings } from 'app/(public)/(wiki)/utils/wiki-content';
import { Text } from 'app/components/text';
import { toWikiSlug } from 'app/utils/wiki';

const WikiBuildingPage = () => {
  const { t } = useTranslation('public');
  const { t: tAssets } = useTranslation();
  const { buildingSlug } = useParams();

  const building = wikiBuildings.find(
    ({ id }) => toWikiSlug(id) === buildingSlug,
  );

  if (!building) {
    return <WikiNotFound />;
  }

  const { id: buildingId } = building;
  const name = tAssets(`BUILDINGS.${buildingId}.NAME`);

  return (
    <WikiPage
      title={name}
      description={t(
        'Everything about the {{building}} in Pillage First!: requirements, costs, construction times and benefits of every level.',
        { building: name },
      )}
      parents={[
        { title: t('Wiki'), to: '/wiki' },
        { title: t('Buildings'), to: '/wiki/buildings' },
      ]}
    >
      <Text>{tAssets(`BUILDINGS.${buildingId}.DESCRIPTION`)}</Text>
      <BuildingFacts building={building} />
      <BuildingNotes buildingId={buildingId} />
      <BuildingUnits building={building} />
      <BuildingLevelTable
        // Starts over with the settings of another building
        key={buildingId}
        building={building}
      />
    </WikiPage>
  );
};

export default WikiBuildingPage;
