import { useTranslation } from 'react-i18next';
import type { Building } from '@pillage-first/types/models/building';
import {
  type BuildingUnit,
  getDependentUnits,
  getTrainedUnits,
} from 'app/(public)/(wiki)/(buildings)/(...building-slug)/utils/building-dependents';
import { WikiFact, WikiFacts } from 'app/(public)/(wiki)/components/wiki-facts';
import { WikiHeading } from 'app/(public)/(wiki)/components/wiki-heading';
import { WikiUnitLink } from 'app/(public)/(wiki)/components/wiki-unit-link';
import { wikiTribes } from 'app/(public)/(wiki)/utils/wiki-content';

type BuildingUnitListProps = {
  units: BuildingUnit[];
};

const BuildingUnitList = ({ units }: BuildingUnitListProps) => {
  const { t } = useTranslation('public');
  const { t: tAssets } = useTranslation();

  const tribes = wikiTribes.filter((tribe) =>
    units.some(({ unit }) => unit.tribe === tribe),
  );

  return (
    <WikiFacts>
      {tribes.map((tribe) => (
        <WikiFact
          key={tribe}
          label={tAssets(`TRIBES.${tribe.toUpperCase()}`)}
        >
          <ul className="flex flex-wrap gap-x-4 gap-y-1">
            {units
              .filter(({ unit }) => unit.tribe === tribe)
              .map(({ unit, level }) => (
                <li key={unit.id}>
                  <WikiUnitLink unitId={unit.id} />
                  {level !== null && (
                    <span className="text-sm text-muted-foreground">
                      {' '}
                      {t('level {{level}}', { level })}
                    </span>
                  )}
                </li>
              ))}
          </ul>
        </WikiFact>
      ))}
    </WikiFacts>
  );
};

type BuildingUnitsProps = {
  building: Building;
};

export const BuildingUnits = ({ building }: BuildingUnitsProps) => {
  const { t } = useTranslation('public');

  const trainedUnits = getTrainedUnits(building.id);
  const dependentUnits = getDependentUnits(building.id);

  return (
    <>
      {trainedUnits.length > 0 && (
        <>
          <WikiHeading>{t('Units trained here')}</WikiHeading>
          <BuildingUnitList units={trainedUnits} />
        </>
      )}
      {dependentUnits.length > 0 && (
        <>
          <WikiHeading>{t('Units that need this building')}</WikiHeading>
          <BuildingUnitList units={dependentUnits} />
        </>
      )}
    </>
  );
};
