import { useTranslation } from 'react-i18next';
import { Icon } from 'app/components/icon';
import type { IconType } from 'app/components/icons/icons';

type WikiIconLabelProps = {
  type: IconType;
  unit?: string;
};

export const WikiIconLabel = ({ type, unit }: WikiIconLabelProps) => {
  const { t } = useTranslation();

  return (
    <span className="inline-flex items-center gap-1 align-middle">
      <Icon
        aria-hidden="true"
        className="size-5"
        type={type}
      />
      <span className="sr-only">{t(`ICONS.${type}`)}</span>
      {unit}
    </span>
  );
};
