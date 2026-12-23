import { z } from 'zod';
import type { TroopAmounts } from '@pillage-first/types/models/troop';
import {
  nullableVillageIdSchema,
  villageSchema,
} from '@pillage-first/types/models/village';
import type { DbFacade } from '@pillage-first/utils/facades/database';
import { getOasisSlotCount } from '@pillage-first/utils/game/oasis';
import { oasisReinforcementToReturnSchema } from '../http/controllers/schemas/oasis-schemas';
import type { CreateEvents } from '../http/events/resolver';
import {
  abandonOasisQuery,
  deleteOasisEffectsByTileIdQuery,
  deleteOasisEffectsQuery,
  insertOasisEffectsForVillageQuery,
  occupyOasisQuery,
  selectOasisOccupationContextQuery,
  selectOasisOccupationQuery,
  selectOasisReinforcementsToReturnQuery,
  updateOasisEffectsForVillageQuery,
} from '../queries/oasis-queries';
import { removeTileFromPlayerFarmLists } from './farm-lists';
import { returnStationedTroops } from './reinforcements';
import { updateResourceSiteResourcesAt } from './resource-site';
import { getVillagePlayerId, getVillageTileId } from './village';
import {
  type OasisOccupation,
  oasisOccupationRowSchema,
} from './zod/oasis-schemas';

type OccupyOasisForVillageResult = {
  previousOwnerVillageId: number | null;
};

const oasisOccupationContextSchema = z.strictObject({
  village_tile_id: villageSchema.shape.tileId,
  previous_owner_village_id: nullableVillageIdSchema,
  previous_owner_tile_id: villageSchema.shape.tileId.nullable(),
});

export const getOasisOccupation = (
  db: DbFacade,
  villageId: number,
): OasisOccupation => {
  return db.selectObject({
    sql: selectOasisOccupationQuery,
    bind: { $village_id: villageId },
    schema: oasisOccupationRowSchema,
  })!;
};

export const hasFreeOasisSlot = (db: DbFacade, villageId: number): boolean => {
  const { occupiedOases, herosMansionLevel } = getOasisOccupation(
    db,
    villageId,
  );

  return occupiedOases < getOasisSlotCount(herosMansionLevel);
};

export const updateOasisEffectsForVillage = (
  db: DbFacade,
  villageId: number,
): void => {
  db.exec({
    sql: updateOasisEffectsForVillageQuery,
    bind: {
      $village_id: villageId,
    },
  });
};

export const occupyOasisForVillage = (
  db: DbFacade,
  villageId: number,
  oasisTileId: number,
  timestamp: number,
): OccupyOasisForVillageResult => {
  const {
    village_tile_id: villageTileId,
    previous_owner_village_id: previousOwnerVillageId,
    previous_owner_tile_id: previousOwnerTileId,
  } = db.selectObject({
    sql: selectOasisOccupationContextQuery,
    bind: {
      $village_id: villageId,
      $oasis_tile_id: oasisTileId,
    },
    schema: oasisOccupationContextSchema,
  })!;

  if (previousOwnerVillageId === villageId) {
    return { previousOwnerVillageId };
  }

  if (previousOwnerVillageId !== null) {
    updateResourceSiteResourcesAt(db, previousOwnerTileId!, timestamp);

    db.exec({
      sql: deleteOasisEffectsByTileIdQuery,
      bind: {
        $tile_id: previousOwnerTileId,
        $source_specifier: oasisTileId,
      },
    });
  }

  updateResourceSiteResourcesAt(db, villageTileId, timestamp);

  db.exec({
    sql: insertOasisEffectsForVillageQuery,
    bind: {
      $village_tile_id: villageTileId,
      $oasis_tile_id: oasisTileId,
    },
  });

  db.exec({
    sql: occupyOasisQuery,
    bind: {
      $oasis_tile_id: oasisTileId,
      $village_id: villageId,
    },
  });

  db.exec({
    sql: "DELETE FROM events WHERE type = 'oasisRepopulation' AND meta ->> '$.oasisTileId' = $tile",
    bind: { $tile: oasisTileId },
  });

  db.exec({
    sql: 'DELETE FROM troops WHERE tile_id = $tile AND source_tile_id = $tile',
    bind: { $tile: oasisTileId },
  });

  // Players have no reason to raid what belongs to them.
  removeTileFromPlayerFarmLists(
    db,
    oasisTileId,
    getVillagePlayerId(db, villageId),
  );

  return { previousOwnerVillageId };
};

