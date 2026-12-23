import { useTranslation } from 'react-i18next';
import type { Unit } from '@pillage-first/types/models/unit';
import { formatNumber } from '@pillage-first/utils/format';
import { WikiHeading } from 'app/(public)/(wiki)/components/wiki-heading';
import { Icon } from 'app/components/icon';

type UnitAttributesProps = {
  unit: Unit;
};

export const UnitAttributes = ({ unit }: UnitAttributesProps) => {
  const { t } = useTranslation('public');

  const attributes = [
    { type: 'attack', label: t('Attack'), value: unit.attack },
    {
      type: 'infantryDefence',
      label: t('Defence against infantry'),
      value: unit.infantryDefence,
    },
    {
      type: 'cavalryDefence',
      label: t('Defence against cavalry'),
      value: unit.cavalryDefence,
    },
    {
      type: 'unitSpeed',
      label: t('Squares per hour'),
      value: unit.unitSpeed,
    },
    {
      type: 'unitCarryCapacity',
      label: t('Resources carried'),
      value: unit.unitCarryCapacity,
    },
    {
      type: 'unitWheatConsumption',
      label: t('Wheat eaten per hour'),
      value: unit.unitWheatConsumption,
    },
  ] as const;

  return (
    <>
      <WikiHeading>{t('Attributes')}</WikiHeading>
      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {attributes.map(({ type, label, value }) => (
          <div
            key={type}
            className="flex flex-col gap-1 rounded-md border border-border bg-card p-3"
          >
            <dt className="flex items-center gap-2 text-sm text-muted-foreground">
              <Icon
                aria-hidden="true"
                className="size-5 shrink-0"
                shouldShowTooltip={false}
                type={type}
              />
              {label}
            </dt>
            <dd className="text-xl font-medium">{formatNumber(value)}</dd>
          </div>
        ))}
      </dl>
    </>
  );
};
