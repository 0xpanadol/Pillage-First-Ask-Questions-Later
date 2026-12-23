import { clsx } from 'clsx';
import { use } from 'react';
import { useTranslation } from 'react-i18next';
import { FaPen } from 'react-icons/fa6';
import { LuTrash } from 'react-icons/lu';
import { Link } from 'react-router';
import type { FarmListTargetDto } from '@pillage-first/types/dtos/farm-list';
import type { Coordinates } from '@pillage-first/types/models/coordinates';
import { formatNumber } from '@pillage-first/utils/format';
import {
  calculateDistanceBetweenPoints,
  roundToNDecimalPoints,
} from '@pillage-first/utils/math';
import { Countdown } from 'app/(game)/(village-slug)/components/countdown';
import { ReputationBadge } from 'app/(game)/(village-slug)/components/reputation-badge';
import { useReputations } from 'app/(game)/(village-slug)/hooks/use-reputations';
import { Icon } from 'app/components/icon';
import { Text } from 'app/components/text';
import { Button } from 'app/components/ui/button';
import { Checkbox } from 'app/components/ui/checkbox';
import { CookieContext } from 'app/providers/cookie-context';
import { TroopAmountsList } from './troop-amounts-list';

type FarmListTargetRowProps = {
  target: FarmListTargetDto;
  villageCoordinates: Coordinates;
  isSelected: boolean;
  isMissingTroops: boolean;
  onToggle: () => void;
  onChangeTroops: () => void;
  onRemove: () => void;
};

export const FarmListTargetRow = ({
  target,
  villageCoordinates,
  isSelected,
  isMissingTroops,
  onToggle,
  onChangeTroops,
  onRemove,
}: FarmListTargetRowProps) => {
  const { t } = useTranslation();

  const { villageName, owner, coordinates } = target;
  const { x, y } = coordinates;

  const name = (() => {
    if (villageName !== null) {
      return villageName;
    }

    return owner ? t('Occupied oasis') : t('Unoccupied oasis');
  })();
  const label = `${name} (${x}|${y})`;

  return (
    <li className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 py-2 text-sm md:grid-cols-[auto_minmax(0,5fr)_minmax(0,3fr)_minmax(0,4fr)_auto]">
      <Checkbox
        checked={isSelected}
        aria-label={t('Select {{name}}', { name: label })}
        onCheckedChange={onToggle}
      />
      <div className="flex min-w-0 flex-col">
        <Text variant="link">
          <Link
            to={`../map?x=${x}&y=${y}`}
            className="wrap-anywhere"
          >
            {label}
          </Link>
        </Text>
        <FarmListTargetDescription
          target={target}
          villageCoordinates={villageCoordinates}
        />
      </div>
      <div className="relative col-start-2 md:col-start-auto">
        <TroopAmountsList
          troops={target.troops}
          className={clsx(isMissingTroops && 'text-destructive')}
        />
        {isMissingTroops && (
          <span className="sr-only">{t('Not enough troops')}</span>
        )}
      </div>
      <div className="col-start-2 flex flex-col gap-1 md:col-start-auto">
        <FarmListTargetRaids target={target} />
      </div>
      <div className="col-start-3 row-start-1 flex md:col-start-auto md:row-start-auto">
        <Button
          variant="ghost"
          size="icon"
          className="size-8"
          aria-label={t('Change troops of {{name}}', { name: label })}
          onClick={onChangeTroops}
        >
          <FaPen />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="size-8 text-destructive hover:bg-destructive/10 hover:text-destructive"
          aria-label={t('Remove {{name}}', { name: label })}
          onClick={onRemove}
        >
          <LuTrash />
        </Button>
      </div>
    </li>
  );
};

const FarmListTargetDescription = ({
  target: { owner, population, coordinates },
  villageCoordinates,
}: Pick<FarmListTargetRowProps, 'target' | 'villageCoordinates'>) => {
  const { t } = useTranslation();
  const { getReputation } = useReputations();

  const distance = roundToNDecimalPoints(
    calculateDistanceBetweenPoints(villageCoordinates, coordinates),
  );

  return (
    <span className="flex flex-wrap gap-x-3 text-xs text-muted-foreground">
      <span>{t('{{count}} fields', { count: distance })}</span>
      {population !== null && (
        <span>
          {t('Population')}: {formatNumber(population)}
        </span>
      )}
      {owner && (
        <>
          <Link
            to={`../players/${owner.slug}`}
            className="hover:underline"
          >
            {owner.name}
          </Link>
          {owner.faction !== 'player' && (
            <ReputationBadge
              reputationLevel={getReputation(owner.faction).reputationLevel}
            />
          )}
        </>
      )}
    </span>
  );
};

const FarmListTargetRaids = ({
  target: { attacksUnderway, nextArrivalAt, lastBattle },
}: Pick<FarmListTargetRowProps, 'target'>) => {
  const { t } = useTranslation();
  const { locale } = use(CookieContext);

  return (
    <>
      {nextArrivalAt !== null && (
        <span className="flex items-center gap-1">
          <Icon
            type="offensiveMovementOutgoing"
            className="size-4 shrink-0"
          />
          <Countdown endsAt={nextArrivalAt} />
          {attacksUnderway > 1 && <span>(×{attacksUnderway})</span>}
        </span>
      )}
      {lastBattle ? (
        <Link
          to={`../reports/${lastBattle.reportId}`}
          className="flex w-fit flex-wrap items-center gap-x-2 hover:underline"
        >
          <span className="flex items-center gap-1 tabular-nums">
            <Icon
              type={lastBattle.outcome}
              className="size-4 shrink-0"
            />
            <Icon
              type="unitCarryCapacity"
              className="size-4 shrink-0"
            />
            {formatNumber(lastBattle.loot)} /{' '}
            {formatNumber(lastBattle.carryCapacity)}
          </span>
          <time
            className="text-xs text-muted-foreground"
            dateTime={new Date(lastBattle.timestamp).toISOString()}
          >
            {new Date(lastBattle.timestamp).toLocaleString(locale, {
              dateStyle: 'short',
              timeStyle: 'short',
            })}
          </time>
        </Link>
      ) : (
        <span className="text-xs text-muted-foreground">
          {t('Not raided yet')}
        </span>
      )}
    </>
  );
};
