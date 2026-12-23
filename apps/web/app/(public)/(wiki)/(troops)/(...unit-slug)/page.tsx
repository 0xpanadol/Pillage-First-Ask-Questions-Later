import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router';
import { UnitDetails } from 'app/(public)/(wiki)/(troops)/(...unit-slug)/components/unit-details';
import { WikiNotFound } from 'app/(public)/(wiki)/components/wiki-not-found';
import { WikiPage } from 'app/(public)/(wiki)/components/wiki-page';
import { wikiUnits } from 'app/(public)/(wiki)/utils/wiki-content';
import { Text } from 'app/components/text';
import { toWikiSlug } from 'app/utils/wiki';

const WikiUnitPage = () => {
  const { t } = useTranslation('public');
  const { t: tAssets } = useTranslation();
  const { unitSlug } = useParams();

  const unit = wikiUnits.find(({ id }) => toWikiSlug(id) === unitSlug);

  if (!unit) {
    return <WikiNotFound />;
  }

  const { id: unitId, tribe } = unit;
  const name = tAssets(`UNITS.${unitId}.NAME`);

  return (
    <WikiPage
      title={name}
      description={t(
        'Everything about the {{unit}} ({{tribe}}) in Pillage First!: attributes, costs, training, research and upgrades.',
        { unit: name, tribe: tAssets(`TRIBES.${tribe.toUpperCase()}`) },
      )}
      parents={[
        { title: t('Wiki'), to: '/wiki' },
        { title: t('Troops'), to: '/wiki/troops' },
      ]}
    >
      <Text>{tAssets(`UNITS.${unitId}.DESCRIPTION`)}</Text>
      <UnitDetails
        // Starts over with the settings of another unit
        key={unitId}
        unit={unit}
      />
    </WikiPage>
  );
};

export default WikiUnitPage;
