import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';
import { calculateHeroEquipmentBonuses } from '@pillage-first/game-assets/utils/hero';
import { getItemDefinition } from '@pillage-first/game-assets/utils/items';
import type { HeroBonusAttribute } from '@pillage-first/types/models/hero-item';
import type { HeroLoadoutSlot } from '@pillage-first/types/models/hero-loadout';
import { formatNumber } from '@pillage-first/utils/format';
import {
  HeroItemIcon,
  HeroItemSlotIcon,
} from 'app/(game)/(village-slug)/(hero)/components/hero-item-icon';
import { HeroMovementStatus } from 'app/(game)/(village-slug)/(hero)/components/hero-movement-status';
import { HeroStat } from 'app/(game)/(village-slug)/(hero)/components/hero-stat';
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
import { useTribe } from 'app/(game)/(village-slug)/hooks/use-tribe';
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

// Only very few items come with these, so they aren't displayed without them.
//
// t('Speed on the way home')
// t('Speed between your villages')
// t('Speed after 20 fields')
// t('Loot found in crannies')
const travelBonusLabels = new Map<HeroBonusAttribute, string>([
  ['returnSpeedBonus', 'Speed on the way home'],
  ['ownVillageSpeedBonus', 'Speed between your villages'],
  ['longDistanceSpeedBonus', 'Speed after 20 fields'],
  ['crannyReduction', 'Loot found in crannies'],
]);

export const HeroEquipment = () => {
  const { t } = useTranslation();
  const tribe = useTribe();
  const { isHeroUnreachable } = useHero();
  const { heroLoadout } = useHeroLoadout();
  const { unequipItem, isPending } = useHeroItemActions();

  const bonuses = calculateHeroEquipmentBonuses(
    tribe,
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
          <HeroStat label={t('Strength')}>
            {`+${formatNumber(bonuses.power)}`}
          </HeroStat>
          <HeroStat label={t('Speed')}>
            {`+${bonuses.speed} ${t('fields per hour')}`}
          </HeroStat>
          <HeroStat label={t('Damage reduction')}>
            {`${bonuses.damageReduction} / ${t('battle')}`}
          </HeroStat>
          <HeroStat label={t('Experience modifier')}>
            {`+${bonuses.experienceModifier}%`}
          </HeroStat>
          <HeroStat label={t('Health regeneration')}>
            {`+${bonuses.healthRegeneration}% / ${t('day')}`}
          </HeroStat>
          {[...travelBonusLabels].map(([attribute, label]) =>
            bonuses[attribute] === 0 ? null : (
              <HeroStat
                key={attribute}
                label={t(label)}
              >
                {`+${bonuses[attribute]}%`}
              </HeroStat>
            ),
          )}
        </div>
      </SectionContent>
    </>
  );
};
