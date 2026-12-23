import { clsx } from 'clsx';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FaStar } from 'react-icons/fa6';
import { GiFist, GiShield } from 'react-icons/gi';
import { items } from '@pillage-first/game-assets/items';
import { calculateHeroEquipmentBonuses } from '@pillage-first/game-assets/utils/hero';
import type { HeroItem } from '@pillage-first/types/models/hero-item';
import type { Tribe } from '@pillage-first/types/models/tribe';
import { HeroItemSlotIcon } from 'app/(game)/(village-slug)/(hero)/components/hero-item-icon';
import { itemRarityClassNames } from 'app/(game)/(village-slug)/(hero)/components/item-tooltip';
import { heroItemSlotLabels } from 'app/(game)/(village-slug)/(hero)/components/utils/hero-items';
import { Button } from 'app/components/ui/button';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from 'app/components/ui/popover';
import type { CombatSimulatorHeroItemSlot } from '../utils/combat-simulator-form';

type HeroItemBonusesProps = {
  tribe: Tribe;
  item: HeroItem;
};

const HeroItemBonuses = ({ tribe, item }: HeroItemBonusesProps) => {
  const { power, damageReduction, experienceModifier } =
    calculateHeroEquipmentBonuses(tribe, [item]);

  return (
    <span className="ml-auto flex shrink-0 items-center gap-2 text-muted-foreground text-xs">
      {power > 0 && (
        <span className="inline-flex items-center gap-1">
          <GiFist className="size-3.5" />+{power}
        </span>
      )}
      {damageReduction > 0 && (
        <span className="inline-flex items-center gap-1">
          <GiShield className="size-3.5" />-{damageReduction}
        </span>
      )}
      {experienceModifier > 0 && (
        <span className="inline-flex items-center gap-1">
          <FaStar className="size-3" />+{experienceModifier}%
        </span>
      )}
    </span>
  );
};

type CombatSimulatorHeroItemSelectProps = {
  tribe: Tribe;
  slot: CombatSimulatorHeroItemSlot;
  selectedItemId?: HeroItem['id'];
  onItemChange: (itemId?: HeroItem['id']) => void;
};

export const CombatSimulatorHeroItemSelect = ({
  tribe,
  slot,
  selectedItemId,
  onItemChange,
}: CombatSimulatorHeroItemSelectProps) => {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const slotItems = items.filter(
    (item) => item.category === 'wearable' && item.slot === slot,
  );
  const selectedItem = slotItems.find(({ id }) => id === selectedItemId);
  const slotLabel = t(heroItemSlotLabels[slot]);
  const selectedItemName = selectedItem
    ? t(`ITEMS.${selectedItem.name}.NAME`)
    : t('No item');

  const selectItem = (itemId?: HeroItem['id']) => {
    onItemChange(itemId);
    setIsOpen(false);
  };

  return (
    <Popover
      open={isOpen}
      onOpenChange={setIsOpen}
    >
      <PopoverTrigger
        render={
          <Button
            aria-label={`${slotLabel}: ${selectedItemName}`}
            className={clsx(!selectedItem && 'text-muted-foreground')}
            data-tooltip-content={selectedItem ? selectedItemName : slotLabel}
            data-tooltip-id="general-tooltip"
            size="icon"
            variant={selectedItem ? 'default' : 'outline'}
          >
            <HeroItemSlotIcon
              className="size-5"
              slot={slot}
            />
          </Button>
        }
      />
      <PopoverContent
        align="end"
        aria-label={slotLabel}
        className="flex max-h-80 w-72 flex-col gap-1 overflow-y-auto p-2"
        initialFocus={false}
      >
        <span className="px-1 font-medium text-sm">{slotLabel}</span>
        <Button
          aria-pressed={!selectedItem}
          className={clsx('justify-start px-2', !selectedItem && 'bg-accent')}
          variant="ghost"
          onClick={() => selectItem()}
        >
          {t('No item')}
        </Button>
        {slotItems.map((item) => {
          const isSelected = item === selectedItem;

          return (
            <Button
              key={item.id}
              aria-pressed={isSelected}
              className={clsx('justify-start px-2', isSelected && 'bg-accent')}
              variant="ghost"
              onClick={() => selectItem(item.id)}
            >
              <span
                className={clsx('truncate', itemRarityClassNames[item.rarity])}
              >
                {t(`ITEMS.${item.name}.NAME`)}
              </span>
              <HeroItemBonuses
                item={item}
                tribe={tribe}
              />
            </Button>
          );
        })}
      </PopoverContent>
    </Popover>
  );
};
