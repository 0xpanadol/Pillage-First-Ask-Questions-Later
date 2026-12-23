import { useTranslation } from 'react-i18next';
import {
  GIFTED_RESOURCES_PER_REPUTATION_POINT,
  reputationChanges,
} from '@pillage-first/game-assets/reputation';
import { formatNumber } from '@pillage-first/utils/format';
import {
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableHeaderCell,
  TableRow,
} from 'app/components/ui/table';

export const ReputationChangesTable = () => {
  const { t } = useTranslation();

  const rows = [
    {
      action: t('Gifting resources to one of their villages'),
      change: t('+1 per {{amount}} resources', {
        amount: formatNumber(GIFTED_RESOURCES_PER_REPUTATION_POINT),
      }),
    },
    {
      action: t('Scouting one of their villages, if your scouts are noticed'),
      change: formatNumber(reputationChanges.scouting),
    },
    {
      action: t('Raiding one of their villages'),
      change: formatNumber(reputationChanges.raid),
    },
    {
      action: t('Attacking one of their villages'),
      change: formatNumber(reputationChanges.attack),
    },
    {
      action: t('Conquering or destroying one of their villages'),
      change: formatNumber(reputationChanges.villageLoss),
    },
  ];

  return (
    <Table className="w-full! table-auto!">
      <TableHeader>
        <TableRow>
          <TableHeaderCell className="text-left">{t('Action')}</TableHeaderCell>
          <TableHeaderCell>{t('Reputation')}</TableHeaderCell>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map(({ action, change }) => (
          <TableRow key={action}>
            <TableCell className="text-left">{action}</TableCell>
            <TableCell>{change}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
};
