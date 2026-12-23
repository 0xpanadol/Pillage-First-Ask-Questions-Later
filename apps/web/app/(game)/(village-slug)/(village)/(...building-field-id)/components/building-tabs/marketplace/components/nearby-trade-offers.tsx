import { use, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import {
  OverflowContainer,
  Section,
  SectionContent,
} from 'app/(game)/(village-slug)/components/building-layout';
import { Countdown } from 'app/(game)/(village-slug)/components/countdown';
import { usePagination } from 'app/(game)/(village-slug)/hooks/use-pagination';
import { CurrentVillageLiveResourcesSnapshotContext } from 'app/(game)/(village-slug)/providers/current-village-live-resources-context';
import { InformationPopover } from 'app/(game)/components/information-popover';
import { Text } from 'app/components/text';
import { Button } from 'app/components/ui/button';
import { Pagination } from 'app/components/ui/pagination';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from 'app/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableHeaderCell,
  TableRow,
} from 'app/components/ui/table';
import { formatTime } from 'app/utils/time';
import { useMarketplaceMerchants } from '../hooks/use-marketplace-merchants';
import { useNearbyTradeOffers } from '../hooks/use-nearby-trade-offers';
import {
  getDeliveryObstacle,
  getTradeRatio,
  selectTradeOffers,
  type TradeOfferFilters,
  type TradeOfferSort,
} from '../utils/trade-offers';
import { ResourceAmount } from './resource-amount';
import { ResourceFilterPopover } from './resource-filter-popover';
import { VillageLabel } from './village-label';

const OFFERS_PER_PAGE = 20;

