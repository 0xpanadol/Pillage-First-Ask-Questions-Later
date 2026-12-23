import type { PropsWithChildren } from 'react';
import { useTranslation } from 'react-i18next';
import { TbBeach } from 'react-icons/tb';
import { Link } from 'react-router';
import { PreferencesUpdater } from 'app/(game)/(village-slug)/components/preferences-updater';
import { useGameplaySettings } from 'app/(game)/(village-slug)/hooks/use-gameplay-settings';
import { useResumeWorld } from 'app/(game)/(village-slug)/hooks/use-world-time';
import { GameStartupContentReady } from 'app/(game)/components/game-startup-splash';
import { Text } from 'app/components/text';
import { Button } from 'app/components/ui/button';
import { buttonVariants } from 'app/components/ui/cvas/button-cva';
import { useIntl } from 'app/hooks/use-intl';

type PausedWorldProps = {
  pausedAt: number;
};

const PausedWorld = ({ pausedAt }: PausedWorldProps) => {
  const { t } = useTranslation();
  const intl = useIntl();
  const { resumeWorld, isResuming } = useResumeWorld();

  return (
    <main className="flex min-h-dvh items-center justify-center p-2">
      <title>{`${t('Game world is paused')} | Pillage First!`}</title>
      <div className="flex w-full max-w-md flex-col items-center gap-4 rounded-md border border-border bg-background p-6 text-center shadow-lg">
        <TbBeach
          className="size-16 text-amber-500"
          aria-hidden
        />
        <div className="flex flex-col gap-2">
          <Text as="h1">{t('Game world is paused')}</Text>
          <Text>
            {t(
              'Enjoy your time off! Nothing happens until you are back. Everything continues right where you left it.',
            )}
          </Text>
          <Text className="text-sm text-muted-foreground">
            {t('Paused on {{date}}', { date: intl.dateTime.format(pausedAt) })}
          </Text>
        </div>
        <div className="flex w-full flex-col gap-2 sm:flex-row sm:justify-center">
          <Button
            disabled={isResuming}
            onClick={() => {
              resumeWorld();
            }}
          >
            {t('Continue playing')}
          </Button>
          <Link
            to="/game-worlds"
            className={buttonVariants({ variant: 'outline' })}
          >
            {t('Game worlds')}
          </Link>
        </div>
      </div>
      <PreferencesUpdater />
      <GameStartupContentReady />
    </main>
  );
};

// Nothing on any page makes sense while time stands still.
export const PausedWorldGuard = ({ children }: PropsWithChildren) => {
  const {
    gameplaySettings: { pausedAt },
  } = useGameplaySettings();

  return pausedAt === null ? children : <PausedWorld pausedAt={pausedAt} />;
};
