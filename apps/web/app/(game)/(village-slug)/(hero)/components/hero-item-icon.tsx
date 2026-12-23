import type { IconBaseProps, IconType } from 'react-icons';
import { FaMap } from 'react-icons/fa6';
import {
  GiBirdCage,
  GiBoots,
  GiBroadsword,
  GiChestArmor,
  GiFlyingFlag,
  GiHealthPotion,
  GiHeartBottle,
  GiHorseHead,
  GiOpenTreasureChest,
  GiScrollUnfurled,
  GiShield,
  GiSpellBook,
  GiSwapBag,
  GiTreasureMap,
  GiTwoCoins,
  GiVikingHelmet,
  GiWalkingBoot,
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
  COMMON_MAP: FaMap,
  UNCOMMON_MAP: FaMap,
  RARE_MAP: FaMap,
  COMMON_PENNANT: GiFlyingFlag,
  UNCOMMON_PENNANT: GiFlyingFlag,
  RARE_PENNANT: GiFlyingFlag,
  COMMON_THIEFS_POUCH: GiSwapBag,
  UNCOMMON_THIEFS_POUCH: GiSwapBag,
  RARE_THIEFS_POUCH: GiSwapBag,
  COMMON_MARCHING_BOOTS: GiWalkingBoot,
  UNCOMMON_MARCHING_BOOTS: GiWalkingBoot,
  RARE_MARCHING_BOOTS: GiWalkingBoot,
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
