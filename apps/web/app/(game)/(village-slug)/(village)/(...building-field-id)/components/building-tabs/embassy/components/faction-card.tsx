import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import {
  npcAllyBehaviours,
  npcEnemyBehaviours,
  npcTradeRatios,
} from '@pillage-first/game-assets/npc';
import type { FactionOverviewDto } from '@pillage-first/types/dtos/faction';
import type {
  Reputation,
  ReputationLevel,
} from '@pillage-first/types/models/reputation';
import { formatNumber } from '@pillage-first/utils/format';
import {
  calculateDistanceBetweenPoints,
  roundToNDecimalPoints,
} from '@pillage-first/utils/math';
import { getReputationProgress } from '@pillage-first/utils/reputation';
import type { VillageOption } from 'app/(game)/(village-slug)/(village)/(...building-field-id)/components/building-tabs/marketplace/utils/villages';
import { ReputationBadge } from 'app/(game)/(village-slug)/components/reputation-badge';
import { useCurrentVillage } from 'app/(game)/(village-slug)/hooks/current-village/use-current-village';
import { Text } from 'app/components/text';
import { Button } from 'app/components/ui/button';
import { Progress } from 'app/components/ui/progress';

type FactionBehaviourProps = {
  reputationLevel: ReputationLevel;
};

const FactionBehaviour = ({ reputationLevel }: FactionBehaviourProps) => {
  const { t } = useTranslation();

  const enemyBehaviour = npcEnemyBehaviours.get(reputationLevel);

  return (
    <ul className="list-disc pl-4">
      <li>
        {npcTradeRatios.has(reputationLevel)
          ? t('Trades with you')
          : t("Doesn't trade with you")}
      </li>
      {npcAllyBehaviours.has(reputationLevel) && (
        <li>{t('May send you gifts and reinforcements')}</li>
      )}
      {enemyBehaviour && (
        <li>
          {enemyBehaviour.attackChance > 0
            ? t('Raids and attacks your villages')
            : t('Raids your villages')}
        </li>
      )}
    </ul>
  );
};

export type PopulatedFaction = FactionOverviewDto & {
  closestVillage: NonNullable<FactionOverviewDto['closestVillage']>;
};

type FactionCardProps = {
  faction: PopulatedFaction;
  reputation: Reputation;
  isGiftDisabled: boolean;
  onSendGift: (targetVillage: VillageOption) => void;
};

export const FactionCard = ({
  faction: { faction, playerCount, villageCount, population, closestVillage },
  reputation: { reputation, reputationLevel },
  isGiftDisabled,
  onSendGift,
}: FactionCardProps) => {
  const { t } = useTranslation();
  const { currentVillage } = useCurrentVillage();

  const factionName = t(`FACTIONS.${faction.toUpperCase()}`);
  const { nextLevel, missingReputation, percentage } =
    getReputationProgress(reputation);

  const { coordinates, name } = closestVillage;
  const distance = roundToNDecimalPoints(
    calculateDistanceBetweenPoints(currentVillage.coordinates, coordinates),
  );

  return (
    <article className="flex flex-col gap-3 rounded-md border border-border p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Text as="h3">{factionName}</Text>
        <ReputationBadge
          className="font-medium"
          reputationLevel={reputationLevel}
        />
      </div>
      <div className="flex flex-col gap-1">
        <Progress
          aria-label={t('Reputation')}
          value={percentage}
        />
        <div className="flex flex-wrap justify-between gap-x-4 text-sm">
          <span>{formatNumber(reputation)}</span>
          <span className="text-muted-foreground">
            {nextLevel === null
              ? t('Best possible reputation')
              : t('{{amount}} until {{reputationLevel}}', {
                  amount: formatNumber(missingReputation),
                  reputationLevel: t(`REPUTATIONS.${nextLevel.toUpperCase()}`),
                })}
          </span>
        </div>
      </div>
      <FactionBehaviour reputationLevel={reputationLevel} />
      <dl className="grid grid-cols-3 gap-x-2 gap-y-3 text-sm">
        <div>
          <dt className="text-muted-foreground">{t('Players')}</dt>
          <dd>{formatNumber(playerCount)}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">{t('Villages')}</dt>
          <dd>{formatNumber(villageCount)}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">{t('Population')}</dt>
          <dd>{formatNumber(population)}</dd>
        </div>
        <div className="col-span-3">
          <dt className="text-muted-foreground">{t('Closest village')}</dt>
          <dd>
            <Link
              className="text-link font-medium"
              to={`../map?x=${coordinates.x}&y=${coordinates.y}`}
            >
              {name} ({coordinates.x}|{coordinates.y})
            </Link>
            , {t('{{count}} fields', { count: distance })}
          </dd>
        </div>
      </dl>
      <Button
        aria-label={t('Send a gift to {{faction}}', { faction: factionName })}
        className="mt-auto self-start"
        size="fit"
        variant="outline"
        disabled={isGiftDisabled}
        onClick={() => onSendGift(closestVillage)}
      >
        {t('Send a gift')}
      </Button>
    </article>
  );
};
