import { useTranslation } from 'react-i18next';
import { calculateBrewAttackBonus } from '@pillage-first/game-assets/utils/brewery';
import { OverflowContainer } from 'app/(game)/(village-slug)/components/building-layout';
import { Countdown } from 'app/(game)/(village-slug)/components/countdown';
import { useBrewery } from 'app/(game)/(village-slug)/hooks/use-brewery';
import {
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableHeaderCell,
  TableRow,
} from 'app/components/ui/table';

export const BreweryCelebrationTable = () => {
  const { t } = useTranslation();
  const { breweryLevel, breweryCelebration } = useBrewery();

  return (
    <OverflowContainer>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHeaderCell>{t('Celebration')}</TableHeaderCell>
            <TableHeaderCell>{t('Attack bonus')}</TableHeaderCell>
            <TableHeaderCell>{t('Remaining time')}</TableHeaderCell>
          </TableRow>
        </TableHeader>
        <TableBody>
          {breweryCelebration ? (
            <TableRow>
              <TableCell>
                {t(`BREWS.${breweryCelebration.brew}.NAME`)}
              </TableCell>
              <TableCell>
                {`+${calculateBrewAttackBonus(breweryCelebration.brew, breweryLevel)}%`}
              </TableCell>
              <TableCell>
                <Countdown endsAt={breweryCelebration.endsAt} />
              </TableCell>
            </TableRow>
          ) : (
            <TableRow>
              <TableCell colSpan={3}>
                {t('No celebrations are currently active')}
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </OverflowContainer>
  );
};
