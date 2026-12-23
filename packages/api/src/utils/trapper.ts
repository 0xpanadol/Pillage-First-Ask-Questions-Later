import type { z } from 'zod';
import { calculateTrapperCapacity } from '@pillage-first/game-assets/utils/trapper';
import type { battleRescuedUnitSchema } from '@pillage-first/types/models/battle';
import {
  getTroopAmount,
  type TroopAmounts,
  troopEntries,
} from '@pillage-first/types/models/troop';
import { villageSchema } from '@pillage-first/types/models/village';
import type { DbFacade } from '@pillage-first/utils/facades/database';
import { calculateTrapEscapeCasualties } from '@pillage-first/utils/game/combat';
import { trapperCageStatsDtoSchema } from '../http/controllers/schemas/trapper-schemas';
import type { CreateEvents, ResolverResult } from '../http/events/resolver';
import {
  deletePrisonersQuery,
  deleteTrapperCagesQuery,
  insertTrappedTroopsQuery,
  selectCaptorVillageIdsQuery,
  selectPrisonersQuery,
  selectTrapperCageStatsQuery,
  upsertTrapperCagesQuery,
} from '../queries/trapper-queries';
import { getVillageBuildingLevel } from './buildings';
import { updateHeroAfterBattle } from './hero';
import { removeTroopWheatConsumption } from './reinforcements';
import { sendTroopsHome } from './troop-movements';
import { type Prisoners, prisonersRowSchema } from './zod/trapper-schemas';

type RescuedUnit = z.infer<typeof battleRescuedUnitSchema>;

export const getTrapperCageStats = (database: DbFacade, villageId: number) => {
  return database.selectObject({
    sql: selectTrapperCageStatsQuery,
    bind: { $village_id: villageId },
    schema: trapperCageStatsDtoSchema,
  })!;
};

const setTrapperCageAmount = (
  database: DbFacade,
  villageId: number,
  amount: number,
): void => {
  if (amount === 0) {
    database.exec({
      sql: deleteTrapperCagesQuery,
      bind: { $village_id: villageId },
    });
    return;
  }

  database.exec({
    sql: upsertTrapperCagesQuery,
    bind: { $village_id: villageId, $amount: amount },
  });
};

export const changeTrapperCageAmount = (
  database: DbFacade,
  villageId: number,
  difference: number,
): void => {
  const { total } = getTrapperCageStats(database, villageId);

  setTrapperCageAmount(database, villageId, total + difference);
};

// Cages without room in the Trapper are lost, unless they still hold somebody.
export const removeExcessTrapperCages = (
  database: DbFacade,
  villageId: number,
): void => {
  const { total, occupied } = getTrapperCageStats(database, villageId);
  const capacity = calculateTrapperCapacity(
    getVillageBuildingLevel(database, villageId, 'TRAPPER'),
  );

  setTrapperCageAmount(
    database,
    villageId,
    Math.max(occupied, Math.min(total, capacity)),
  );
};

export const trapTroops = (
  database: DbFacade,
  villageId: number,
  homeTileId: number,
  troops: TroopAmounts,
): void => {
  database.exec({
    sql: insertTrappedTroopsQuery,
    bind: {
      $village_id: villageId,
      $source_tile_id: homeTileId,
      $amounts: JSON.stringify(troops),
    },
  });
};

const getPrisoners = (database: DbFacade, villageId: number): Prisoners[] => {
  return database.selectObjects({
    sql: selectPrisonersQuery,
    bind: { $village_id: villageId },
    schema: prisonersRowSchema,
  });
};

const openCages = (
  database: DbFacade,
  { villageId, homeTileId }: Pick<Prisoners, 'villageId' | 'homeTileId'>,
): void => {
  database.exec({
    sql: deletePrisonersQuery,
    bind: { $village_id: villageId, $source_tile_id: homeTileId },
  });
};

// Prisoners are fed by their own village the entire time.
const sendPrisonersHome = (
  database: DbFacade,
  createEvents: CreateEvents,
  { tileId, homeVillageId, homeTileId }: Prisoners,
  troops: TroopAmounts,
  timestamp: number,
): void => {
  sendTroopsHome(
    database,
    createEvents,
    {
      type: 'troopMovementAttack',
      villageId: homeVillageId,
      originTileId: homeTileId,
      targetTileId: tileId,
      resolvesAt: timestamp,
    },
    troops,
  );
};

