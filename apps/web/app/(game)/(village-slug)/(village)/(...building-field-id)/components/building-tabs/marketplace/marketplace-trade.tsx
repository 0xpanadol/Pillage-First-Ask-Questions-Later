import { useTranslation } from 'react-i18next';
import { formatNumber } from '@pillage-first/utils/format';
import { Bookmark } from 'app/(game)/(village-slug)/(village)/(...building-field-id)/components/building-tabs/bookmark';
import {
  Section,
  SectionContent,
} from 'app/(game)/(village-slug)/components/building-layout';
import { useTabParam } from 'app/(game)/(village-slug)/hooks/routes/use-tab-param';
import { InformationPopover } from 'app/(game)/components/information-popover';
import { Text } from 'app/components/text';
import { Tab, TabList, TabPanel, Tabs } from 'app/components/ui/tabs';
import { NearbyTradeOffers } from './components/nearby-trade-offers';
import { VillageTradeOffers } from './components/village-trade-offers';
import { useMarketplaceMerchants } from './hooks/use-marketplace-merchants';

const tabs = ['buy', 'sell'];

export const MarketplaceTrade = () => {
  const { t } = useTranslation();
  const { tabIndex, navigateToTab } = useTabParam(tabs, 'trade-tab');
  const { availableMerchantAmount, marketplaceLevel } =
    useMarketplaceMerchants();

  return (
    <Section>
      <SectionContent>
        <Bookmark tab="trade" />
        <InformationPopover ariaLabel={t('Trade')}>
          <Text>
            {t(
              'Exchange resources you have plenty of for the ones you need. Accept offers of nearby players or post your own and wait for a buyer.',
            )}
          </Text>
        </InformationPopover>
        <Text as="h2">{t('Trade')}</Text>
        <Text className="font-medium">
          {t('Free merchants')}: {formatNumber(availableMerchantAmount)} /{' '}
          {formatNumber(marketplaceLevel)}
        </Text>
      </SectionContent>
      <Tabs
        value={tabs[tabIndex] ?? tabs[0]}
        onValueChange={navigateToTab}
      >
        <TabList>
          <Tab value="buy">{t('Buy')}</Tab>
          <Tab value="sell">{t('Sell')}</Tab>
        </TabList>
        <TabPanel value="buy">
          <NearbyTradeOffers />
        </TabPanel>
        <TabPanel value="sell">
          <VillageTradeOffers />
        </TabPanel>
      </Tabs>
    </Section>
  );
};
