import { Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import type {
  Building,
  BuildingLevelBuildingRequirement,
} from '@pillage-first/types/models/building';
import { WikiBuildingLink } from 'app/(public)/(wiki)/components/wiki-building-link';

type BuildingRequirementListProps = {
  building: Building;
};

export const BuildingRequirementList = ({
  building,
}: BuildingRequirementListProps) => {
  const { t } = useTranslation('public');

  // Any building of a group is good enough.
  const requirementGroups = building.buildingRequirements.flatMap<{
    id: number;
    alternatives: BuildingLevelBuildingRequirement[];
  }>((requirement) => {
    if (requirement.type === 'or') {
      return { id: requirement.id, alternatives: requirement.requirements };
    }

    return requirement.type === 'building'
      ? { id: requirement.id, alternatives: [requirement] }
      : [];
  });

  if (requirementGroups.length === 0) {
    return t('None');
  }

  return (
    <ul className="flex flex-col gap-1">
      {requirementGroups.map(({ id, alternatives }) => (
        <li key={id}>
          {alternatives.map(({ buildingId, level }, index) => (
            <Fragment key={buildingId}>
              {index > 0 && ` ${t('or')} `}
              <WikiBuildingLink buildingId={buildingId} />{' '}
              {t('level {{level}}', { level })}
            </Fragment>
          ))}
        </li>
      ))}
    </ul>
  );
};
