import { useTranslation } from 'react-i18next';
import type { VillageOverviewDto } from '@pillage-first/types/dtos/village';
import { formatNumber } from '@pillage-first/utils/format';
import { VillageLink } from 'app/(game)/(village-slug)/(villages)/components/village-link';
import { useVillagesOverview } from 'app/(game)/(village-slug)/(villages)/hooks/use-villages-overview';
import {
  OverflowContainer,
  Section,
} from 'app/(game)/(village-slug)/components/building-layout';
import { Countdown } from 'app/(game)/(village-slug)/components/countdown';
import { CulturePoints } from 'app/(game)/(village-slug)/components/culture-points';
import { useOngoing } from 'app/(game)/(village-slug)/hooks/use-ongoing';
import {
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableHeaderCell,
  TableRow,
} from 'app/components/ui/table';

type VillageCelebrationProps = {
  celebration: VillageOverviewDto['celebration'];
};

const VillageCelebration = ({ celebration }: VillageCelebrationProps) => {
  const { t } = useTranslation();
  const activeCelebration = useOngoing(celebration);

  if (activeCelebration === null) {
    return <span className="text-muted-foreground">—</span>;
  }

  return (
    <span className="flex flex-col leading-tight">
      {activeCelebration.celebrationType === 'small'
        ? t('Small Celebration')
        : t('Large Celebration')}
      <Countdown
        endsAt={activeCelebration.endsAt}
        className="text-xs text-muted-foreground"
      />
    </span>
  );
};

export const VillagesCulturePoints = () => {
  const { t } = useTranslation();
  const { villages } = useVillagesOverview();

  let totalProduction = 0;

  for (const { culturePointsProduction } of villages) {
    totalProduction += culturePointsProduction;
  }

  return (
    <Section>
      <CulturePoints />
      <OverflowContainer>
        <Table className="w-full! table-auto! text-sm">
          <TableHeader>
            <TableRow>
              <TableHeaderCell className="text-left!">
                {t('Village')}
              </TableHeaderCell>
              <TableHeaderCell>{t('Culture points per day')}</TableHeaderCell>
              <TableHeaderCell>{t('Celebration')}</TableHeaderCell>
            </TableRow>
          </TableHeader>
          <TableBody>
            {villages.map((village) => (
              <TableRow key={village.id}>
                <TableCell>
                  <VillageLink
                    village={village}
                    to="overview"
                  />
                </TableCell>
                <TableCell className="tabular-nums">
                  {formatNumber(village.culturePointsProduction)}
                </TableCell>
                <TableCell>
                  <VillageCelebration celebration={village.celebration} />
                </TableCell>
              </TableRow>
            ))}
            {villages.length > 1 && (
              <TableRow className="bg-muted/50 font-medium">
                <TableCell className="text-left!">{t('Total')}</TableCell>
                <TableCell className="tabular-nums">
                  {formatNumber(totalProduction)}
                </TableCell>
                <TableCell />
              </TableRow>
            )}
          </TableBody>
        </Table>
      </OverflowContainer>
    </Section>
  );
};
