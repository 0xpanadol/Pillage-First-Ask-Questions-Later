import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';
import { formatNumber } from '@pillage-first/utils/format';
import { ResourceHeaderCells } from 'app/(game)/(village-slug)/(villages)/components/resource-header-cells';
import { VillageLink } from 'app/(game)/(village-slug)/(villages)/components/village-link';
import { useVillagesOverview } from 'app/(game)/(village-slug)/(villages)/hooks/use-villages-overview';
import {
  getVillageResourceAt,
  sumVillageResourcesAt,
} from 'app/(game)/(village-slug)/(villages)/utils/village-resources';
import {
  OverflowContainer,
  Section,
  SectionContent,
} from 'app/(game)/(village-slug)/components/building-layout';
import { useCountdown } from 'app/(game)/(village-slug)/hooks/use-countdown';
import { Text } from 'app/components/text';
import {
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableHeaderCell,
  TableRow,
} from 'app/components/ui/table';

type ResourceAmountProps = {
  amount: number;
  hourlyProduction: number;
  incomingAmount?: number;
  isFull?: boolean;
};

const ResourceAmount = ({
  amount,
  hourlyProduction,
  incomingAmount = 0,
  isFull = false,
}: ResourceAmountProps) => {
  const { t } = useTranslation();
  const formattedProduction = formatNumber(hourlyProduction);

  return (
    <span className="relative flex flex-col items-end leading-tight whitespace-nowrap tabular-nums">
      <span
        className={clsx(
          'font-medium',
          isFull && 'text-red-600 dark:text-red-400',
        )}
      >
        {formatNumber(amount)}
      </span>
      <span
        className={clsx(
          'text-xs',
          hourlyProduction < 0
            ? 'text-red-600 dark:text-red-400'
            : 'text-muted-foreground',
        )}
      >
        {t('{{amount}}/h', {
          amount:
            hourlyProduction > 0
              ? `+${formattedProduction}`
              : formattedProduction,
        })}
      </span>
      {incomingAmount > 0 && (
        <span className="text-xs text-green-700 dark:text-green-400">
          <span aria-hidden="true">↓ </span>
          <span className="sr-only">{t('Incoming')} </span>
          {formatNumber(incomingAmount)}
        </span>
      )}
    </span>
  );
};

export const VillagesResources = () => {
  const { t } = useTranslation();
  const { villages } = useVillagesOverview();
  const now = useCountdown();

  return (
    <Section>
      <SectionContent>
        <Text as="h2">{t('Resources')}</Text>
        <Text className="text-sm text-muted-foreground">
          {t(
            'Stored amount, hourly production and ↓ resources on their way to the village. Red amounts have reached the storage limit.',
          )}
        </Text>
        <OverflowContainer>
          <Table className="w-full! table-auto! text-sm">
            <TableHeader>
              <TableRow>
                <TableHeaderCell className="text-left!">
                  {t('Village')}
                </TableHeaderCell>
                <ResourceHeaderCells />
              </TableRow>
            </TableHeader>
            <TableBody>
              {villages.map((village) => (
                <TableRow key={village.id}>
                  <TableCell>
                    <VillageLink
                      village={village}
                      to="resources"
                    />
                  </TableCell>
                  {village.resources.map((villageResource) => {
                    const { amount, hourlyProduction, incomingAmount, isFull } =
                      getVillageResourceAt(villageResource, now);

                    return (
                      <TableCell
                        key={villageResource.resource}
                        className="px-1.5 align-top sm:px-2"
                      >
                        <ResourceAmount
                          amount={amount}
                          hourlyProduction={hourlyProduction}
                          incomingAmount={incomingAmount}
                          isFull={isFull}
                        />
                      </TableCell>
                    );
                  })}
                </TableRow>
              ))}
              {villages.length > 1 && (
                <TableRow className="bg-muted/50">
                  <TableCell className="text-left! font-medium">
                    {t('Total')}
                  </TableCell>
                  {sumVillageResourcesAt(villages, now).map(
                    ({ resource, amount, hourlyProduction }) => (
                      <TableCell
                        key={resource}
                        className="px-1.5 sm:px-2"
                      >
                        <ResourceAmount
                          amount={amount}
                          hourlyProduction={hourlyProduction}
                        />
                      </TableCell>
                    ),
                  )}
                </TableRow>
              )}
            </TableBody>
          </Table>
        </OverflowContainer>
      </SectionContent>
    </Section>
  );
};
