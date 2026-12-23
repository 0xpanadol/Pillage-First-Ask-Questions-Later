import type {
  VillageOverviewDto,
  VillageResourceDto,
} from '@pillage-first/types/dtos/village';
import type { Resource } from '@pillage-first/types/models/resource';
import { calculateCurrentAmount } from '@pillage-first/utils/game/calculate-current-resources';

export const getVillageResourceAt = (
  {
    amount,
    updatedAt,
    capacity,
    hourlyProduction,
    incoming,
    fullAt,
    emptyAt,
  }: VillageResourceDto,
  timestamp: number,
) => {
  const { currentAmount } = calculateCurrentAmount({
    lastKnownResourceAmount: amount,
    lastUpdatedAt: updatedAt,
    hourlyProduction,
    storageCapacity: capacity,
    timestamp,
  });
  const isDepleting = hourlyProduction < 0;

  return {
    amount: currentAmount,
    hourlyProduction,
    incomingAmount: incoming.gathering + incoming.marketplace + incoming.troops,
    percentage: capacity > 0 ? (currentAmount / capacity) * 100 : 0,
    isDepleting,
    isFull: !isDepleting && currentAmount >= capacity,
    isEmpty: isDepleting && currentAmount <= 0,
    limitAt: isDepleting ? emptyAt : fullAt,
  };
};

export const sumVillageResourcesAt = (
  villages: Pick<VillageOverviewDto, 'resources'>[],
  timestamp: number,
) => {
  const totals = new Map<
    Resource,
    { amount: number; hourlyProduction: number }
  >();

  for (const { resources } of villages) {
    for (const villageResource of resources) {
      const { amount, hourlyProduction } = getVillageResourceAt(
        villageResource,
        timestamp,
      );
      const total = totals.get(villageResource.resource);

      totals.set(villageResource.resource, {
        amount: (total?.amount ?? 0) + amount,
        hourlyProduction: (total?.hourlyProduction ?? 0) + hourlyProduction,
      });
    }
  }

  return Array.from(totals, ([resource, total]) => ({ resource, ...total }));
};
