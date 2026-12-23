import { useTranslation } from 'react-i18next';
import {
  type AdventureLoot,
  adventureLootTable,
  artifactAdventureLootTable,
  commonItemLootTable,
  consumableAdventureLootTable,
  currencyAdventureLootTable,
  rareItemLootTable,
  uncommonItemLootTable,
} from '@pillage-first/game-assets/loot-tables';
import { getItemDefinition } from '@pillage-first/game-assets/utils/items';
import type { LootTable } from '@pillage-first/utils/loot-table';
import { WikiItemLabel } from 'app/(public)/(wiki)/components/wiki-item-label';
import { WikiTable } from 'app/(public)/(wiki)/components/wiki-table';

// t('Consumables')
// t('Silver')
// t('Common equipment')
// t('Uncommon equipment')
// t('Rare equipment')
// t('Artifact')
const lootTableNames = new Map<LootTable<AdventureLoot>, string>([
  [consumableAdventureLootTable, 'Consumables'],
  [currencyAdventureLootTable, 'Silver'],
  [commonItemLootTable, 'Common equipment'],
  [uncommonItemLootTable, 'Uncommon equipment'],
  [rareItemLootTable, 'Rare equipment'],
  [artifactAdventureLootTable, 'Artifact'],
]);

// Only consumables and silver come in different amounts.
const lootTablesWithAmounts = new Set<LootTable<AdventureLoot>>([
  consumableAdventureLootTable,
  currencyAdventureLootTable,
]);

const adventureLoot = adventureLootTable.flatMap(({ percentage, table }) =>
  table ? { percentage, table } : [],
);

type LootTableEntriesProps = {
  table: LootTable<AdventureLoot>;
};

const LootTableEntries = ({ table }: LootTableEntriesProps) => {
  return (
    <ul className="flex flex-col gap-1 text-start">
      {table.map(({ percentage, result }) => {
        if (!result) {
          return null;
        }

        const { itemId, amount } = result;
        const range = typeof amount === 'number' ? [amount] : amount;

        return (
          <li key={`${itemId}-${range.join('-')}`}>
            {percentage}%: {range.join('–')} ×{' '}
            <WikiItemLabel item={getItemDefinition(itemId)} />
          </li>
        );
      })}
    </ul>
  );
};

export const AdventureLootTable = () => {
  const { t } = useTranslation('public');

  return (
    <WikiTable
      caption={t('What heroes find on adventures')}
      columns={[
        {
          id: 'loot',
          header: t('Loot'),
          renderCell: ({ table }) => t(lootTableNames.get(table)!),
        },
        {
          id: 'chance',
          header: t('Chance'),
          renderCell: ({ percentage }) => `${percentage}%`,
        },
        {
          id: 'details',
          header: t('Details'),
          renderCell: ({ table }) =>
            lootTablesWithAmounts.has(table) ? (
              <LootTableEntries table={table} />
            ) : (
              t('One at random')
            ),
        },
      ]}
      rows={adventureLoot}
      getRowId={({ table }) => lootTableNames.get(table)!}
    />
  );
};
