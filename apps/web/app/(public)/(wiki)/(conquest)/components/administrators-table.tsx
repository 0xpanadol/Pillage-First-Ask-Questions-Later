import { useTranslation } from 'react-i18next';
import { isAdministrator } from '@pillage-first/utils/game/conquest';
import { WikiTable } from 'app/(public)/(wiki)/components/wiki-table';
import { WikiUnitLink } from 'app/(public)/(wiki)/components/wiki-unit-link';
import { wikiUnits } from 'app/(public)/(wiki)/utils/wiki-content';

const administrators = wikiUnits.filter(isAdministrator);

export const AdministratorsTable = () => {
  const { t } = useTranslation('public');
  const { t: tAssets } = useTranslation();

  return (
    <WikiTable
      caption={t('Administrators of all tribes')}
      columns={[
        {
          id: 'administrator',
          header: t('Administrator'),
          renderCell: ({ id }) => <WikiUnitLink unitId={id} />,
        },
        {
          id: 'tribe',
          header: t('Tribe'),
          renderCell: ({ tribe }) => tAssets(`TRIBES.${tribe.toUpperCase()}`),
        },
        {
          id: 'loyalty',
          header: t('Loyalty reduction'),
          renderCell: ({ loyaltyReduction }) =>
            `${loyaltyReduction.join('–')}%`,
        },
      ]}
      rows={administrators}
      getRowId={({ id }) => id}
    />
  );
};
