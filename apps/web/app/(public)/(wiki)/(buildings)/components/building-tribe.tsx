import { useTranslation } from 'react-i18next';
import type { Building } from '@pillage-first/types/models/building';
import {
  getBuildingTribe,
  getExcludedBuildingTribe,
} from '@pillage-first/utils/game/building-requirements';

type BuildingTribeProps = {
  building: Building;
};

export const BuildingTribe = ({ building }: BuildingTribeProps) => {
  const { t } = useTranslation('public');
  const { t: tAssets } = useTranslation();
  const tribe = getBuildingTribe(building);
  const excludedTribe = getExcludedBuildingTribe(building);

  if (tribe) {
    return tAssets(`TRIBES.${tribe.toUpperCase()}`);
  }

  if (excludedTribe) {
    return t('All except {{tribeName}}', {
      tribeName: tAssets(`TRIBES.${excludedTribe.toUpperCase()}`),
    });
  }

  return t('All');
};
