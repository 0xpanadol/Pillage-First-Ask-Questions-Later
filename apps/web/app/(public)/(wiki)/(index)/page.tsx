import { useTranslation } from 'react-i18next';
import { WikiPage } from 'app/(public)/(wiki)/components/wiki-page';
import { WikiTopicList } from 'app/(public)/(wiki)/components/wiki-topic-list';
import { Text } from 'app/components/text';

const WikiIndexPage = () => {
  const { t } = useTranslation('public');

  return (
    <WikiPage
      title={t('Wiki')}
      description="Everything there is to know about Pillage First!: resources, villages, buildings, troops, combat, heroes, factions and the world they share."
    >
      <Text>
        {t(
          'Everything there is to know about the game. New here? Topics are listed in the order in which they make the most sense, so start at the top and keep going for as long as you like. Looking for something specific? Use the search.',
        )}
      </Text>
      <WikiTopicList />
    </WikiPage>
  );
};

export default WikiIndexPage;
