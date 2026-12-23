import { useMutation } from '@tanstack/react-query';
import { use } from 'react';
import { useTranslation } from 'react-i18next';
import {
  BREWERY_CELEBRATION_COST,
  BREWS,
  calculateBrewAttackBonus,
  calculateBreweryCelebrationDuration,
} from '@pillage-first/game-assets/utils/brewery';
import type { Brew } from '@pillage-first/types/models/celebration';
import { Countdown } from 'app/(game)/(village-slug)/components/countdown';
import { ErrorBag } from 'app/(game)/(village-slug)/components/error-bag';
import { Resources } from 'app/(game)/(village-slug)/components/resources';
import { useCurrentVillage } from 'app/(game)/(village-slug)/hooks/current-village/use-current-village';
import { useResourceAvailability } from 'app/(game)/(village-slug)/hooks/current-village/use-has-enough-resources';
import { useBrewery } from 'app/(game)/(village-slug)/hooks/use-brewery';
import { useDeveloperSettings } from 'app/(game)/(village-slug)/hooks/use-developer-settings';
import { useServer } from 'app/(game)/(village-slug)/hooks/use-server';
import { CurrentVillageLiveResourcesSnapshotContext } from 'app/(game)/(village-slug)/providers/current-village-live-resources-context';
import { InformationPopover } from 'app/(game)/components/information-popover';
import {
  breweryCacheKey,
  currentVillageCacheKey,
} from 'app/(game)/constants/query-keys';
import { useGameToast } from 'app/(game)/hooks/use-game-toast';
import { ApiContext } from 'app/(game)/providers/api-context';
import { Icon } from 'app/components/icon';
import { Text } from 'app/components/text';
import { Button } from 'app/components/ui/button';
import { invalidateQueries } from 'app/utils/react-query';
import { formatTime } from 'app/utils/time';

type BrewCardProps = {
  brew: Brew;
};

export const BrewCard = ({ brew }: BrewCardProps) => {
  const { t } = useTranslation();
  const gameToast = useGameToast();
  const { serverSpeed } = useServer();
  const { currentVillage } = useCurrentVillage();
  const { breweryLevel, breweryCelebration } = useBrewery();
  const { developerSettings } = useDeveloperSettings();
  const { apiClient } = use(ApiContext);
  const liveResources = use(CurrentVillageLiveResourcesSnapshotContext);

  const { isFreeCelebrationsEnabled, isInstantCelebrationsEnabled } =
    developerSettings;

  const { mutate: startCelebration, isPending } = useMutation({
    mutationFn: () => {
      return apiClient.post('/villages/:villageId/brewery-celebration', {
        path: { villageId: currentVillage.id },
        body: { brew },
      });
    },
    onSuccess: async (_, _args, _result, context) => {
      await invalidateQueries(context, [
        [breweryCacheKey],
        [currentVillageCacheKey, currentVillage.slug],
      ]);

      gameToast('celebration-started', t('Celebration started'), {
        variant: 'success',
      });
    },
  });

  const cost = isFreeCelebrationsEnabled
    ? [0, 0, 0, 0]
    : BREWERY_CELEBRATION_COST;

  const { hasEnoughResources, errorBag } = useResourceAvailability(cost);

  const { attackBonusPerLevel, administratorEffectiveness, canCatapultsAim } =
    BREWS[brew];
  const brewName = t(`BREWS.${brew}.NAME`);
  const ongoingCelebration = isInstantCelebrationsEnabled
    ? null
    : breweryCelebration;

  return (
    <article className="flex flex-col gap-2 relative">
      <InformationPopover ariaLabel={brewName}>
        <Text>{t(`BREWS.${brew}.DESCRIPTION`)}</Text>
      </InformationPopover>
      <Text as="h2">{brewName}</Text>
      <section className="flex flex-col gap-2">
        <Text as="h3">{t('Effects')}</Text>
        <ul className="list-disc pl-4">
          <li>
            {t(
              'Attack strength is increased by {{bonus}}% ({{bonusPerLevel}}% per Brewery level)',
              {
                bonus: calculateBrewAttackBonus(brew, breweryLevel),
                bonusPerLevel: attackBonusPerLevel,
              },
            )}
          </li>
          <li>
            {canCatapultsAim
              ? t('Catapults can still aim at specific buildings')
              : t('Catapults only hit random buildings')}
          </li>
          <li>
            {administratorEffectiveness === 1
              ? t('Administrators lower loyalty as much as usual')
              : t('Administrators lower loyalty by {{reduction}}% less', {
                  reduction: (1 - administratorEffectiveness) * 100,
                })}
          </li>
        </ul>
      </section>
      <section className="flex flex-col gap-2">
        <Text as="h3">{t('Cost and duration')}</Text>
        <div className="flex gap-2 items-center flex-wrap">
          <Resources
            resources={cost}
            availableResources={liveResources}
          />
          <span className="flex gap-1 items-center">
            <Icon
              type="buildingDuration"
              className="size-5"
            />
            {formatTime(calculateBreweryCelebrationDuration(serverSpeed))}
          </span>
        </div>
      </section>
      <section className="flex flex-col gap-2">
        <Button
          size="fit"
          disabled={isPending || !!ongoingCelebration || !hasEnoughResources}
          onClick={() => startCelebration()}
        >
          {t('Start celebration')}
        </Button>
        <ErrorBag
          errorBag={[
            ...errorBag,
            ongoingCelebration && (
              <span key="celebration-cooldown">
                {t('Another celebration can start in')}{' '}
                <Countdown endsAt={ongoingCelebration.endsAt} />
              </span>
            ),
          ]}
        />
      </section>
    </article>
  );
};
