import { useTranslation } from 'react-i18next';
import type { Unit } from '@pillage-first/types/models/unit';
import { WikiLink } from 'app/(public)/(wiki)/components/wiki-link';
import { Icon } from 'app/components/icon';
import { unitIdToUnitIconMapper } from 'app/components/icons/icons';
import { getWikiUnitPath } from 'app/utils/wiki';

type WikiUnitLinkProps = {
  unitId: Unit['id'];
};

export const WikiUnitLink = ({ unitId }: WikiUnitLinkProps) => {
  const { t } = useTranslation();

  return (
    <span className="inline-flex items-center gap-1 align-middle">
      <Icon
        aria-hidden="true"
        className="size-5 shrink-0"
        shouldShowTooltip={false}
        type={unitIdToUnitIconMapper(unitId)}
      />
      <WikiLink to={getWikiUnitPath(unitId)}>
        {t(`UNITS.${unitId}.NAME`)}
      </WikiLink>
    </span>
  );
};