export const NearbyTradeOffers = () => {
  const { t } = useTranslation();
  const availableResources = use(CurrentVillageLiveResourcesSnapshotContext);
  const { totalCapacity } = useMarketplaceMerchants();
  const { nearbyTradeOffers, acceptTradeOffer, isAcceptingTradeOffer } =
    useNearbyTradeOffers();

  const [filters, setFilters] = useState<TradeOfferFilters>({
    offeredResources: [],
    requestedResources: [],
  });
  const [sortBy, setSortBy] = useState<TradeOfferSort>('trade-ratio-ascending');

  const offers = useMemo(() => {
    return selectTradeOffers(nearbyTradeOffers, filters, sortBy);
  }, [nearbyTradeOffers, filters, sortBy]);

  const pagination = usePagination(offers, OFFERS_PER_PAGE);

  const updateFilters = (updatedFilters: Partial<TradeOfferFilters>) => {
    setFilters({ ...filters, ...updatedFilters });
    pagination.setPage(1);
  };

  return (
    <Section>
      <SectionContent>
        <InformationPopover ariaLabel={t('Offers of nearby players')}>
          <Text>
            {t(
              'Players with a Marketplace trade with you as long as they have nothing against you. The better your reputation, the better their prices. Once you accept an offer, merchants of both villages depart at the same time.',
            )}
          </Text>
          <Text>
            {t(
              'The trade ratio tells you how much you pay for every resource you receive. The lower it is, the better the deal.',
            )}
          </Text>
        </InformationPopover>
        <Text as="h3">{t('Offers of nearby players')}</Text>
      </SectionContent>
      <div className="flex flex-wrap gap-4">
        <div className="flex flex-col gap-2">
          <Text className="font-medium">{t('Search for')}</Text>
          <ResourceFilterPopover
            ariaLabel={t('Search resource filters')}
            filters={filters.offeredResources}
            onChange={(offeredResources) => updateFilters({ offeredResources })}
          />
        </div>
        <div className="flex flex-col gap-2">
          <Text className="font-medium">{t('Offer')}</Text>
          <ResourceFilterPopover
            ariaLabel={t('Offered resource filters')}
            filters={filters.requestedResources}
            onChange={(requestedResources) =>
              updateFilters({ requestedResources })
            }
          />
        </div>
        <div className="flex flex-1 flex-col gap-2 min-w-56">
          <Text className="font-medium">{t('Sort by')}</Text>
          <Select
            value={sortBy}
            onValueChange={setSortBy}
          >
            <SelectTrigger
              className="w-full"
              title={t('Sort trade offers')}
              aria-label={t('Sort trade offers')}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="trade-ratio-ascending">
                {t('Trade ratio - ascending')}
              </SelectItem>
              <SelectItem value="trade-ratio-descending">
                {t('Trade ratio - descending')}
              </SelectItem>
              <SelectItem value="offered-amount-ascending">
                {t('Offered amount - ascending')}
              </SelectItem>
              <SelectItem value="offered-amount-descending">
                {t('Offered amount - descending')}
              </SelectItem>
              <SelectItem value="requested-amount-ascending">
                {t('Requested amount - ascending')}
              </SelectItem>
              <SelectItem value="requested-amount-descending">
                {t('Requested amount - descending')}
              </SelectItem>
              <SelectItem value="travel-time-ascending">
                {t('Travel time - ascending')}
              </SelectItem>
              <SelectItem value="travel-time-descending">
                {t('Travel time - descending')}
              </SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      <OverflowContainer>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHeaderCell>{t('You receive')}</TableHeaderCell>
              <TableHeaderCell>{t('You pay')}</TableHeaderCell>
              <TableHeaderCell>{t('Action')}</TableHeaderCell>
              <TableHeaderCell>{t('Trade ratio')}</TableHeaderCell>
              <TableHeaderCell>{t('Travel time')}</TableHeaderCell>
              <TableHeaderCell>{t('Expires in')}</TableHeaderCell>
              <TableHeaderCell>{t('Village')}</TableHeaderCell>
            </TableRow>
          </TableHeader>
          <TableBody>
            {pagination.currentPageItems.length === 0 && (
              <TableRow>
                <TableCell
                  colSpan={7}
                  className="text-muted-foreground"
                >
                  {nearbyTradeOffers.length === 0
                    ? t('Nobody nearby has anything to offer')
                    : t('No trade offers match your filters')}
                </TableCell>
              </TableRow>
            )}
            {pagination.currentPageItems.map((offer) => {
              const { id, requestedResource, requestedAmount, coordinates } =
                offer;
              const obstacle = getDeliveryObstacle(
                requestedResource,
                requestedAmount,
                availableResources,
                totalCapacity,
              );

              return (
                <TableRow key={id}>
                  <TableCell>
                    <ResourceAmount
                      resource={offer.offeredResource}
                      amount={offer.offeredAmount}
                    />
                  </TableCell>
                  <TableCell>
                    <ResourceAmount
                      resource={requestedResource}
                      amount={requestedAmount}
                      className={
                        requestedAmount > availableResources[requestedResource]
                          ? 'text-destructive'
                          : undefined
                      }
                    />
                  </TableCell>
                  <TableCell>
                    {obstacle ? (
                      <span className="mx-auto block w-20 whitespace-normal text-sm text-muted-foreground">
                        {t(obstacle)}
                      </span>
                    ) : (
                      <Button
                        size="sm"
                        disabled={isAcceptingTradeOffer}
                        onClick={() => acceptTradeOffer(id)}
                      >
                        {t('Accept')}
                      </Button>
                    )}
                  </TableCell>
                  <TableCell>{getTradeRatio(offer).toFixed(2)}</TableCell>
                  <TableCell>{formatTime(offer.duration)}</TableCell>
                  <TableCell>
                    <Countdown endsAt={offer.expiresAt} />
                  </TableCell>
                  <TableCell>
                    <Text variant="link">
                      <Link to={`../map?x=${coordinates.x}&y=${coordinates.y}`}>
                        <VillageLabel
                          village={{ name: offer.villageName, coordinates }}
                        />
                      </Link>
                    </Text>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </OverflowContainer>
      <div className="flex w-full justify-end">
        <Pagination {...pagination} />
      </div>
    </Section>
  );
};
