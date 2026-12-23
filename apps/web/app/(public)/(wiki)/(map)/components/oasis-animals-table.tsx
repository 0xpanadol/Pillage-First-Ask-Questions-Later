import { useTranslation } from 'react-i18next';
import { oasisTroopCombinations } from '@pillage-first/game-assets/oasis';
import { formatPercentage } from '@pillage-first/utils/format';
import { WikiIconLabel } from 'app/(public)/(wiki)/components/wiki-icon-label';
import { WikiTable } from 'app/(public)/(wiki)/components/wiki-table';
import { WikiUnitLink } from 'app/(public)/(wiki)/components/wiki-unit-link';

const oases = [...oasisTroopCombinations].map(([resource, animals]) => ({
  resource,
  animals,
}));

export const OasisAnimalsTable = () => {
  const { t } = useTranslation('public');
  const { t: tAssets } = useTranslation();

  return (
    <WikiTable
      caption={t('Animals of oases')}
      columns={[
        {
          id: 'oasis',
          header: t('Oasis'),
          renderCell: ({ resource }) => (
            <WikiIconLabel
              type={resource}
              unit={tAssets(`RESOURCES.${resource.toUpperCase()}`)}
            />
          ),
        },
        {
          id: 'animals',
          header: t('Animals at the start'),
          renderCell: ({ animals }) => (
            <ul className="flex flex-col gap-1 text-start">
              {animals.map(([unitId, min, max, spawnChance]) => (
                <li key={unitId}>
                  <WikiUnitLink unitId={unitId} /> {min}–{max}
                  {spawnChance < 1 &&
                    ` (${t('{{chance}} chance', {
                      chance: formatPercentage(spawnChance, false),
                    })})`}
                </li>
              ))}
            </ul>
          ),
        },
      ]}
      rows={oases}
      getRowId={({ resource }) => resource}
    />
  );
};
