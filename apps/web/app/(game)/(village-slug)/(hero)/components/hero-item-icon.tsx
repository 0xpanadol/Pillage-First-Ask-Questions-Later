import type { IconBaseProps, IconType } from 'react-icons';
import {
  GiBirdCage,
  GiBoots,
  GiBroadsword,
  GiChestArmor,
  GiHealthPotion,
  GiHeartBottle,
  GiHorseHead,
  GiOpenTreasureChest,
  GiScrollUnfurled,
  GiShield,
  GiSpellBook,
  GiTreasureMap,
  GiTwoCoins,
  GiVikingHelmet,
  GiWaxSeal,
} from 'react-icons/gi';
import { PiPantsBold } from 'react-icons/pi';
import type {
  HeroItem,
  HeroItemSlot,
} from '@pillage-first/types/models/hero-item';

const iconBySlot = {
  head: GiVikingHelmet,
  torso: GiChestArmor,
  legs: PiPantsBold,
  boots: GiBoots,
  'right-hand': GiBroadsword,
  'left-hand': GiShield,
  horse: GiHorseHead,
  consumable: GiHealthPotion,
  'non-equipable': GiOpenTreasureChest,
} satisfies Record<HeroItemSlot, IconType>;

const iconByItemName: Partial<Record<HeroItem['name'], IconType>> = {
  HEALING_POTION: GiHealthPotion,
  REVIVAL_POTION: GiHeartBottle,
  BOOK_OF_WISDOM: GiSpellBook,
  EXPERIENCE_SCROLL: GiScrollUnfurled,
  ADVENTURE_MAP: GiTreasureMap,
  LOYALTY_SEAL: GiWaxSeal,
  ANIMAL_CAGE: GiBirdCage,
  SILVER: GiTwoCoins,
};

type HeroItemSlotIconProps = IconBaseProps & { slot: HeroItemSlot };

export const HeroItemSlotIcon = ({ slot, ...props }: HeroItemSlotIconProps) => {
  const SlotIcon = iconBySlot[slot];

  return <SlotIcon {...props} />;
};

type HeroItemIconProps = IconBaseProps & { item: HeroItem };

export const HeroItemIcon = ({ item, ...props }: HeroItemIconProps) => {
  const ItemIcon = iconByItemName[item.name] ?? iconBySlot[item.slot];

  return <ItemIcon {...props} />;
};
