import { useTranslation } from 'react-i18next';
import type { Building } from '@pillage-first/types/models/building';
import { WikiLink } from 'app/(public)/(wiki)/components/wiki-link';
import { getWikiBuildingPath } from 'app/utils/wiki';

type WikiBuildingLinkProps = {
  buildingId: Building['id'];
};

export const WikiBuildingLink = ({ buildingId }: WikiBuildingLinkProps) => {
  const { t } = useTranslation();

  return (
    <WikiLink to={getWikiBuildingPath(buildingId)}>
      {t(`BUILDINGS.${buildingId}.NAME`)}
    </WikiLink>
  );
};
