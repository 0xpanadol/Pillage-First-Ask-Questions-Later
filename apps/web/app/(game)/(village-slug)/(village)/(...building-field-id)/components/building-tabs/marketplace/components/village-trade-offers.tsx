import { use } from 'react';
import { useTranslation } from 'react-i18next';
import { formatNumber } from '@pillage-first/utils/format';
import {
  OverflowContainer,
  Section,
  SectionContent,
} from 'app/(game)/(village-slug)/components/building-layout';
import { CurrentVillageLiveResourcesSnapshotContext } from 'app/(game)/(village-slug)/providers/current-village-live-resources-context';
import { InformationPopover } from 'app/(game)/components/information-popover';
import { Text } from 'app/components/text';
import { Button } from 'app/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableHeaderCell,
  TableRow,
} from 'app/components/ui/table';
import { useMarketplaceMerchants } from '../hooks/use-marketplace-merchants';
import { useTradeOffers } from '../hooks/use-trade-offers';
import { getDeliveryObstacle, getTradeRatio } from '../utils/trade-offers';
import { ResourceAmount } from './resource-amount';
import { TradeOfferForm } from './trade-offer-form';

export const VillageTradeOffers = () => {
  const { t } = useTranslation();
  const availableResources = use(CurrentVillageLiveResourcesSnapshotContext);
  const { marketplaceLevel, merchant, totalCapacity } =
    useMarketplaceMerchants();
  const {
    tradeOffers,
    postTradeOffer,
    isPostingTradeOffer,
    withdrawTradeOffer,
    isWithdrawingTradeOffer,
  } = useTradeOffers();

  const hasRoomForOffer = tradeOffers.length < marketplaceLevel;

  return (
    <Section>
      <SectionContent>
        <InformationPopover ariaLabel={t('Offers of this village')}>
          <Text>
            {t(
              "Let other players come to you. Every few hours, nearby players with a Marketplace look through your offers and accept one if they think it's worth it. Players who like you settle for less.",
            )}
          </Text>
          <Text>
            {t(
              'Nothing is set aside for your offers. Until resources and free merchants are available, nobody can accept them. Every level of the Marketplace makes room for another offer.',
            )}
          </Text>
        </InformationPopover>
        <Text as="h3">{t('Offers of this village')}</Text>
        <Text className="font-medium">
          {t('Posted offers')}: {formatNumber(tradeOffers.length)} /{' '}
          {formatNumber(marketplaceLevel)}
        </Text>
      </SectionContent>
      <OverflowContainer>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHeaderCell>{t('You offer')}</TableHeaderCell>
              <TableHeaderCell>{t('You want')}</TableHeaderCell>
              <TableHeaderCell>{t('Action')}</TableHeaderCell>
              <TableHeaderCell>{t('Status')}</TableHeaderCell>
              <TableHeaderCell>{t('Trade ratio')}</TableHeaderCell>
            </TableRow>
          </TableHeader>
          <TableBody>
            {tradeOffers.length === 0 && (
              <TableRow>
                <TableCell
                  colSpan={5}
                  className="text-muted-foreground"
                >
                  {t("This village doesn't offer anything yet")}
                </TableCell>
              </TableRow>
            )}
            {tradeOffers.map((offer) => {
              const obstacle = getDeliveryObstacle(
                offer.offeredResource,
                offer.offeredAmount,
                availableResources,
                totalCapacity,
              );

              return (
                <TableRow key={offer.id}>
                  <TableCell>
                    <ResourceAmount
                      resource={offer.offeredResource}
                      amount={offer.offeredAmount}
                    />
                  </TableCell>
                  <TableCell>
                    <ResourceAmount
                      resource={offer.requestedResource}
                      amount={offer.requestedAmount}
                    />
                  </TableCell>
                  <TableCell>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={isWithdrawingTradeOffer}
                      onClick={() => withdrawTradeOffer(offer.id)}
                    >
                      {t('Withdraw')}
                    </Button>
                  </TableCell>
                  <TableCell
                    className={obstacle ? 'text-destructive' : undefined}
                  >
                    {obstacle ? t(obstacle) : t('Waiting for a buyer')}
                  </TableCell>
                  <TableCell>{getTradeRatio(offer).toFixed(2)}</TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </OverflowContainer>
      <SectionContent>
        <Text as="h3">{t('Post a new offer')}</Text>
        {!hasRoomForOffer && (
          <Text variant="orange">
            {t(
              'Withdraw an offer or upgrade the Marketplace to make room for another one.',
            )}
          </Text>
        )}
        <TradeOfferForm
          totalCapacity={marketplaceLevel * merchant.merchantCapacity}
          isDisabled={!hasRoomForOffer || isPostingTradeOffer}
          onSubmit={postTradeOffer}
        />
      </SectionContent>
    </Section>
  );
};
