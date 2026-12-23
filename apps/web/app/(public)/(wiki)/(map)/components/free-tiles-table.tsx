import { sum } from 'moderndash';
import { useTranslation } from 'react-i18next';
import {
  guaranteedCroppers,
  resourceFieldCompositionOdds,
} from '@pillage-first/game-assets/map';
import type { ResourceFieldComposition } from '@pillage-first/types/models/resource-field-composition';
import { formatPercentage } from '@pillage-first/utils/format';
import { parseResourcesFromRFC } from '@pillage-first/utils/map';
import { WikiIconLabel } from 'app/(public)/(wiki)/components/wiki-icon-label';
import {
  WikiTable,
  type WikiTableColumn,
} from 'app/(public)/(wiki)/components/wiki-table';

type Row = {
  resourceFieldComposition: ResourceFieldComposition;
  odds: number;
};

const rows: Row[] = resourceFieldCompositionOdds
  .map(([resourceFieldComposition, odds]) => ({
    resourceFieldComposition,
    odds,
  }))
  .toReversed();

const totalOdds = sum(rows.map(({ odds }) => odds));

const guaranteedAmounts = new Map(guaranteedCroppers);

const [woodColumn, ...resourceColumns] = (
  ['wood', 'clay', 'iron', 'wheat'] as const
).map(
  (resource, index): WikiTableColumn<Row> => ({
    id: resource,
    header: <WikiIconLabel type={resource} />,
    renderCell: ({ resourceFieldComposition }) =>
      parseResourcesFromRFC(resourceFieldComposition)[index],
  }),
);

export const FreeTilesTable = () => {
  const { t } = useTranslation('public');

  return (
    <WikiTable
      caption={t('Resource fields of free tiles')}
      columns={[
        woodColumn,
        ...resourceColumns,
        {
          id: 'share',
          header: t('Share of free tiles'),
          renderCell: ({ odds }) => formatPercentage(odds / totalOdds, false),
        },
        {
          id: 'guaranteed',
          header: t('Guaranteed next to three 50% wheat oases'),
          renderCell: ({ resourceFieldComposition }) =>
            guaranteedAmounts.get(resourceFieldComposition) ?? '–',
        },
      ]}
      rows={rows}
      getRowId={({ resourceFieldComposition }) => resourceFieldComposition}
    />
  );
};
