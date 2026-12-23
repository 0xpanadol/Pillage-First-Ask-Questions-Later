import { useTranslation } from 'react-i18next';
import {
  calculateAdventureDuration,
  calculateAdventureExperience,
  calculateAdventureHealthLoss,
  getAdventurePointTimings,
} from '@pillage-first/game-assets/utils/adventures';
import { formatNumber } from '@pillage-first/utils/format';
import { AdventureFinds } from 'app/(game)/(village-slug)/(hero)/components/adventure-finds';
import { HeroStat } from 'app/(game)/(village-slug)/(hero)/components/hero-stat';
import { useAdventuresActionsErrorBag } from 'app/(game)/(village-slug)/(hero)/components/hooks/use-adventures-actions-error-bag';
import { OwnedHeroItem } from 'app/(game)/(village-slug)/(hero)/components/owned-hero-item';
import {
  Section,
  SectionContent,
} from 'app/(game)/(village-slug)/components/building-layout';
import { Countdown } from 'app/(game)/(village-slug)/components/countdown';
import { ErrorBag } from 'app/(game)/(village-slug)/components/error-bag';
import { useHero } from 'app/(game)/(village-slug)/hooks/use-hero';
import { useHeroAdventures } from 'app/(game)/(village-slug)/hooks/use-hero-adventures';
import { useServer } from 'app/(game)/(village-slug)/hooks/use-server';
import { InformationPopover } from 'app/(game)/components/information-popover';
import { Text } from 'app/components/text';
import { Alert } from 'app/components/ui/alert';
import { Button } from 'app/components/ui/button';
import { useIntl } from 'app/hooks/use-intl';
import {
  type FormatDurationOptions,
  formatDuration,
  formatTime,
} from 'app/utils/time';

const ageFormatOptions: FormatDurationOptions = {
  omitZeroSeconds: true,
  spellOutDays: true,
};
const intervalFormatOptions: FormatDurationOptions = {
  largestUnit: 'hours',
  omitZeroSeconds: true,
};

export const HeroAdventures = () => {
  const { t } = useTranslation();
  const intl = useIntl();
  const { server } = useServer();
  const { hero, isHeroAlive } = useHero();
  const { available, completed, nextAvailableAt, startAdventure } =
    useHeroAdventures();
  const { errorBag } = useAdventuresActionsErrorBag();

  const canStartAdventure = errorBag.length === 0;

  const {
    seed,
    configuration: { speed },
  } = server;

  const {
    weekDuration,
    monthDuration,
    firstPhaseDuration,
    secondPhaseDuration,
    thirdPhaseDuration,
  } = getAdventurePointTimings(speed);
  const firstWeek = formatDuration(weekDuration, intl, ageFormatOptions);
  const firstMonth = formatDuration(monthDuration, intl, ageFormatOptions);

  const { health, damageReduction, experienceModifier } = hero.stats;
  const adventureDuration = calculateAdventureDuration(seed, completed, speed);
  const healthLoss = calculateAdventureHealthLoss(damageReduction);

  return (
    <Section>
      <SectionContent>
        <InformationPopover
          ariaLabel={t('Adventures')}
          className="right-0"
        >
          <Text>
            {t('Your hero is eager to explore and bring back rewards.')}
          </Text>
          <Text>
            {t(
              'Adventures cost 5% health, but protective gear can reduce this loss.',
            )}
          </Text>
          <ul className="mt-2 list-disc space-y-1 pl-4">
            <li>
              {t(
                'During the first {{age}}, earn 1 adventure point every {{interval}}.',
                {
                  age: firstWeek,
                  interval: formatDuration(
                    firstPhaseDuration,
                    intl,
                    intervalFormatOptions,
                  ),
                },
              )}
            </li>
            <li>
              {t(
                'From {{startAge}} to {{endAge}}, earn 1 adventure point every {{interval}}.',
                {
                  startAge: firstWeek,
                  endAge: firstMonth,
                  interval: formatDuration(
                    secondPhaseDuration,
                    intl,
                    intervalFormatOptions,
                  ),
                },
              )}
            </li>
            <li>
              {t(
                'From {{age}} onward, each new interval grants 1 adventure point after {{interval}}.',
                {
                  age: firstMonth,
                  interval: formatDuration(
                    thirdPhaseDuration,
                    intl,
                    intervalFormatOptions,
                  ),
                },
              )}
            </li>
          </ul>
        </InformationPopover>
        <Text as="h2">{t('Adventures')}</Text>
        <Text>
          {completed === 0
            ? t('Your hero has not completed any adventures yet.')
            : t('Your hero has already completed {{count}} adventures.', {
                count: completed,
              })}
        </Text>
      </SectionContent>
      <SectionContent>
        <Text className="font-medium">
          {t(
            'You have enough adventure points for {{count}} adventures. You will receive your next adventure point in ',
            { count: available },
          )}
          <Countdown endsAt={nextAvailableAt} />.
        </Text>
      </SectionContent>
      <SectionContent>
        <Text as="h3">{t('Next adventure')}</Text>
        <div className="flex flex-wrap gap-x-8 gap-y-2">
          <HeroStat label={t('Duration')}>
            {t('{{duration}} each way', {
              duration: formatTime(adventureDuration),
            })}
          </HeroStat>
          <HeroStat label={t('Experience')}>
            {`+${formatNumber(
              calculateAdventureExperience(completed, experienceModifier),
            )}`}
          </HeroStat>
          <HeroStat label={t('Health')}>
            {healthLoss === 0 ? t('No loss') : `-${healthLoss}%`}
          </HeroStat>
        </div>
        {isHeroAlive && health <= healthLoss && (
          <Alert>
            {t(
              'Your hero is too weak to survive this adventure. Let them recover first.',
            )}
          </Alert>
        )}
        <Button
          disabled={!canStartAdventure}
          onClick={() => startAdventure()}
          size="fit"
        >
          {t('Start adventure')}
        </Button>
        <ErrorBag errorBag={errorBag} />
        <OwnedHeroItem name="ADVENTURE_MAP" />
      </SectionContent>
      <SectionContent>
        <Text as="h3">{t('Possible finds')}</Text>
        <Text>
          {t('Heroes who survive always come home with one of these.')}
        </Text>
        <AdventureFinds />
      </SectionContent>
    </Section>
  );
};
