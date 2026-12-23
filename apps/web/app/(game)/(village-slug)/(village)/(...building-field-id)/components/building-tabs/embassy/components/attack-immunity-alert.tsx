import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Countdown } from 'app/(game)/(village-slug)/components/countdown';
import { useCountdown } from 'app/(game)/(village-slug)/hooks/use-countdown';
import { useGameplaySettings } from 'app/(game)/(village-slug)/hooks/use-gameplay-settings';
import { Alert } from 'app/components/ui/alert';

// Factions can't act on their dislike for the player all the time.
export const AttackImmunityAlert = () => {
  const { t } = useTranslation();
  const currentTime = useCountdown();
  const {
    gameplaySettings: { npcAggression, protectionEndsAt },
  } = useGameplaySettings();

  if (npcAggression === 'peaceful') {
    return (
      <Alert variant="info">
        {t(
          'Other players are peaceful, so nobody attacks you, no matter what they think of you.',
        )}{' '}
        <Link
          className="font-medium underline"
          to="../preferences?tab=gameplay"
        >
          {t('Change aggression')}
        </Link>
      </Alert>
    );
  }

  if (currentTime < protectionEndsAt) {
    return (
      <Alert variant="info">
        {t("Nobody attacks you until your beginner's protection ends.")}{' '}
        <Countdown
          className="font-medium whitespace-nowrap"
          endsAt={protectionEndsAt}
        />
      </Alert>
    );
  }

  return null;
};
