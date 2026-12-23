import { describe, expect, test } from 'vitest';
import { items, itemsMap } from '../../items';
import {
  calculateHealthRegenerationInterval,
  calculateHeroAttributePoints,
  calculateHeroEquipmentBonuses,
  calculateHeroLevel,
  calculateHeroLevelExperience,
  calculateHeroRevivalCost,
  calculateHeroRevivalTime,
  getMountedArmySpeedBonus,
} from '../hero';
import { getItemByName } from '../items';

describe(calculateHeroEquipmentBonuses, () => {
  const equippedItems = items.filter(({ name }) => {
    return name === 'RARE_SWORD' || name === 'RARE_PLATE_BODY_ARMOR';
  });

  test('adds up bonuses of all items', () => {
    expect(
      calculateHeroEquipmentBonuses('romans', equippedItems),
    ).toStrictEqual({
      power: 900,
      speed: 0,
      damageReduction: 0,
      experienceModifier: 0,
      healthRegeneration: 0,
      returnSpeedBonus: 0,
      ownVillageSpeedBonus: 0,
      longDistanceSpeedBonus: 0,
      crannyReduction: 0,
    });
  });

  test('makes swords stronger in the hands of Spartans, but not their armor', () => {
    expect(calculateHeroEquipmentBonuses('spartans', equippedItems).power).toBe(
      1.5 * 450 + 450,
    );
  });

  test.each([
    ['gauls', 'COMMON_HORSE', 7 + 5],
    ['gauls', 'RARE_HORSE', 11 + 5],
    ['gauls', 'COMMON_BOOTS', 3],
    ['huns', 'COMMON_HORSE', 7],
  ] as const)('a hero of %s with %s is %i faster', (tribe, name, speed) => {
    const item = items.find((item) => item.name === name)!;

    expect(calculateHeroEquipmentBonuses(tribe, [item]).speed).toBe(speed);
  });
});

describe('items for travelling', () => {
  test.each([
    ['MAP', 'left-hand', 'returnSpeedBonus', [30, 40, 50]],
    ['PENNANT', 'left-hand', 'ownVillageSpeedBonus', [30, 40, 50]],
    ['THIEFS_POUCH', 'left-hand', 'crannyReduction', [10, 15, 20]],
    ['MARCHING_BOOTS', 'boots', 'longDistanceSpeedBonus', [25, 50, 75]],
  ] as const)('%s', (kind, slot, attribute, values) => {
    const itemsOfKind = (['COMMON', 'UNCOMMON', 'RARE'] as const).map(
      (rarity) => getItemByName(`${rarity}_${kind}`),
    );

    expect(itemsOfKind.map((item) => item.slot)).toStrictEqual([
      slot,
      slot,
      slot,
    ]);
    expect(
      itemsOfKind.map((item) => {
        return calculateHeroEquipmentBonuses('romans', [item])[attribute];
      }),
    ).toStrictEqual(values);
  });

  test('every item has an id of its own', () => {
    expect(itemsMap.size).toBe(items.length);
  });
});

describe(getMountedArmySpeedBonus, () => {
  test.each([
    ['huns', true, 3],
    ['huns', false, 0],
    ['gauls', true, 0],
  ] as const)('%s, on a horse: %s', (tribe, isHeroMounted, bonus) => {
    expect(getMountedArmySpeedBonus(tribe, isHeroMounted)).toBe(bonus);
  });
});

describe(calculateHeroAttributePoints, () => {
  test.each([
    [0, 4],
    [98, 396],
    [99, 400],
    [100, 400],
    [150, 400],
  ])('level %i has %i attribute points available', (level, points) => {
    expect(calculateHeroAttributePoints(level)).toBe(points);
  });
});

describe(calculateHeroLevelExperience, () => {
  test('is the least experience with which a hero has the level', () => {
    for (const level of [1, 2, 10, 50, 99]) {
      const experience = calculateHeroLevelExperience(level);

      expect(calculateHeroLevel(experience).level).toBe(level);
      expect(calculateHeroLevel(experience - 1).level).toBe(level - 1);
    }
  });

  test('starts at zero', () => {
    expect(calculateHeroLevelExperience(0)).toBe(0);
  });
});

