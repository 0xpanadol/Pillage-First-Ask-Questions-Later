import { useTranslation } from 'react-i18next';
import { Countdown } from 'app/(game)/(village-slug)/components/countdown';
import { useHero } from 'app/(game)/(village-slug)/hooks/use-hero';

export const HeroMovementStatus = () => {
  const { t } = useTranslation();
  const {
    hero: { status },
  } = useHero();

  if (status.type === 'imprisoned') {
    return t(
      'Your hero is held captive in another village. Win an attack against it to free your hero.',
    );
  }

  if (status.type !== 'adventure' && status.type !== 'travel') {
    return null;
  }

  return (
    <span>
      {status.type === 'adventure'
        ? t('Your hero is currently on an adventure. Returns in ')
        : t('Your hero is travelling. Arrives in ')}
      <Countdown endsAt={status.endsAt} />
    </span>
  );
};
