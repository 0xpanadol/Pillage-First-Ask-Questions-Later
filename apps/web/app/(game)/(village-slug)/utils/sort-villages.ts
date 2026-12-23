import type { VillageSort } from '@pillage-first/types/models/preferences';
import type { Village } from '@pillage-first/types/models/village';

type SortableVillage = Pick<Village, 'id' | 'name'> & { population: number };

const byName = (a: SortableVillage, b: SortableVillage) => {
  return (
    a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }) ||
    a.id - b.id
  );
};

const comparators: Record<
  VillageSort,
  (a: SortableVillage, b: SortableVillage) => number
> = {
  alphabetic: byName,
  populationAsc: (a, b) => a.population - b.population || byName(a, b),
  populationDesc: (a, b) => b.population - a.population || byName(a, b),
};

export const sortVillages = <T extends SortableVillage>(
  villages: T[],
  villageSort: VillageSort,
): T[] => {
  return villages.toSorted(comparators[villageSort]);
};