describe(calculateHeroLevel, () => {
  test.each([
    [29, 58],
    [79, 29],
    [107, 57],
    [108, 58],
    [237, 58],
    [358, 29],
    [414, 57],
    [416, 58],
    [645, 58],
    [837, 29],
    [921, 57],
    [924, 58],
  ])('at %i XP progress is exactly %i%%', (xp, expected) => {
    expect(calculateHeroLevel(xp).percentToNextLevel).toBe(expected);
  });

  test('should return level 0 at 0 exp', () => {
    expect(calculateHeroLevel(0)).toStrictEqual({
      level: 0,
      currentLevelExp: 0,
      expToNextLevel: 50,
      percentToNextLevel: 0,
    });
  });

  test('should return level 1 at 50 exp', () => {
    expect(calculateHeroLevel(50)).toStrictEqual({
      level: 1,
      currentLevelExp: 50,
      expToNextLevel: 100,
      percentToNextLevel: 0,
    });
  });

  test('should return level 2 at 150 exp', () => {
    expect(calculateHeroLevel(150)).toStrictEqual({
      level: 2,
      currentLevelExp: 150,
      expToNextLevel: 150,
      percentToNextLevel: 0,
    });
  });

  test('should return level 3 at 300 exp', () => {
    expect(calculateHeroLevel(300)).toStrictEqual({
      level: 3,
      currentLevelExp: 300,
      expToNextLevel: 200,
      percentToNextLevel: 0,
    });
  });

  test('should return level 5 at 1000 exp', () => {
    expect(calculateHeroLevel(1000)).toStrictEqual({
      level: 5,
      currentLevelExp: 750,
      expToNextLevel: 50,
      percentToNextLevel: 83, // Math.floor(250 / 300 * 100)
    });
  });

  test('should return level 6 at 1050 exp', () => {
    expect(calculateHeroLevel(1050)).toStrictEqual({
      level: 6,
      currentLevelExp: 1050,
      expToNextLevel: 350,
      percentToNextLevel: 0,
    });
  });
});

describe(calculateHeroRevivalCost, () => {
  test('should calculate revival cost for romans at level 0', () => {
    const result = calculateHeroRevivalCost('romans', 0);

    expect(result).toStrictEqual([130, 115, 180, 75]);
  });

  test('should scale correctly for romans at level 1', () => {
    const result = calculateHeroRevivalCost('romans', 1);
    const expected = [270, 240, 375, 155];

    expect(result).toStrictEqual(expected);
  });

  test('should calculate correct cost for teutons at level 5', () => {
    const result = calculateHeroRevivalCost('teutons', 5);
    const expected = [1305, 940, 835, 545];

    expect(result).toStrictEqual(expected);
  });
});

describe(calculateHeroRevivalTime, () => {
  test('should calculate 30 minutes at level 1', () => {
    expect(calculateHeroRevivalTime(1)).toBe(30 * 60 * 1000);
  });

  test('should calculate 165 minutes at level 10', () => {
    expect(calculateHeroRevivalTime(10)).toBe(165 * 60 * 1000);
  });

  test('should cap at 6 hours (360 minutes)', () => {
    expect(calculateHeroRevivalTime(30)).toBe(360 * 60 * 1000);
    expect(calculateHeroRevivalTime(100)).toBe(360 * 60 * 1000);
  });
});

describe(calculateHealthRegenerationInterval, () => {
  const dayInMs = 24 * 60 * 60 * 1000;

  test('should return 0 when regeneration is 0', () => {
    expect(calculateHealthRegenerationInterval(0, 1)).toBe(0);
  });

  test('should return one hundredth of a day at 100 regeneration and speed 1', () => {
    expect(calculateHealthRegenerationInterval(100, 1)).toBe(dayInMs / 100);
  });

  test('should calculate duration correctly for 10 regeneration and speed 1', () => {
    expect(calculateHealthRegenerationInterval(10, 1)).toBe(dayInMs / 10);
  });

  test('should calculate duration correctly for 250 regeneration and speed 2', () => {
    expect(calculateHealthRegenerationInterval(250, 2)).toBe(dayInMs / 250 / 2);
  });

  test('should calculate duration correctly for 100 regeneration and speed 5', () => {
    expect(calculateHealthRegenerationInterval(100, 5)).toBe(dayInMs / 100 / 5);
  });
});
