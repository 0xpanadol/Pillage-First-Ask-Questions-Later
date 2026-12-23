import { useTranslation } from 'react-i18next';
import { reputationChanges } from '@pillage-first/game-assets/reputation';
import type { AttackTargetDto } from '@pillage-first/types/dtos/map';
import { formatNumber } from '@pillage-first/utils/format';
import { getReputationLevel } from '@pillage-first/utils/reputation';
import { ReputationBadge } from 'app/(game)/(village-slug)/components/reputation-badge';
import { useReputations } from 'app/(game)/(village-slug)/hooks/use-reputations';
import { MovementDetailRow } from './movement-detail-row';

type ReputationInformationProps = {
  attackTarget: AttackTargetDto;
  act: 'scouting' | 'raid' | 'attack';
};

export const ReputationInformation = ({
  attackTarget: { faction, isOasis },
  act,
}: ReputationInformationProps) => {
  const { t } = useTranslation();
  const { getReputation } = useReputations();

  // Nobody minds what happens at an oasis.
  if (isOasis || faction === null || faction === 'player') {
    return null;
  }

  const { reputation, reputationLevel } = getReputation(faction);
  const change = reputationChanges[act];
  const expectedReputationLevel = getReputationLevel(reputation + change);

  return (
    <MovementDetailRow label={t('Reputation')}>
      <span className="flex flex-wrap justify-end gap-x-2 font-medium">
        <ReputationBadge reputationLevel={reputationLevel} />
        {expectedReputationLevel !== reputationLevel && (
          <>
            <span aria-hidden="true">→</span>
            <ReputationBadge reputationLevel={expectedReputationLevel} />
          </>
        )}
        <span>({formatNumber(change)})</span>
      </span>
    </MovementDetailRow>
  );
};
