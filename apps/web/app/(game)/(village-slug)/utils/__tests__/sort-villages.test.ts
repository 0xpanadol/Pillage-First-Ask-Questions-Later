import { describe, expect, test } from 'vitest';
import { sortVillages } from '../sort-villages';

const villages = [
  { id: 1, name: 'beta', population: 20 },
  { id: 2, name: 'Alpha', population: 20 },
  { id: 4, name: 'Gamma', population: 10 },
  { id: 3, name: 'Gamma', population: 30 },
];

describe(sortVillages, () => {
  test.each([
    { villageSort: 'alphabetic', ids: [2, 1, 3, 4] },
    { villageSort: 'populationAsc', ids: [4, 2, 1, 3] },
    { villageSort: 'populationDesc', ids: [3, 2, 1, 4] },
  ] as const)('sorts by $villageSort', ({ villageSort, ids }) => {
    expect(sortVillages(villages, villageSort).map(({ id }) => id)).toEqual(
      ids,
    );
  });
});
