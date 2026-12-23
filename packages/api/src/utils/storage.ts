import type { VillageResourceDto } from '@pillage-first/types/dtos/village';
import {
  type Resources,
  resourceSchema,
} from '@pillage-first/types/models/resource';
import type { Village } from '@pillage-first/types/models/village';
import type { DbFacade } from '@pillage-first/utils/facades/database';
import { selectVillageStorageDeliveriesQuery } from '../queries/storage-queries';
import { calculateResourceSiteResourcesAt } from './resource-site';
import {
  getStorageBoundaryTime,
  getStorageDeliveries,
  type StorageDeliveryEvent,
} from './storage-projection';
import {
  baseEventRowSchema,
  mapEventRowToTypedEvent,
} from './zod/event-schemas';

export const calculateVillageStorageAt = (
  database: DbFacade,
  { id: villageId, tileId }: Pick<Village, 'id' | 'tileId'>,
  timestamp: number,
): VillageResourceDto[] => {
  const site = calculateResourceSiteResourcesAt(database, tileId, timestamp);

  const rows = database.selectObjects({
    sql: selectVillageStorageDeliveriesQuery,
    bind: { $village_id: villageId, $tile_id: tileId, $now: timestamp },
    schema: baseEventRowSchema,
  });

  const deliveries = getStorageDeliveries(
    rows.map(mapEventRowToTypedEvent) as StorageDeliveryEvent[],
  );

  const storedAmounts: Resources = {
    wood: site.currentWood,
    clay: site.currentClay,
    iron: site.currentIron,
    wheat: site.currentWheat,
  };

  const effectiveUpdates: Resources = {
    wood: site.lastEffectiveWoodUpdate,
    clay: site.lastEffectiveClayUpdate,
    iron: site.lastEffectiveIronUpdate,
    wheat: site.lastEffectiveWheatUpdate,
  };

  return resourceSchema.options.map((resource) => {
    const amount = storedAmounts[resource];
    const updatedAt = effectiveUpdates[resource];
    const capacity =
      resource === 'wheat' ? site.granaryCapacity : site.warehouseCapacity;
    const hourlyProduction = site.hourlyProduction[resource];
    const incoming = { gathering: 0, marketplace: 0, troops: 0 };

    for (const delivery of deliveries) {
      incoming[delivery.source] += delivery.resources[resource];
    }

    const boundary = getStorageBoundaryTime(
      resource,
      amount,
      capacity,
      hourlyProduction,
      deliveries,
      updatedAt,
    );

    return {
      resource,
      amount,
      updatedAt,
      capacity,
      hourlyProduction,
      incoming,
      fullAt: hourlyProduction >= 0 ? boundary : null,
      emptyAt: hourlyProduction < 0 ? boundary : null,
    };
  });
};
