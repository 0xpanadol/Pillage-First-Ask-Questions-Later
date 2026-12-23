import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';
import type { ReputationLevel } from '@pillage-first/types/models/reputation';
import styles from './reputation-badge.module.scss';

type ReputationBadgeProps = {
  reputationLevel: ReputationLevel;
  className?: string;
};

// Uses the same colors as the reputation overlay of the map.
export const ReputationBadge = ({
  reputationLevel,
  className,
}: ReputationBadgeProps) => {
  const { t } = useTranslation();

  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1.5 whitespace-nowrap',
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={clsx(
          'size-2.5 shrink-0 rounded-full',
          styles.dot,
          styles[`dot-${reputationLevel}`],
        )}
      />
      {t(`REPUTATIONS.${reputationLevel.toUpperCase()}`)}
    </span>
  );
};
