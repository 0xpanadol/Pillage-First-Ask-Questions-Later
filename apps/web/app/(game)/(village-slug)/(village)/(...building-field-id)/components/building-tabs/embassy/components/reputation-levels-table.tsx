import { useTranslation } from 'react-i18next';
import {
  npcAllyBehaviours,
  npcEnemyBehaviours,
  npcTradeRatios,
} from '@pillage-first/game-assets/npc';
import { reputationLevels } from '@pillage-first/game-assets/reputation';
import { formatNumber, formatPercentage } from '@pillage-first/utils/format';
import { OverflowContainer } from 'app/(game)/(village-slug)/components/building-layout';
import { ReputationBadge } from 'app/(game)/(village-slug)/components/reputation-badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableHeaderCell,
  TableRow,
} from 'app/components/ui/table';

export const ReputationLevelsTable = () => {
  const { t } = useTranslation();

  return (
    <OverflowContainer>
      <Table className="w-full! table-auto!">
        <TableHeader>
          <TableRow>
            <TableHeaderCell>{t('Reputation')}</TableHeaderCell>
            <TableHeaderCell>{t('Starts at')}</TableHeaderCell>
            <TableHeaderCell>{t('Trade ratio')}</TableHeaderCell>
            <TableHeaderCell>{t('Gifts')}</TableHeaderCell>
            <TableHeaderCell>{t('Reinforcements')}</TableHeaderCell>
            <TableHeaderCell>{t('Attacks')}</TableHeaderCell>
          </TableRow>
        </TableHeader>
        <TableBody>
          {[...reputationLevels].map(([reputationLevel, threshold]) => {
            const tradeRatio = npcTradeRatios.get(reputationLevel);
            const allyBehaviour = npcAllyBehaviours.get(reputationLevel);
            const enemyBehaviour = npcEnemyBehaviours.get(reputationLevel);

            return (
              <TableRow key={reputationLevel}>
                <TableCell className="text-left">
                  <ReputationBadge
                    className="font-medium"
                    reputationLevel={reputationLevel}
                  />
                </TableCell>
                <TableCell>{formatNumber(threshold)}</TableCell>
                <TableCell className="whitespace-nowrap">
                  {tradeRatio ? tradeRatio.join('–') : '/'}
                </TableCell>
                <TableCell>
                  {allyBehaviour
                    ? formatPercentage(allyBehaviour.giftChance, false)
                    : '/'}
                </TableCell>
                <TableCell>
                  {allyBehaviour
                    ? formatPercentage(allyBehaviour.reinforcementChance, false)
                    : '/'}
                </TableCell>
                <TableCell>
                  {enemyBehaviour
                    ? enemyBehaviour.attackChance > 0
                      ? t('Raids and attacks')
                      : t('Raids')
                    : '/'}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </OverflowContainer>
  );
};