export const returnOasisReinforcements = (
  createEvents: CreateEvents,
  db: DbFacade,
  oasisId: number,
  owningVillageId: number,
  now: number,
) => {
  const troopsToReturn = db.selectObjects({
    sql: selectOasisReinforcementsToReturnQuery,
    bind: {
      $oasis_tile_id: oasisId,
      $village_id: owningVillageId,
    },
    schema: oasisReinforcementToReturnSchema,
  });

  const troopsBySourceTileId = new Map<number, TroopAmounts>();

  for (const troop of troopsToReturn) {
    if (troop.source_village_id === null) {
      throw new Error('Source village not found');
    }

    const troops: TroopAmounts =
      troopsBySourceTileId.get(troop.source_tile_id) ?? {};
    troops[troop.unit_id] = (troops[troop.unit_id] ?? 0) + troop.amount;
    troopsBySourceTileId.set(troop.source_tile_id, troops);
  }

  for (const [sourceTileId, troops] of troopsBySourceTileId) {
    returnStationedTroops(createEvents, db, oasisId, sourceTileId, troops, now);
  }
};

export const scheduleOasisRepopulation = (
  createEvents: CreateEvents,
  db: DbFacade,
  oasisTileId: number,
  startsAt: number,
  reason: 'clear' | 'abandonment',
): void => {
  const bind = { $tile: oasisTileId };

  const eligible = db.selectValue({
    sql: `
      SELECT EXISTS (
          SELECT 1 FROM oasis
          WHERE tile_id = $tile AND bonus > 0 AND village_id IS NULL
        )
        AND NOT EXISTS (SELECT 1 FROM troops WHERE tile_id = $tile AND source_tile_id = $tile)
        AND NOT EXISTS (
          SELECT 1 FROM events WHERE type = 'oasisRepopulation' AND meta ->> '$.oasisTileId' = $tile
        )
    `,
    bind,
    schema: z.number(),
  });

  if (!eligible) {
    return;
  }

  if (reason === 'clear') {
    db.exec({
      sql: `
        INSERT INTO oasis_clear_counts (tile_id, clear_count) VALUES ($tile, 1)
        ON CONFLICT(tile_id) DO UPDATE SET clear_count = clear_count + 1
      `,
      bind,
    });
  }

  createEvents<'oasisRepopulation'>(db, {
    type: 'oasisRepopulation',
    villageId: null,
    oasisTileId,
    startsAt,
  });
};

export const abandonOasisOfVillage = (
  createEvents: CreateEvents,
  db: DbFacade,
  villageId: number,
  oasisTileId: number,
  timestamp: number,
): void => {
  updateResourceSiteResourcesAt(db, getVillageTileId(db, villageId), timestamp);

  returnOasisReinforcements(
    createEvents,
    db,
    oasisTileId,
    villageId,
    timestamp,
  );

  db.exec({
    sql: deleteOasisEffectsQuery,
    bind: {
      $village_id: villageId,
      $source_specifier: oasisTileId,
    },
  });

  db.exec({
    sql: abandonOasisQuery,
    bind: {
      $oasis_tile_id: oasisTileId,
      $village_id: villageId,
    },
  });

  const abandonedRows = db.selectValue({
    sql: 'SELECT changes()',
    schema: z.number(),
  });

  if (abandonedRows) {
    scheduleOasisRepopulation(
      createEvents,
      db,
      oasisTileId,
      timestamp,
      'abandonment',
    );
  }
};
