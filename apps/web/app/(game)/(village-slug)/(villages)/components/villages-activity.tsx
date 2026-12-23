import { clsx } from 'clsx';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import type {
  VillageOverviewDto,
  VillageTrainingDto,
} from '@pillage-first/types/dtos/village';
import { partition } from '@pillage-first/utils/array';
import { formatNumber } from '@pillage-first/utils/format';
import { isHealingTroopTrainingBuilding } from '@pillage-first/utils/guards/building';
import { VillageLink } from 'app/(game)/(village-slug)/(villages)/components/village-link';
import { useVillagesOverview } from 'app/(game)/(village-slug)/(villages)/hooks/use-villages-overview';
import {
  Section,
  SectionContent,
} from 'app/(game)/(village-slug)/components/building-layout';
import { Countdown } from 'app/(game)/(village-slug)/components/countdown';
import { useGameNavigation } from 'app/(game)/(village-slug)/hooks/routes/use-game-navigation';
import { useOngoing } from 'app/(game)/(village-slug)/hooks/use-ongoing';
import { Icon } from 'app/components/icon';
import { unitIdToUnitIconMapper } from 'app/components/icons/icons';
import { Text } from 'app/components/text';

type ActivityRowProps = {
  label: string;
  emptyLabel?: string;
  children: ReactNode[];
};

const ActivityRow = ({ label, emptyLabel, children }: ActivityRowProps) => {
  return (
    <div className="flex gap-2">
      <dt className="w-28 shrink-0 text-muted-foreground sm:w-32">{label}</dt>
      <dd className="min-w-0 flex-1">
        {children.length === 0 ? (
          <span className="text-muted-foreground">{emptyLabel}</span>
        ) : (
          <ul className="flex flex-wrap gap-x-4 gap-y-1">{children}</ul>
        )}
      </dd>
    </div>
  );
};

type TrainingRowProps = {
  label: string;
  emptyLabel?: string;
  training: VillageTrainingDto[];
};

const TrainingRow = ({ label, emptyLabel, training }: TrainingRowProps) => {
  const { t } = useTranslation();

  return (
    <ActivityRow
      label={label}
      emptyLabel={emptyLabel}
    >
      {training.map(({ buildingId, unitId, amount, endsAt }) => (
        <li
          key={`${buildingId}-${unitId}`}
          className="inline-flex flex-wrap items-center gap-x-1"
        >
          <Icon
            type={unitIdToUnitIconMapper(unitId)}
            shouldShowTooltip={false}
            className="size-4"
            aria-hidden="true"
          />
          {formatNumber(amount)} {t(`UNITS.${unitId}.NAME`, { count: amount })}
          <Countdown
            endsAt={endsAt}
            className="font-medium"
          />
        </li>
      ))}
    </ActivityRow>
  );
};

type VillageActivityProps = {
  village: VillageOverviewDto;
};

const VillageActivity = ({ village }: VillageActivityProps) => {
  const { t } = useTranslation();
  const { getVillageBasePath } = useGameNavigation();
  const celebration = useOngoing(village.celebration);
  const {
    slug,
    population,
    merchants,
    constructions,
    training,
    troopMovements,
  } = village;

  const [healing, recruitment] = partition(training, ({ buildingId }) =>
    isHealingTroopTrainingBuilding(buildingId),
  );
  const isUnderAttack = troopMovements.some(
    ({ type }) => type === 'offensiveMovementIncoming',
  );

  return (
    <li
      className={clsx(
        'flex flex-col gap-2 rounded-md border p-2 text-sm',
        isUnderAttack ? 'border-red-500' : 'border-border',
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <VillageLink
          village={village}
          to="overview"
        />
        <span className="flex shrink-0 items-center gap-3 tabular-nums">
          <span className="inline-flex items-center gap-1">
            <Icon
              type="population"
              className="size-4"
              aria-hidden="true"
            />
            <span className="sr-only">{t('Population')}</span>
            {formatNumber(population)}
          </span>
          {merchants.total > 0 && (
            <span className="inline-flex items-center gap-1">
              <Icon
                type="merchantAmount"
                className="size-4"
                aria-hidden="true"
              />
              <span className="sr-only">{t('Available merchants')}</span>
              {merchants.available}/{merchants.total}
            </span>
          )}
        </span>
      </div>
      <dl className="flex flex-col gap-1 tabular-nums">
        {troopMovements.length > 0 && (
          <ActivityRow label={t('Troop movements')}>
            {troopMovements.map(({ type, count, earliestResolvesAt }) => (
              <li key={type}>
                <Link
                  to={`${getVillageBasePath(slug)}/village/39?tab=troop-movements`}
                  className={clsx(
                    'inline-flex items-center gap-1 hover:underline',
                    type === 'offensiveMovementIncoming' &&
                      'font-medium text-red-600 dark:text-red-400',
                  )}
                >
                  <Icon
                    type={type}
                    className="size-4"
                    aria-hidden="true"
                  />
                  <span className="sr-only">{t(`ICONS.${type}`)}</span>
                  <Countdown
                    endsAt={earliestResolvesAt}
                    className="font-medium"
                  />
                  ({formatNumber(count)})
                </Link>
              </li>
            ))}
          </ActivityRow>
        )}
        <ActivityRow
          label={t('Construction')}
          emptyLabel={t('No constructions')}
        >
          {constructions.map(({ buildingId, level, endsAt }) => (
            <li
              key={`${buildingId}-${level}-${endsAt}`}
              className="inline-flex flex-wrap items-center gap-x-1"
            >
              {t('{{buildingName}} level {{level}}', {
                buildingName: t(`BUILDINGS.${buildingId}.NAME`),
                level,
              })}
              {endsAt === null ? (
                <span className="text-muted-foreground">{t('In queue')}</span>
              ) : (
                <Countdown
                  endsAt={endsAt}
                  className="font-medium"
                />
              )}
            </li>
          ))}
        </ActivityRow>
        <TrainingRow
          label={t('Troop training')}
          emptyLabel={t('No troops in training')}
          training={recruitment}
        />
        {healing.length > 0 && (
          <TrainingRow
            label={t('Healing')}
            training={healing}
          />
        )}
        {celebration && (
          <ActivityRow label={t('Celebration')}>
            {[
              <li
                key={celebration.endsAt}
                className="inline-flex flex-wrap items-center gap-x-1"
              >
                {celebration.celebrationType === 'small'
                  ? t('Small Celebration')
                  : t('Large Celebration')}
                <Countdown
                  endsAt={celebration.endsAt}
                  className="font-medium"
                />
              </li>,
            ]}
          </ActivityRow>
        )}
      </dl>
    </li>
  );
};

export const VillagesActivity = () => {
  const { t } = useTranslation();
  const { villages } = useVillagesOverview();

  return (
    <Section>
      <SectionContent>
        <Text as="h2">{t('Overview')}</Text>
        <ul className="flex flex-col gap-2">
          {villages.map((village) => (
            <VillageActivity
              key={village.id}
              village={village}
            />
          ))}
        </ul>
      </SectionContent>
    </Section>
  );
};
