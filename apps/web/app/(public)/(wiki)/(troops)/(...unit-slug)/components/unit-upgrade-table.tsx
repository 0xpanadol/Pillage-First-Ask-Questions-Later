import { useTranslation } from 'react-i18next';
import {
  calculateSmithyImprovedUnitValue,
  calculateUnitUpgradeCostForLevel,
  calculateUnitUpgradeDurationForLevel,
} from '@pillage-first/game-assets/utils/units';
import type { Server } from '@pillage-first/types/models/server';
import type { Unit } from '@pillage-first/types/models/unit';
import { formatNumber } from '@pillage-first/utils/format';
import { WikiHeading } from 'app/(public)/(wiki)/components/wiki-heading';
import { WikiIconLabel } from 'app/(public)/(wiki)/components/wiki-icon-label';
import { WikiLink } from 'app/(public)/(wiki)/components/wiki-link';
import {
  WikiTable,
  type WikiTableColumn,
} from 'app/(public)/(wiki)/components/wiki-table';
import { Text } from 'app/components/text';
import { formatTime } from 'app/utils/time';
import { getWikiBuildingPath } from 'app/utils/wiki';

const levels = Array.from({ length: 20 }, (_, index) => index + 1);

const resourceTypes = ['wood', 'clay', 'iron', 'wheat'] as const;

const improvedAttributes = [
  'attack',
  'infantryDefence',
  'cavalryDefence',
] as const satisfies (keyof Unit)[];

type UnitUpgradeTableProps = {
  unit: Unit;
  serverSpeed: Server['configuration']['speed'];
};

export const UnitUpgradeTable = ({
  unit,
  serverSpeed,
}: UnitUpgradeTableProps) => {
  const { t } = useTranslation('public');
  const { id: unitId, unitWheatConsumption } = unit;

  const resourceColumns = resourceTypes.map(
    (type, index): WikiTableColumn<number> => ({
      id: type,
      header: <WikiIconLabel type={type} />,
      renderCell: (level) =>
        formatNumber(calculateUnitUpgradeCostForLevel(unitId, level)[index]),
    }),
  );

  const attributeColumns = improvedAttributes.map(
    (attribute): WikiTableColumn<number> => ({
      id: attribute,
      header: <WikiIconLabel type={attribute} />,
      renderCell: (level) =>
        calculateSmithyImprovedUnitValue({
          baseValue: unit[attribute],
          level,
          upkeep: unitWheatConsumption,
        }).toFixed(1),
    }),
  );

  return (
    <>
      <WikiHeading>{t('Upgrades')}</WikiHeading>
      <Text>
        {t('Units are improved for all your villages at once.')}{' '}
        <WikiLink to={getWikiBuildingPath('SMITHY')}>
          {t('Read more about the Smithy')}
        </WikiLink>
      </Text>
      <WikiTable
        caption={t('Costs and attributes of every upgrade')}
        columns={[
          { id: 'level', header: t('Level'), renderCell: (level) => level },
          ...resourceColumns,
          {
            id: 'duration',
            header: <WikiIconLabel type="unitImprovementDuration" />,
            renderCell: (level) =>
              formatTime(
                calculateUnitUpgradeDurationForLevel(unitId, level) /
                  serverSpeed,
              ),
          },
          ...attributeColumns,
        ]}
        rows={levels}
        getRowId={(level) => level}
      />
    </>
  );
};
