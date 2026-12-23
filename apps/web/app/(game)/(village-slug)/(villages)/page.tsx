import { useTranslation } from 'react-i18next';
import type { Route } from '@react-router/types/app/(game)/(village-slug)/(villages)/+types/page';
import { VillagesActivity } from 'app/(game)/(village-slug)/(villages)/components/villages-activity';
import { VillagesCulturePoints } from 'app/(game)/(village-slug)/(villages)/components/villages-culture-points';
import { VillagesResources } from 'app/(game)/(village-slug)/(villages)/components/villages-resources';
import { VillagesStorage } from 'app/(game)/(village-slug)/(villages)/components/villages-storage';
import { VillagesTroops } from 'app/(game)/(village-slug)/(villages)/components/villages-troops';
import { useTabParam } from 'app/(game)/(village-slug)/hooks/routes/use-tab-param';
import { InformationPopover } from 'app/(game)/components/information-popover';
import { PageContents } from 'app/components/page-contents';
import { Text } from 'app/components/text';
import { Tab, TabList, TabPanel, Tabs } from 'app/components/ui/tabs';

const tabs = ['overview', 'resources', 'storage', 'culture-points', 'troops'];

const VillagesPage = ({ params }: Route.ComponentProps) => {
  const { serverSlug, villageSlug } = params;

  const { t } = useTranslation();
  const { tabIndex, navigateToTab } = useTabParam(tabs);

  const title = `${t('Villages')} | Pillage First! - ${serverSlug} - ${villageSlug}`;

  return (
    <PageContents>
      <title>{title}</title>
      <InformationPopover
        ariaLabel={t('Villages')}
        className="top-2 right-2"
      >
        <Text>
          {t(
            'Compare all of your villages at a glance: what they are working on, their resources, storage, culture points and troops.',
          )}
        </Text>
      </InformationPopover>
      <Text as="h1">{t('Villages')}</Text>
      <Tabs
        value={tabs[tabIndex] ?? 'overview'}
        onValueChange={(value) => {
          navigateToTab(value);
        }}
      >
        <TabList>
          <Tab value="overview">{t('Overview')}</Tab>
          <Tab value="resources">{t('Resources')}</Tab>
          <Tab value="storage">{t('Storage')}</Tab>
          <Tab value="culture-points">{t('Culture points')}</Tab>
          <Tab value="troops">{t('Troops')}</Tab>
        </TabList>
        <TabPanel value="overview">
          <VillagesActivity />
        </TabPanel>
        <TabPanel value="resources">
          <VillagesResources />
        </TabPanel>
        <TabPanel value="storage">
          <VillagesStorage />
        </TabPanel>
        <TabPanel value="culture-points">
          <VillagesCulturePoints />
        </TabPanel>
        <TabPanel value="troops">
          <VillagesTroops />
        </TabPanel>
      </Tabs>
    </PageContents>
  );
};

export default VillagesPage;
