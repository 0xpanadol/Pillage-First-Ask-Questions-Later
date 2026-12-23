import type { ResourceFieldComposition } from '@pillage-first/types/models/resource-field-composition';

type ResourceFieldCompositionAmount = readonly [
  resourceFieldComposition: ResourceFieldComposition,
  amount: number,
];

// Changing the order or the odds changes the map of every new game world with an already known seed.
export const resourceFieldCompositionOdds: readonly ResourceFieldCompositionAmount[] =
  [
    ['00018', 1],
    ['11115', 1],
    ['3339', 2],
    ['4437', 3],
    ['4347', 3],
    ['3447', 3],
    ['3456', 8],
    ['4356', 8],
    ['3546', 8],
    ['4536', 8],
    ['5346', 8],
    ['5436', 8],
    ['4446', 29],
  ];

// Every game world has at least this many croppers next to three oases with a 50% wheat bonus.
export const guaranteedCroppers: readonly ResourceFieldCompositionAmount[] = [
  ['00018', 4],
  ['11115', 12],
  ['3339', 20],
];
