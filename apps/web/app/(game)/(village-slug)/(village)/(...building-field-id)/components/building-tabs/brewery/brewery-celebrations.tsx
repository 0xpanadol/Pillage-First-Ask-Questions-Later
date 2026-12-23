import { useTranslation } from 'react-i18next';
import { brewSchema } from '@pillage-first/types/models/celebration';
import { Bookmark } from 'app/(game)/(village-slug)/(village)/(...building-field-id)/components/building-tabs/bookmark';
import { BrewCard } from 'app/(game)/(village-slug)/(village)/(...building-field-id)/components/building-tabs/brewery/components/brew-card';
import { BreweryCelebrationTable } from 'app/(game)/(village-slug)/components/brewery-celebration-table';
import {
  Section,
  SectionContent,
} from 'app/(game)/(village-slug)/components/building-layout';
import { useTabParam } from 'app/(game)/(village-slug)/hooks/routes/use-tab-param';
import { InformationPopover } from 'app/(game)/components/information-popover';
import { Text } from 'app/components/text';
import { Tab, TabList, TabPanel, Tabs } from 'app/components/ui/tabs';

const brews = brewSchema.options;
const tabs = brews.map((brew) => `brew-of-${brew}`);

export const BreweryCelebration = () => {
  const { t } = useTranslation();
  const { tabIndex, navigateToTab } = useTabParam(
    tabs,
    'brewery-celebration-tab',
  );

  return (
    <Section>
      <SectionContent>
        <Bookmark tab="celebration" />
        <InformationPopover ariaLabel={t('Celebration')}>
          <Text>
            {t(
              'Tasty mead is brewed in the Brewery and later quaffed by the soldiers during their celebrations. These drinks make your soldiers braver and stronger when attacking others, but every brew has its own side effects.',
            )}
          </Text>
          <Text>
            {t(
              'A celebration affects the troops of all your villages. Only one can be held at a time, and it gets its strength from your highest Brewery.',
            )}
          </Text>
          <Text>
            {t(
              'What matters is whether the celebration is still going on when your troops arrive, not when they were sent. If you lose your Brewery, you also lose the attack bonus.',
            )}
          </Text>
        </InformationPopover>
        <Text as="h2">{t('Celebration')}</Text>
      </SectionContent>
      <SectionContent>
        <BreweryCelebrationTable />
        <Tabs
          value={tabs[tabIndex] ?? tabs[0]}
          onValueChange={(value) => {
            navigateToTab(value);
          }}
        >
          <TabList>
            {brews.map((brew, index) => (
              <Tab
                key={brew}
                value={tabs[index]}
              >
                {t(`BREWS.${brew}.NAME`)}
              </Tab>
            ))}
          </TabList>
          {brews.map((brew, index) => (
            <TabPanel
              key={brew}
              value={tabs[index]}
            >
              <BrewCard brew={brew} />
            </TabPanel>
          ))}
        </Tabs>
      </SectionContent>
    </Section>
  );
};
