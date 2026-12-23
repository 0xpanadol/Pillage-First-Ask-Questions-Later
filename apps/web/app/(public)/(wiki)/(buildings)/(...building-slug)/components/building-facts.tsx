import { useTranslation } from 'react-i18next';
import type { Building } from '@pillage-first/types/models/building';
import { getDependentBuildings } from 'app/(public)/(wiki)/(buildings)/(...building-slug)/utils/building-dependents';
import { BuildingRequirementList } from 'app/(public)/(wiki)/(buildings)/components/building-requirement-list';
import { WikiBuildingLink } from 'app/(public)/(wiki)/components/wiki-building-link';
import { WikiFact, WikiFacts } from 'app/(public)/(wiki)/components/wiki-facts';
import { WikiLink } from 'app/(public)/(wiki)/components/wiki-link';
import { getBuildingTribe } from 'app/(public)/(wiki)/utils/wiki-content';

// Fields are a part of the village from the very beginning.
const isResourceField = ({ category }: Building): boolean => {
  return category === 'resource-production';
};

const canBuildMultiple = ({ buildingRequirements }: Building): boolean => {
  return buildingRequirements.some(
    (requirement) => requirement.type === 'amount' && requirement.amount > 1,
  );
};

type BuildingFactsProps = {
  building: Building;
};

export const BuildingFacts = ({ building }: BuildingFactsProps) => {
  const { t } = useTranslation('public');
  const { t: tAssets } = useTranslation();
  const { id, buildingRequirements, maxLevel } = building;

  const tribe = getBuildingTribe(building);
  const conflictingBuildings = buildingRequirements.filter((requirement) => {
    return requirement.type === 'conflict';
  });
  const dependentBuildings = getDependentBuildings(id);

  const amountPerVillage = (() => {
    if (isResourceField(building)) {
      return (
        <>
          {t('Depends on the tile of the village')} (
          <WikiLink to="/wiki/map">{t('see the map')}</WikiLink>)
        </>
      );
    }

    if (canBuildMultiple(building)) {
      return t(
        'Any number, as soon as one of them has reached level {{maxLevel}}',
        { maxLevel },
      );
    }

    return t('One');
  })();

  return (
    <WikiFacts>
      <WikiFact label={t('Tribe')}>
        {tribe ? (
          <WikiLink to="/wiki/tribes">
            {tAssets(`TRIBES.${tribe.toUpperCase()}`)}
          </WikiLink>
        ) : (
          t('All tribes')
        )}
      </WikiFact>
      <WikiFact label={t('Highest level')}>{maxLevel}</WikiFact>
      <WikiFact label={t('Amount per village')}>{amountPerVillage}</WikiFact>
      {conflictingBuildings.length > 0 && (
        <WikiFact label={t("Can't be combined with")}>
          <ul className="flex flex-col gap-1">
            {conflictingBuildings.map(({ buildingId }) => (
              <li key={buildingId}>
                <WikiBuildingLink buildingId={buildingId} />
              </li>
            ))}
          </ul>
        </WikiFact>
      )}
      <WikiFact label={t('Requirements')}>
        <BuildingRequirementList building={building} />
      </WikiFact>
      {dependentBuildings.length > 0 && (
        <WikiFact label={t('Required by')}>
          <ul className="flex flex-col gap-1">
            {dependentBuildings.map(({ buildingId, level }) => (
              <li key={buildingId}>
                <WikiBuildingLink buildingId={buildingId} />{' '}
                {t('at level {{level}}', { level })}
              </li>
            ))}
          </ul>
        </WikiFact>
      )}
    </WikiFacts>
  );
};
