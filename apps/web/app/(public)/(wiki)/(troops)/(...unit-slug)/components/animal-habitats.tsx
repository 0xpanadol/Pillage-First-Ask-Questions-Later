import { useTranslation } from 'react-i18next';
import { oasisTroopCombinations } from '@pillage-first/game-assets/oasis';
import { HUNTERS_LODGE_ANIMALS_BY_LEVEL } from '@pillage-first/game-assets/utils/hunters-lodge';
import type { NatureUnitId, Unit } from '@pillage-first/types/models/unit';
import { formatPercentage } from '@pillage-first/utils/format';
import { WikiBuildingLink } from 'app/(public)/(wiki)/components/wiki-building-link';
import { WikiFact, WikiFacts } from 'app/(public)/(wiki)/components/wiki-facts';
import { WikiHeading } from 'app/(public)/(wiki)/components/wiki-heading';
import { WikiIconLabel } from 'app/(public)/(wiki)/components/wiki-icon-label';
import { WikiLink } from 'app/(public)/(wiki)/components/wiki-link';
import { WikiTable } from 'app/(public)/(wiki)/components/wiki-table';

const getHabitats = (unitId: Unit['id']) => {
  return [...oasisTroopCombinations].flatMap(([resource, animals]) => {
    const animal = animals.find(([id]) => id === unitId);

    if (!animal) {
      return [];
    }

    const [, min, max, spawnChance] = animal;

    return { resource, min, max, spawnChance };
  });
};

const getRequiredHuntersLodgeLevel = (unitId: Unit['id']): number => {
  const [level] = [...HUNTERS_LODGE_ANIMALS_BY_LEVEL].find(([, animals]) =>
    animals.includes(unitId as NatureUnitId),
  )!;

  return level;
};

type AnimalHabitatsProps = {
  unitId: Unit['id'];
};

export const AnimalHabitats = ({ unitId }: AnimalHabitatsProps) => {
  const { t } = useTranslation('public');
  const { t: tAssets } = useTranslation();

  return (
    <>
      <WikiHeading>{t('Where to find it')}</WikiHeading>
      <WikiTable
        caption={t('Oases in which this animal lives')}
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
            id: 'amount',
            header: t('Amount at the start'),
            renderCell: ({ min, max }) => `${min}–${max}`,
          },
          {
            id: 'chance',
            header: t('Chance'),
            renderCell: ({ spawnChance }) =>
              formatPercentage(spawnChance, false),
          },
        ]}
        rows={getHabitats(unitId)}
        getRowId={({ resource }) => resource}
      />
      <WikiFacts>
        <WikiFact label={t('Caught by hunters from')}>
          <WikiBuildingLink buildingId="HUNTERS_LODGE" />{' '}
          {t('level {{level}}', {
            level: getRequiredHuntersLodgeLevel(unitId),
          })}
        </WikiFact>
        <WikiFact label={t('Read more')}>
          <WikiLink to="/wiki/map#animals">
            {t('Animals and how they multiply')}
          </WikiLink>
        </WikiFact>
      </WikiFacts>
    </>
  );
};