const getAffectedHomes = (prisoners: Prisoners[]): ResolverResult => {
  return {
    affectedVillageIds: prisoners.map(({ homeVillageId }) => homeVillageId),
    affectedTileIds: prisoners.map(({ homeTileId }) => homeTileId),
  };
};

// Cages are broken open by force, so they're lost and not everyone makes it out.
export const rescuePrisoners = (
  database: DbFacade,
  createEvents: CreateEvents,
  villageId: number,
  rescuerId: number | null,
  timestamp: number,
): ResolverResult & { rescuedUnits: RescuedUnit[]; cagesDestroyed: number } => {
  const prisoners = getPrisoners(database, villageId).filter(
    ({ homePlayerId }) => homePlayerId === rescuerId,
  );
  const rescuedUnits: RescuedUnit[] = [];
  let cagesDestroyed = 0;

  for (const group of prisoners) {
    const { homePlayerId, homeTileId, troops } = group;
    const survivors: TroopAmounts = {};
    const casualties: TroopAmounts = {};

    for (const [unitId, amountFreed] of troopEntries(troops)) {
      const amountDied = calculateTrapEscapeCasualties(amountFreed);

      rescuedUnits.push({
        playerId: homePlayerId,
        homeTileId,
        unitId,
        amountFreed,
        amountDied,
      });

      survivors[unitId] = amountFreed - amountDied;

      if (amountDied > 0) {
        casualties[unitId] = amountDied;
      }
    }

    cagesDestroyed += getTroopAmount(troops);

    openCages(database, group);
    removeTroopWheatConsumption(database, casualties, homeTileId, timestamp);
    sendPrisonersHome(database, createEvents, group, survivors, timestamp);
  }

  changeTrapperCageAmount(database, villageId, -cagesDestroyed);

  return { ...getAffectedHomes(prisoners), rescuedUnits, cagesDestroyed };
};

// Cages stay intact when their owner lets prisoners go.
export const releasePrisoners = (
  database: DbFacade,
  createEvents: CreateEvents,
  villageId: number,
  timestamp: number,
  homeVillageId?: number,
): ResolverResult => {
  const prisoners = getPrisoners(database, villageId).filter((group) => {
    return homeVillageId === undefined || group.homeVillageId === homeVillageId;
  });

  for (const group of prisoners) {
    openCages(database, group);
    sendPrisonersHome(database, createEvents, group, group.troops, timestamp);
  }

  removeExcessTrapperCages(database, villageId);

  return getAffectedHomes(prisoners);
};

// Players can give up on troops they won't be able to free.
export const disbandCaptives = (
  database: DbFacade,
  homeVillageId: number,
  captorVillageId: number,
  timestamp: number,
): ResolverResult => {
  const captives = getPrisoners(database, captorVillageId).filter((group) => {
    return group.homeVillageId === homeVillageId;
  });

  for (const group of captives) {
    const { homePlayerId, homeTileId, troops } = group;

    openCages(database, group);
    removeTroopWheatConsumption(database, troops, homeTileId, timestamp);

    if (troops.HERO !== undefined) {
      updateHeroAfterBattle(
        database,
        homePlayerId,
        { healthAfter: 0, experienceGained: 0 },
        timestamp,
      );
    }
  }

  removeExcessTrapperCages(database, captorVillageId);

  return getAffectedHomes(captives);
};

// Captives have nowhere to return to once their village is gone.
export const removeCaptivesOfVillage = (
  database: DbFacade,
  homeTileId: number,
): number[] => {
  const captorVillageIds = database.selectValues({
    sql: selectCaptorVillageIdsQuery,
    bind: { $source_tile_id: homeTileId },
    schema: villageSchema.shape.id,
  });

  for (const villageId of captorVillageIds) {
    openCages(database, { villageId, homeTileId });
    removeExcessTrapperCages(database, villageId);
  }

  return captorVillageIds;
};
