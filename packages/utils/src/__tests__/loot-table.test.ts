import { describe, expect, test, vi } from 'vitest';
import { silverItem } from '@pillage-first/game-assets/items';
import {
  defineLootTable,
  getLootTableDrops,
  rollLootTable,
} from '../loot-table';

const mockRandom = (rolls: number[]) => {
  const random = vi.spyOn(Math, 'random').mockReturnValue(0);

  for (const roll of rolls) {
    random.mockReturnValueOnce(roll);
  }

  return random;
};

describe(getLootTableDrops, () => {
  test('multiplies the chances of nested tables', () => {
    const drops = getLootTableDrops(
      defineLootTable([
        { percentage: 40, result: { itemId: 1, amount: 1 } },
        {
          percentage: 20,
          table: defineLootTable([
            { percentage: 25, result: { itemId: 2, amount: [3, 5] } },
            {
              percentage: 75,
              table: defineLootTable([
                { percentage: 10, result: { itemId: 3, amount: 1 } },
              ]),
            },
          ]),
        },
      ]),
    );

    expect(drops).toStrictEqual([
      { percentage: 40, result: { itemId: 1, amount: 1 } },
      { percentage: 5, result: { itemId: 2, amount: [3, 5] } },
      { percentage: 1.5, result: { itemId: 3, amount: 1 } },
    ]);
  });
});

describe(rollLootTable, () => {
  test('returns the result selected by the percentage roll', () => {
    using _random = mockRandom([0.3]);

    const result = rollLootTable(
      defineLootTable([
        { percentage: 25, result: { itemId: 1, amount: 1 } },
        { percentage: 50, result: { itemId: 2, amount: 1 } },
        { percentage: 25, result: { itemId: 3, amount: 1 } },
      ]),
    );

    expect(result).toStrictEqual({ itemId: 2, amount: 1 });
  });

  test('returns null when the roll lands outside the configured percentages', () => {
    using _random = mockRandom([0.9]);

    const result = rollLootTable(
      defineLootTable([
        { percentage: 25, result: { itemId: 1, amount: 1 } },
        { percentage: 25, result: { itemId: 2, amount: 1 } },
      ]),
    );

    expect(result).toBeNull();
  });

  test('supports nested loot tables', () => {
    using _random = mockRandom([0.6, 0.1]);

    const result = rollLootTable(
      defineLootTable([
        { percentage: 50, result: { itemId: 1, amount: 1 } },
        {
          percentage: 50,
          table: defineLootTable([
            { percentage: 25, result: { itemId: 2, amount: 1 } },
            { percentage: 75, result: { itemId: 3, amount: 1 } },
          ]),
        },
      ]),
    );

    expect(result).toStrictEqual({ itemId: 2, amount: 1 });
  });

  test('resolves item amount ranges to a concrete amount', () => {
    using _random = mockRandom([0.1, 0.5]);

    const result = rollLootTable(
      defineLootTable([
        {
          percentage: 100,
          result: {
            itemId: silverItem.id,
            amount: [10, 20] as const,
          },
        },
      ]),
    );

    expect(result).toStrictEqual({
      itemId: silverItem.id,
      amount: 15,
    });
  });

  test('resolves item amount ranges from nested loot tables', () => {
    using _random = mockRandom([0.6, 0.1, 0.999]);

    const result = rollLootTable(
      defineLootTable([
        { percentage: 50, result: { itemId: 1021, amount: 1 } },
        {
          percentage: 50,
          table: defineLootTable([
            {
              percentage: 100,
              result: {
                itemId: silverItem.id,
                amount: [10, 20] as const,
              },
            },
          ]),
        },
      ]),
    );

    expect(result).toStrictEqual({
      itemId: silverItem.id,
      amount: 20,
    });
  });
});
