import { type ComponentType, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { getRequiredTreasuryLevel } from '@pillage-first/game-assets/utils/artifacts';
import type { HeroItem } from '@pillage-first/types/models/hero-item';
import { ItemAmountButton } from 'app/(game)/(village-slug)/(hero)/components/item-amount-button';
import { useHeroItemActions } from 'app/(game)/(village-slug)/(hero)/hooks/use-hero-item-actions';
import { useCurrentVillage } from 'app/(game)/(village-slug)/hooks/current-village/use-current-village';
import { useHero } from 'app/(game)/(village-slug)/hooks/use-hero';
import { useLoyalty } from 'app/(game)/(village-slug)/hooks/use-loyalty';
import { usePlayerVillageListing } from 'app/(game)/(village-slug)/hooks/use-player-village-listing';
import { Text } from 'app/components/text';
import { Button } from 'app/components/ui/button';
import { ConfirmationDialog } from 'app/components/ui/confirmation-dialog';
import { buttonVariants } from 'app/components/ui/cvas/button-cva';

type HeroItemActionProps = {
  item: HeroItem;
  amount: number;
};

type ConsumeItemButtonProps = HeroItemActionProps & {
  // Explains why item can't be used right now
  unavailableReason?: string | null;
};

const ConsumeItemButton = ({
  item,
  amount,
  unavailableReason = null,
}: ConsumeItemButtonProps) => {
  const { t } = useTranslation();
  const { consumeItem, isPending } = useHeroItemActions();

  return (
    <div className="flex max-w-28 shrink-0 flex-col items-center gap-1 text-center">
      <ItemAmountButton
        label={t('Use')}
        maxAmount={amount}
        disabled={isPending || unavailableReason !== null}
        onConfirm={(usedAmount) => consumeItem({ item, amount: usedAmount })}
      />
      {unavailableReason && (
        <Text
          variant="muted"
          className="text-xs leading-4"
        >
          {unavailableReason}
        </Text>
      )}
    </div>
  );
};

const EquipItemAction = ({ item, amount }: HeroItemActionProps) => {
  const { t } = useTranslation();
  const { isHeroUnreachable } = useHero();
  const { equipItem, isPending } = useHeroItemActions();

  return (
    <ItemAmountButton
      label={t('Equip')}
      maxAmount={item.category === 'wearable' ? 1 : amount}
      disabled={isPending || isHeroUnreachable}
      onConfirm={(equippedAmount) => {
        equipItem({ item, amount: equippedAmount });
      }}
    />
  );
};

const HealingPotionAction = ({ item, amount }: HeroItemActionProps) => {
  const { t } = useTranslation();
  const { health, isHeroAlive } = useHero();

  const getUnavailableReason = () => {
    if (!isHeroAlive) {
      return t('Your hero is dead');
    }

    return health === 100 ? t('Your hero is at full health') : null;
  };

  return (
    <ConsumeItemButton
      item={item}
      amount={Math.min(amount, 100 - health)}
      unavailableReason={getUnavailableReason()}
    />
  );
};

const RevivalPotionAction = ({ item }: HeroItemActionProps) => {
  const { t } = useTranslation();
  const { isHeroAlive } = useHero();

  return (
    <ConsumeItemButton
      item={item}
      amount={1}
      unavailableReason={isHeroAlive ? t('Your hero is alive') : null}
    />
  );
};

const LoyaltySealAction = ({ item, amount }: HeroItemActionProps) => {
  const { t } = useTranslation();
  const { hero } = useHero();
  const { playerVillages } = usePlayerVillageListing();
  const { tileId } = playerVillages.find(({ id }) => id === hero.villageId)!;
  const { loyalty } = useLoyalty(tileId);

  return (
    <ConsumeItemButton
      item={item}
      amount={Math.min(amount, 100 - loyalty)}
      unavailableReason={
        loyalty === 100 ? t('Village loyalty is at maximum.') : null
      }
    />
  );
};

const BookOfWisdomAction = ({ item }: HeroItemActionProps) => {
  const { t } = useTranslation();
  const { hero } = useHero();
  const { consumeItem, isPending } = useHeroItemActions();
  const [isConfirming, setIsConfirming] = useState(false);

  const hasSpentAttributePoints = Object.values(hero.selectableAttributes).some(
    (points) => points > 0,
  );

  return (
    <div className="flex max-w-28 shrink-0 flex-col items-center gap-1 text-center">
      <Button
        size="sm"
        disabled={isPending || !hasSpentAttributePoints}
        onClick={() => setIsConfirming(true)}
      >
        {t('Use')}
      </Button>
      {!hasSpentAttributePoints && (
        <Text
          variant="muted"
          className="text-xs leading-4"
        >
          {t('No ability points to reset')}
        </Text>
      )}
      <ConfirmationDialog
        open={isConfirming}
        title={t('Reset ability points?')}
        description={t(
          'All ability points your hero has spent will be returned, so you can distribute them again.',
        )}
        confirmLabel={t('Reset')}
        onConfirm={() => consumeItem({ item, amount: 1 })}
        onClose={() => setIsConfirming(false)}
      />
    </div>
  );
};

const ArtifactAction = ({ item }: HeroItemActionProps) => {
  const { t } = useTranslation();
  const { currentVillage } = useCurrentVillage();

  const requiredLevel = getRequiredTreasuryLevel(item);
  const treasury = currentVillage.buildingFields.find(
    ({ buildingId, level }) => {
      return buildingId === 'TREASURY' && level >= requiredLevel;
    },
  );

  if (!treasury) {
    return (
      <Text
        variant="muted"
        className="max-w-28 shrink-0 text-center text-xs leading-4"
      >
        {t('Requires Treasury level {{level}}', { level: requiredLevel })}
      </Text>
    );
  }

  return (
    <Link
      to={`../village/${treasury.id}?tab=artifacts`}
      relative="path"
      className={buttonVariants({ size: 'sm' })}
    >
      {t('BUILDINGS.TREASURY.NAME')}
    </Link>
  );
};

const actionByItemName: Partial<
  Record<HeroItem['name'], ComponentType<HeroItemActionProps>>
> = {
  HEALING_POTION: HealingPotionAction,
  REVIVAL_POTION: RevivalPotionAction,
  BOOK_OF_WISDOM: BookOfWisdomAction,
  EXPERIENCE_SCROLL: ConsumeItemButton,
  ADVENTURE_MAP: ConsumeItemButton,
  LOYALTY_SEAL: LoyaltySealAction,
};

const getActionComponent = ({ name, slot, category }: HeroItem) => {
  if (category === 'artifact') {
    return ArtifactAction;
  }

  return slot === 'non-equipable' ? actionByItemName[name] : EquipItemAction;
};

export const HeroItemAction = ({ item, amount }: HeroItemActionProps) => {
  const Action = getActionComponent(item);

  return Action ? (
    <Action
      item={item}
      amount={amount}
    />
  ) : null;
};
