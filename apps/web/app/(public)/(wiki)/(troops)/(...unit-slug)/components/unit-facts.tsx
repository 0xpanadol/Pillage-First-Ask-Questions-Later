import { Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import { HORSE_DRINKING_TROUGH_BENEFICIARIES } from '@pillage-first/game-assets/utils/horse-drinking-trough';
import {
  calculateUnitResearchCost,
  calculateUnitResearchDuration,
  calculateUnitTrainingCost,
  getTrainingBuildingIds,
} from '@pillage-first/game-assets/utils/units';
import type { Server } from '@pillage-first/types/models/server';
import type { Unit } from '@pillage-first/types/models/unit';
import { isAdministrator } from '@pillage-first/utils/game/conquest';
import { WikiBuildingLink } from 'app/(public)/(wiki)/components/wiki-building-link';
import { WikiFact, WikiFacts } from 'app/(public)/(wiki)/components/wiki-facts';
import { WikiIconLabel } from 'app/(public)/(wiki)/components/wiki-icon-label';
import { WikiLink } from 'app/(public)/(wiki)/components/wiki-link';
import { WikiResources } from 'app/(public)/(wiki)/components/wiki-resources';
import { isTrainableUnit } from 'app/(public)/(wiki)/utils/unit-training';
import { formatTime } from 'app/utils/time';

type ResearchRequirementListProps = {
  requirements: Unit['researchRequirements'];
};

const ResearchRequirementList = ({
  requirements,
}: ResearchRequirementListProps) => {
  const { t } = useTranslation('public');

  return (
    <ul className="flex flex-col gap-1">
      {requirements.map(({ buildingId, level }) => (
        <li key={buildingId}>
          <WikiBuildingLink buildingId={buildingId} />{' '}
          {t('level {{level}}', { level })}
        </li>
      ))}
    </ul>
  );
};

type UnitFactsProps = {
  unit: Unit;
  serverSpeed: Server['configuration']['speed'];
};

export const UnitFacts = ({ unit, serverSpeed }: UnitFactsProps) => {
  const { t } = useTranslation('public');
  const { t: tAssets } = useTranslation();
  const {
    id: unitId,
    tribe,
    recruitmentRequirements,
    researchRequirements,
  } = unit;

  const troughBenefit = HORSE_DRINKING_TROUGH_BENEFICIARIES.find(
    (beneficiary) => beneficiary.unitId === unitId,
  );

  return (
    <WikiFacts>
      <WikiFact label={t('Tribe')}>
        <WikiLink to="/wiki/tribes">
          {tAssets(`TRIBES.${tribe.toUpperCase()}`)}
        </WikiLink>
      </WikiFact>
      {isAdministrator(unit) && (
        <WikiFact label={t('Loyalty reduction')}>
          {unit.loyaltyReduction.join('–')}% (
          <WikiLink to="/wiki/conquest">{t('see conquest')}</WikiLink>)
        </WikiFact>
      )}
      {troughBenefit && (
        <WikiFact label={t('Eats one wheat less with')}>
          <WikiBuildingLink buildingId="HORSE_DRINKING_TROUGH" />{' '}
          {t('level {{level}}', { level: troughBenefit.requiredLevel })}
        </WikiFact>
      )}
      {isTrainableUnit(unit) && (
        <>
          <WikiFact label={t('Trained in')}>
            <ul className="flex flex-col gap-1">
              {getTrainingBuildingIds(unit).map((buildingId) => (
                <li
                  key={buildingId}
                  className="flex flex-wrap items-center gap-x-3 gap-y-1"
                >
                  <WikiBuildingLink buildingId={buildingId} />
                  <WikiResources
                    resources={calculateUnitTrainingCost(unit, buildingId)}
                  />
                </li>
              ))}
            </ul>
          </WikiFact>
          {recruitmentRequirements.length > 0 && (
            <WikiFact label={t('Training requirements')}>
              {recruitmentRequirements.map(({ buildingId, level }, index) => (
                <Fragment key={buildingId}>
                  {index > 0 && ` ${t('or')} `}
                  <WikiBuildingLink buildingId={buildingId} />{' '}
                  {t('level {{level}}', { level })}
                </Fragment>
              ))}
            </WikiFact>
          )}
          {researchRequirements.length > 0 && (
            <>
              <WikiFact label={t('Research requirements')}>
                <ResearchRequirementList requirements={researchRequirements} />
              </WikiFact>
              <WikiFact label={t('Research cost and duration')}>
                <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1">
                  <WikiResources
                    resources={calculateUnitResearchCost(unitId)}
                  />
                  <WikiIconLabel
                    type="unitResearchDuration"
                    unit={formatTime(
                      calculateUnitResearchDuration(unitId) / serverSpeed,
                    )}
                  />
                </span>
              </WikiFact>
            </>
          )}
        </>
      )}
    </WikiFacts>
  );
};
