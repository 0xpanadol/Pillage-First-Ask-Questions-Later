import { describe, expect, test } from 'vitest';
import { getAdventureFinds } from '../adventure-finds';

describe(getAdventureFinds, () => {
  const finds = getAdventureFinds();

  test('covers everything a hero can find', () => {
    let total = 0;

    for (const { percentage } of finds) {
      total += percentage;
    }

    expect(total).toBeCloseTo(100);
  });

  test('lists the most likely finds first', () => {
    const percentages = finds.map(({ percentage }) => percentage);

    expect(percentages).toStrictEqual(percentages.toSorted((a, b) => b - a));
  });

  test('sums up equipment and artifacts by rarity, and silver by its amounts', () => {
    const getFinds = (category: string) => {
      return finds
        .filter(({ item }) => item.category === category)
        .map(({ item, minAmount, maxAmount }) => [
          item.rarity,
          minAmount,
          maxAmount,
        ]);
    };

    expect(getFinds('wearable')).toStrictEqual([
      ['common', 1, 1],
      ['uncommon', 1, 1],
      ['rare', 1, 1],
    ]);
    expect(getFinds('artifact')).toStrictEqual([
      ['common', 1, 1],
      ['uncommon', 1, 1],
      ['rare', 1, 1],
    ]);
    expect(getFinds('currency')).toStrictEqual([['common', 20, 150]]);
  });
});
