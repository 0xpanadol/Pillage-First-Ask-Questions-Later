import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { items } from '@pillage-first/game-assets/items';
import type { HeroItem } from '@pillage-first/types/models/hero-item';
import { formatNumber } from '@pillage-first/utils/format';
import { WikiItemLabel } from 'app/(public)/(wiki)/components/wiki-item-label';
import { WikiSelect } from 'app/(public)/(wiki)/components/wiki-select';
import { WikiTable } from 'app/(public)/(wiki)/components/wiki-table';

type Rarity = Exclude<HeroItem['rarity'], 'epic'>;

// t('Common')
// t('Uncommon')
// t('Rare')
const rarityNames = new Map<Rarity, string>([
  ['common', 'Common'],
  ['uncommon', 'Uncommon'],
  ['rare', 'Rare'],
]);

type ItemsTableProps = {
  category: Exclude<HeroItem['category'], 'currency'>;
};

export const ItemsTable = ({ category }: ItemsTableProps) => {
  const { t } = useTranslation('public');
  const { t: tAssets } = useTranslation();
  const [rarity, setRarity] = useState<Rarity>('common');

  const itemsOfCategory = items.filter((item) => item.category === category);
  const hasMultipleRarities = itemsOfCategory.some(
    (item) => item.rarity !== 'common',
  );

  return (
    <>
      {hasMultipleRarities && (
        <WikiSelect
          label={t('Rarity')}
          value={rarity}
          options={[...rarityNames].map(([rarity, name]) => ({
            value: rarity,
            label: t(name),
          }))}
          onValueChange={setRarity}
        />
      )}
      <WikiTable
        caption={t('Items and their effects')}
        columns={[
          {
            id: 'item',
            header: t('Item'),
            renderCell: (item) => <WikiItemLabel item={item} />,
          },
          {
            id: 'effect',
            header: t('Effect'),
            renderCell: ({ name }) => tAssets(`ITEMS.${name}.DESCRIPTION`),
          },
          {
            id: 'price',
            header: t('Base price in silver'),
            renderCell: ({ basePrice }) =>
              basePrice === null ? '–' : formatNumber(basePrice),
          },
        ]}
        rows={itemsOfCategory.filter((item) => item.rarity === rarity)}
        getRowId={({ id }) => id}
      />
    </>
  );
};
