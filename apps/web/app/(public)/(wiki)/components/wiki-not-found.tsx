import { useTranslation } from 'react-i18next';
import { WikiLink } from 'app/(public)/(wiki)/components/wiki-link';
import { WikiPage } from 'app/(public)/(wiki)/components/wiki-page';
import { Text } from 'app/components/text';

export const WikiNotFound = () => {
  const { t } = useTranslation('public');

  return (
    <WikiPage
      title={t('Page not found')}
      description="The requested page of the Pillage First! wiki could not be found."
      parents={[{ title: t('Wiki'), to: '/wiki' }]}
    >
      <Text>
        {t('There is nothing here.')}{' '}
        <WikiLink to="/wiki">{t('Browse all topics')}</WikiLink>
      </Text>
    </WikiPage>
  );
};
