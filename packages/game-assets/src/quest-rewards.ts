import type { HeroItem } from '@pillage-first/types/models/hero-item';

type HeroItemReward = [itemName: HeroItem['name'], amount: number];

// Keys are whatever the IDs of quests start with. Values are milestones that
// come with a hero item.
export const heroItemRewardsByQuestGroup = new Map<
  string,
  Map<number, HeroItemReward>
>([
  [
    'adventureCount',
    new Map<number, HeroItemReward>([
      [1, ['HEALING_POTION', 15]],
      [3, ['ANIMAL_CAGE', 3]],
      [5, ['SILVER', 50]],
      [10, ['EXPERIENCE_SCROLL', 5]],
      [15, ['REVIVAL_POTION', 1]],
      [20, ['COMMON_BOOTS', 1]],
      [30, ['BOOK_OF_WISDOM', 1]],
      [50, ['ADVENTURE_MAP', 3]],
      [75, ['UNCOMMON_HELMET', 1]],
      [100, ['SILVER', 500]],
      [125, ['HEALING_POTION', 100]],
      [150, ['ADVENTURE_MAP', 5]],
      [175, ['EXPERIENCE_SCROLL', 25]],
      [200, ['RARE_LEG_GUARDS', 1]],
      [250, ['SILVER', 1000]],
      [300, ['ADVENTURE_MAP', 10]],
      [350, ['HEALING_POTION', 200]],
      [400, ['RARE_BOOTS', 1]],
      [450, ['SILVER', 2000]],
      [500, ['RARE_HORSE', 1]],
    ]),
  ],
  [
    'killCount',
    new Map<number, HeroItemReward>([
      [10, ['HEALING_POTION', 5]],
      [100, ['EXPERIENCE_SCROLL', 2]],
      [500, ['SILVER', 50]],
      [1000, ['COMMON_SHIELD', 1]],
      [2000, ['REVIVAL_POTION', 2]],
      [5000, ['SILVER', 100]],
      [10_000, ['UNCOMMON_SWORD', 1]],
      [50_000, ['SILVER', 500]],
      [100_000, ['RARE_SHIELD', 1]],
      [300_000, ['SILVER', 1500]],
      [500_000, ['RARE_SWORD', 1]],
      [1_000_000, ['RARE_MAIL_BODY_ARMOR', 1]],
    ]),
  ],
  [
    'captureAnimalCountById',
    new Map<number, HeroItemReward>([
      [1, ['ANIMAL_CAGE', 1]],
      [3, ['ANIMAL_CAGE', 1]],
      [5, ['ANIMAL_CAGE', 2]],
      [10, ['ANIMAL_CAGE', 3]],
      [20, ['ANIMAL_CAGE', 5]],
      [50, ['ANIMAL_CAGE', 10]],
    ]),
  ],
  [
    'captureAnimalKindCount',
    new Map<number, HeroItemReward>([[10, ['UNCOMMON_HORSE', 1]]]),
  ],
  [
    'gatheredResourceCount',
    new Map<number, HeroItemReward>([
      [20, ['SILVER', 5]],
      [100, ['SILVER', 10]],
      [500, ['SILVER', 20]],
      [1000, ['SILVER', 30]],
      [5000, ['SILVER', 50]],
      [10_000, ['SILVER', 75]],
      [50_000, ['SILVER', 150]],
      [100_000, ['SILVER', 250]],
    ]),
  ],
  [
    'celebrationCount',
    new Map<number, HeroItemReward>([
      [1, ['LOYALTY_SEAL', 2]],
      [3, ['LOYALTY_SEAL', 3]],
      [5, ['LOYALTY_SEAL', 5]],
      [10, ['LOYALTY_SEAL', 5]],
      [15, ['LOYALTY_SEAL', 10]],
      [20, ['LOYALTY_SEAL', 10]],
      [30, ['LOYALTY_SEAL', 15]],
      [50, ['LOYALTY_SEAL', 20]],
      [75, ['LOYALTY_SEAL', 25]],
      [100, ['LOYALTY_SEAL', 30]],
    ]),
  ],
  [
    'oneOf-HEROS_MANSION',
    new Map<number, HeroItemReward>([
      [10, ['BOOK_OF_WISDOM', 1]],
      [15, ['ADVENTURE_MAP', 2]],
      [20, ['SILVER', 300]],
    ]),
  ],
]);
