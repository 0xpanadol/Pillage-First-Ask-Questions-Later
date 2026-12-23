import { useTranslation } from 'react-i18next';
import type { PlayableTribe } from '@pillage-first/types/models/tribe';
import { SectionContent } from 'app/(game)/(village-slug)/components/building-layout';
import { useTribe } from 'app/(game)/(village-slug)/hooks/use-tribe';
import { InformationPopover } from 'app/(game)/components/information-popover';
import { WikiArticleLink } from 'app/(game)/components/wiki-article-link';
import { Text } from 'app/components/text';

// t('On a horse, your hero is 5 fields per hour faster.')
// t('Every point of strength gives your hero 100 more attack and defence instead of 80.')
// t('Crannies only protect 80% of their capacity from armies your hero is a part of.')
// t('Your hero produces a third more resources.')
// t('On a horse, your hero makes the whole army 3 fields per hour faster. Everyone in it needs to be cavalry.')
// t('Weapons give your hero 50% more strength.')
const abilitiesByTribe: Record<PlayableTribe, string> = {
  gauls: 'On a horse, your hero is 5 fields per hour faster.',
  romans:
    'Every point of strength gives your hero 100 more attack and defence instead of 80.',
  teutons:
    'Crannies only protect 80% of their capacity from armies your hero is a part of.',
  egyptians: 'Your hero produces a third more resources.',
  huns: 'On a horse, your hero makes the whole army 3 fields per hour faster. Everyone in it needs to be cavalry.',
  spartans: 'Weapons give your hero 50% more strength.',
};

export const HeroSpecialAbility = () => {
  const { t } = useTranslation();
  const tribe = useTribe();

  return (
    <SectionContent>
      <InformationPopover ariaLabel={t('Special ability')}>
        <Text>
          {t(
            'Heroes of every tribe have an ability of their own. It works from the very first day and costs no ability points.',
          )}
        </Text>
        <WikiArticleLink to="/wiki/tribes" />
      </InformationPopover>
      <Text as="h2">{t('Special ability')}</Text>
      <Text>{t(abilitiesByTribe[tribe])}</Text>
    </SectionContent>
  );
};
