import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';
import type { VillageResourceDto } from '@pillage-first/types/dtos/village';
import { formatNumber } from '@pillage-first/utils/format';
import { ResourceHeaderCells } from 'app/(game)/(village-slug)/(villages)/components/resource-header-cells';
import { VillageLink } from 'app/(game)/(village-slug)/(villages)/components/village-link';
import { useVillagesOverview } from 'app/(game)/(village-slug)/(villages)/hooks/use-villages-overview';
import { getVillageResourceAt } from 'app/(game)/(village-slug)/(villages)/utils/village-resources';
import {
  OverflowContainer,
  Section,
  SectionContent,
} from 'app/(game)/(village-slug)/components/building-layout';
import { Countdown } from 'app/(game)/(village-slug)/components/countdown';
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

type StorageLevelProps = {
  villageResource: VillageResourceDto;
};

const StorageLevel = ({ villageResource }: StorageLevelProps) => {
  const { t } = useTranslation();
  const now = useCountdown();
  const { amount, percentage, isDepleting, isFull, isEmpty, limitAt } =
    getVillageResourceAt(villageResource, now);

  const { resource, capacity } = villageResource;
  const isCritical = isDepleting || isFull;

  return (
    <span className="relative flex min-w-11 flex-col gap-1 text-center leading-none tabular-nums">
      <span className="font-medium">{Math.floor(percentage)}%</span>
      <span
        role="progressbar"
        aria-label={t(`RESOURCES.${resource.toUpperCase()}`)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.floor(percentage)}
        aria-valuetext={`${formatNumber(amount)} / ${formatNumber(capacity)}`}
        className="flex box-content h-2 overflow-hidden rounded-xs border border-[#b8b2a9] bg-muted shadow-inner"
      >
        <span
          className={
            isCritical ? 'bg-resource-bar-red' : 'bg-resource-bar-green'
          }
          style={{ width: `${percentage}%` }}
        />
      </span>
      <span
        className={clsx(
          'text-2xs sm:text-xs sm:whitespace-nowrap',
          isCritical
            ? 'text-red-600 dark:text-red-400'
            : 'text-muted-foreground',
        )}
      >
        {isFull && t('Full')}
        {isEmpty && t('Empty')}
        {!isFull && !isEmpty && limitAt === null && '—'}
        {!isFull && !isEmpty && limitAt !== null && (
          <>
            <span className="sr-only">
              {isDepleting ? t('Empty in') : t('Full in')}{' '}
            </span>
            <Countdown endsAt={limitAt} />
          </>
        )}
      </span>
    </span>
  );
};

export const VillagesStorage = () => {
  const { t } = useTranslation();
  const { villages } = useVillagesOverview();

  return (
    <Section>
      <SectionContent>
        <Text as="h2">{t('Storage')}</Text>
        <Text className="text-sm text-muted-foreground">
          {t(
            'Time left until a storage is full, including resources on their way to the village. A red time counts down to an empty granary.',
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
                  {village.resources.map((villageResource) => (
                    <TableCell
                      key={villageResource.resource}
                      className="px-1 sm:px-2"
                    >
                      <StorageLevel villageResource={villageResource} />
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </OverflowContainer>
      </SectionContent>
    </Section>
  );
};
