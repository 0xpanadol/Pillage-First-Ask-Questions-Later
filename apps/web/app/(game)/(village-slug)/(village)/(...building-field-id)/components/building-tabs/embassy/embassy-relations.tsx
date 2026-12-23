import { useTranslation } from 'react-i18next';
import { Bookmark } from 'app/(game)/(village-slug)/(village)/(...building-field-id)/components/building-tabs/bookmark';
import {
  Section,
  SectionContent,
} from 'app/(game)/(village-slug)/components/building-layout';
import { InformationPopover } from 'app/(game)/components/information-popover';
import { Text } from 'app/components/text';
import { AttackImmunityAlert } from './components/attack-immunity-alert';
import { FactionList } from './components/faction-list';
import { ReputationChangesTable } from './components/reputation-changes-table';
import { ReputationLevelsTable } from './components/reputation-levels-table';

export const EmbassyRelations = () => {
  const { t } = useTranslation();

  return (
    <Section>
      <SectionContent>
        <Bookmark tab="relations" />
        <InformationPopover ariaLabel={t('Relations')}>
          <Text>
            {t(
              'Every other player belongs to a faction, and each faction has its own opinion of you. It decides whether they help you, trade with you or attack you.',
            )}
          </Text>
          <Text>
            {t(
              'Whatever you do to a village changes the opinion of its whole faction. A gift counts the same no matter which of their villages receives it, so the closest one is the quickest to reach.',
            )}
          </Text>
        </InformationPopover>
        <Text as="h2">{t('Relations')}</Text>
      </SectionContent>
      <SectionContent>
        <AttackImmunityAlert />
        <FactionList />
      </SectionContent>
      <SectionContent>
        <InformationPopover ariaLabel={t('Reputation levels')}>
          <Text>
            {t(
              'The trade ratio is how many resources they want to receive for each one they give you.',
            )}
          </Text>
          <Text>
            {t(
              'The chance of a gift is rolled once every few hours. The chance of reinforcements is rolled for up to 3 friendly villages nearby as soon as somebody is on the way to attack you.',
            )}
          </Text>
        </InformationPopover>
        <Text as="h2">{t('Reputation levels')}</Text>
      </SectionContent>
      <SectionContent>
        <ReputationLevelsTable />
      </SectionContent>
      <SectionContent>
        <Text as="h2">{t('What changes your reputation')}</Text>
        <ReputationChangesTable />
      </SectionContent>
    </Section>
  );
};
