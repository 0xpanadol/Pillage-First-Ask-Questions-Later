import { useTranslation } from 'react-i18next';
import { getUnitsByTribe } from '@pillage-first/game-assets/utils/units';
import type { Tribe } from '@pillage-first/types/models/tribe';
import type { Unit } from '@pillage-first/types/models/unit';
import { formatNumber } from '@pillage-first/utils/format';
import { WikiIconLabel } from 'app/(public)/(wiki)/components/wiki-icon-label';
import {
  WikiTable,
  type WikiTableColumn,
} from 'app/(public)/(wiki)/components/wiki-table';
import { WikiUnitLink } from 'app/(public)/(wiki)/components/wiki-unit-link';

const attributes = [
  'attack',
  'infantryDefence',
  'cavalryDefence',
  'unitSpeed',
  'unitCarryCapacity',
  'unitWheatConsumption',
] as const satisfies (keyof Unit)[];

const attributeColumns = attributes.map(
  (attribute): WikiTableColumn<Unit> => ({
    id: attribute,
    header: <WikiIconLabel type={attribute} />,
    renderCell: (unit) => formatNumber(unit[attribute]),
  }),
);

type UnitsTableProps = {
  tribe: Tribe;
};

export const UnitsTable = ({ tribe }: UnitsTableProps) => {
  const { t } = useTranslation('public');

  return (
    <WikiTable
      caption={t('Attributes of units')}
      columns={[
        {
          id: 'unit',
          header: t('Unit'),
          renderCell: ({ id }) => <WikiUnitLink unitId={id} />,
        },
        ...attributeColumns,
      ]}
      rows={getUnitsByTribe(tribe)}
      getRowId={({ id }) => id}
    />
  );
};
