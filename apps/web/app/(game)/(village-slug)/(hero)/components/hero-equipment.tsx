import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';
import { calculateHeroEquipmentBonuses } from '@pillage-first/game-assets/utils/hero';
import { getItemDefinition } from '@pillage-first/game-assets/utils/items';
import type { HeroLoadoutSlot } from '@pillage-first/types/models/hero-loadout';
import { formatNumber } from '@pillage-first/utils/format';
import {
  HeroItemIcon,
  HeroItemSlotIcon,
} from 'app/(game)/(village-slug)/(hero)/components/hero-item-icon';
import { HeroMovementStatus } from 'app/(game)/(village-slug)/(hero)/components/hero-movement-status';
import {
  ItemTooltip,
  itemRarityClassNames,
} from 'app/(game)/(village-slug)/(hero)/components/item-tooltip';
import { heroItemSlotLabels } from 'app/(game)/(village-slug)/(hero)/components/utils/hero-items';
import { useHeroItemActions } from 'app/(game)/(village-slug)/(hero)/hooks/use-hero-item-actions';
import { SectionContent } from 'app/(game)/(village-slug)/components/building-layout';
import { ErrorBag } from 'app/(game)/(village-slug)/components/error-bag';
import { useHero } from 'app/(game)/(village-slug)/hooks/use-hero';
import { useHeroLoadout } from 'app/(game)/(village-slug)/hooks/use-hero-loadout';
import { Text } from 'app/components/text';
import { Button } from 'app/components/ui/button';

const equipmentSlots: HeroLoadoutSlot[] = [
  'head',
  'torso',
  'legs',
  'boots',
  'right-hand',
  'left-hand',
  'horse',
  'consumable',
];

type EquipmentBonusProps = {
  label: string;
  value: string;
};

const EquipmentBonus = ({ label, value }: EquipmentBonusProps) => {
  return (
    <div className="flex flex-col">
      <Text className="text-xs font-medium text-muted-foreground uppercase">
        {label}
      </Text>
      <Text className="font-medium">{value}</Text>
    </div>
  );
};

export const HeroEquipment = () => {
  const { t } = useTranslation();
  const { isHeroUnreachable } = useHero();
  const { heroLoadout } = useHeroLoadout();
  const { unequipItem, isPending } = useHeroItemActions();

  const bonuses = calculateHeroEquipmentBonuses(
    heroLoadout.map(({ itemId }) => getItemDefinition(itemId)),
  );

  return (
    <>
      <SectionContent>
        <Text as="h3">{t('Equipment')}</Text>
        <ErrorBag
          errorBag={
            isHeroUnreachable
              ? [<HeroMovementStatus key="hero-movement" />]
              : []
          }
        />
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {equipmentSlots.map((slot) => {
            const equippedItem = heroLoadout.find(
              (loadoutItem) => loadoutItem.slot === slot,
            );
            const item =
              equippedItem === undefined
                ? null
                : getItemDefinition(equippedItem.itemId);

            return (
              <li
                key={slot}
                className="flex min-h-16 items-center gap-3 rounded-md border border-border p-2"
              >
                {item === null ? (
                  <HeroItemSlotIcon
                    slot={slot}
                    className="size-8 shrink-0 text-muted-foreground opacity-40"
                  />
                ) : (
                  <HeroItemIcon
                    item={item}
                    className={clsx(
                      'size-8 shrink-0',
                      itemRarityClassNames[item.rarity],
                    )}
                  />
                )}
                <div className="flex min-w-0 flex-1 flex-col">
                  <Text className="text-xs font-medium text-muted-foreground uppercase">
                    {t(heroItemSlotLabels[slot])}
                  </Text>
                  {item === null ? (
                    <Text variant="muted">{t('Empty')}</Text>
                  ) : (
                    <ItemTooltip item={item}>
                      <span className="font-medium">
                        {equippedItem!.amount > 1 &&
                          `${formatNumber(equippedItem!.amount)}x `}
                        {t(`ITEMS.${item.name}.NAME`, {
                          count: equippedItem!.amount,
                        })}
                      </span>
                    </ItemTooltip>
                  )}
                </div>
                {item !== null && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={isPending || isHeroUnreachable}
                    onClick={() => unequipItem(slot)}
                  >
                    {t('Unequip')}
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      </SectionContent>
      <SectionContent>
        <Text as="h3">{t('Equipment bonuses')}</Text>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          <EquipmentBonus
            label={t('Strength')}
            value={`+${formatNumber(bonuses.power)}`}
          />
          <EquipmentBonus
            label={t('Speed')}
            value={`+${bonuses.speed} ${t('fields per hour')}`}
          />
          <EquipmentBonus
            label={t('Damage reduction')}
            value={`${bonuses.damageReduction} / ${t('battle')}`}
          />
          <EquipmentBonus
            label={t('Experience modifier')}
            value={`+${bonuses.experienceModifier}%`}
          />
          <EquipmentBonus
            label={t('Health regeneration')}
            value={`+${bonuses.healthRegeneration}% / ${t('day')}`}
          />
        </div>
      </SectionContent>
    </>
  );
};
