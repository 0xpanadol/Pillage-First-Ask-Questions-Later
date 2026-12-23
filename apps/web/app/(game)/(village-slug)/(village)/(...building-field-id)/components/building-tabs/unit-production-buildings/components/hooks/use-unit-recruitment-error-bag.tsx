import type { ReactNode } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import {
  getRequiredTrainingBuildingLevel,
  getUnitDefinition,
} from '@pillage-first/game-assets/utils/units';
import type { Building } from '@pillage-first/types/models/building';
import type { Unit } from '@pillage-first/types/models/unit';
import { useUnitResearch } from 'app/(game)/(village-slug)/(village)/(...building-field-id)/components/building-tabs/hooks/use-unit-research';
import { VillageBuildingLink } from 'app/(game)/(village-slug)/(village)/(...building-field-id)/components/village-building-link';
import { useCurrentVillage } from 'app/(game)/(village-slug)/hooks/current-village/use-current-village';

export const useUnitRecruitmentErrorBag = (
  unitId: Unit['id'],
  buildingId: Building['id'],
) => {
  const { t } = useTranslation();
  const { isUnitResearched } = useUnitResearch();
  const unit = getUnitDefinition(unitId);
  const { currentVillage } = useCurrentVillage();

  const errorBag: ReactNode[] = [];

  if (!isUnitResearched(unitId)) {
    errorBag.push(
      <Trans
        key="unit-research"
        i18nKey="You need to research {{unitName}} at the <academy/> before you can begin training."
        values={{ unitName: t(`UNITS.${unitId}.NAME`) }}
        components={{
          academy: (
            <VillageBuildingLink
              buildingId="ACADEMY"
              tab="unit-research"
            />
          ),
        }}
      />,
    );
  }

  const requiredBuildingLevel = getRequiredTrainingBuildingLevel(
    unit,
    buildingId,
  );
  const isBuildingLevelSufficient = currentVillage.buildingFields.some(
    (buildingField) => {
      return (
        buildingField.buildingId === buildingId &&
        buildingField.level >= requiredBuildingLevel
      );
    },
  );

  if (!isBuildingLevelSufficient) {
    errorBag.push(
      t(
        '{{unitName}} requires {{buildingName}} of level {{level}} or higher to train.',
        {
          unitName: t(`UNITS.${unitId}.NAME`),
          buildingName: t(`BUILDINGS.${buildingId}.NAME`),
          level: requiredBuildingLevel,
        },
      ),
    );
  }

  return {
    errorBag,
  };
};
