import {
  BREWERY_CELEBRATION_COST,
  BREWS,
  calculateBreweryCelebrationDuration,
} from '@pillage-first/game-assets/utils/brewery';
import {
  type PlayerBreweryDto,
  playerBreweryDtoSchema,
} from '@pillage-first/types/dtos/brewery';
import {
  type Brew,
  type BreweryCelebration,
  breweryCelebrationSchema,
} from '@pillage-first/types/models/celebration';
import type { CombatInput } from '@pillage-first/types/models/combat';
import type { DbFacade } from '@pillage-first/utils/facades/database';
import {
  selectBreweryCelebrationQuery,
  selectPlayerBreweryLevelQuery,
  upsertBreweryCelebrationQuery,
} from '../queries/brewery-queries';
import { requireVillageBuildingLevel } from './buildings';
import { getCelebrationSettings } from './celebration';
import { payResourceSiteCostAt } from './resource-site';
import { getVillagePlayerId, getVillageTileId } from './village';

const getBreweryCelebration = (
  database: DbFacade,
  playerId: number,
  timestamp: number,
): BreweryCelebration | null => {
  return (
    database.selectObject({
      sql: selectBreweryCelebrationQuery,
      bind: { $player_id: playerId, $timestamp: timestamp },
      schema: breweryCelebrationSchema,
    }) ?? null
  );
};

const getPlayerBreweryLevel = (
  database: DbFacade,
  playerId: number,
): number => {
  return database.selectValue({
    sql: selectPlayerBreweryLevelQuery,
    bind: { $player_id: playerId },
    schema: playerBreweryDtoSchema.shape.level,
  })!;
};

export const getPlayerBrewery = (
  database: DbFacade,
  playerId: number,
  timestamp: number,
): PlayerBreweryDto => {
  return {
    level: getPlayerBreweryLevel(database, playerId),
    celebration: getBreweryCelebration(database, playerId, timestamp),
  };
};

// Without a Brewery there's nothing left to drink, so the celebrating army
// neither fights harder nor aims worse.
export const getActiveBrewery = (
  database: DbFacade,
  playerId: number,
  timestamp: number,
): CombatInput['attacker']['village']['brewery'] => {
  const celebration = getBreweryCelebration(database, playerId, timestamp);

  if (celebration === null) {
    return null;
  }

  const level = getPlayerBreweryLevel(database, playerId);

  return level === 0 ? null : { brew: celebration.brew, level };
};

// Administrators don't sober up until the celebration is over.
export const getAdministratorEffectiveness = (
  database: DbFacade,
  playerId: number,
  timestamp: number,
): number => {
  const celebration = getBreweryCelebration(database, playerId, timestamp);

  return celebration === null
    ? 1
    : BREWS[celebration.brew].administratorEffectiveness;
};

export const startBreweryCelebration = (
  database: DbFacade,
  playerId: number,
  villageId: number,
  brew: Brew,
  timestamp: number,
): void => {
  if (getVillagePlayerId(database, villageId) !== playerId) {
    throw new Error('Village does not belong to player');
  }

  requireVillageBuildingLevel(
    database,
    villageId,
    'BREWERY',
    'Brewery is required',
  );

  const { speed, isFree, isInstant } = getCelebrationSettings(database);

  // A celebration without a cooldown can be replaced, but still has to last for
  // its brew to have an effect.
  if (
    !isInstant &&
    getBreweryCelebration(database, playerId, timestamp) !== null
  ) {
    throw new Error('Another Brewery celebration is still going on');
  }

  if (!isFree) {
    payResourceSiteCostAt(
      database,
      getVillageTileId(database, villageId),
      timestamp,
      BREWERY_CELEBRATION_COST,
    );
  }

  database.exec({
    sql: upsertBreweryCelebrationQuery,
    bind: {
      $player_id: playerId,
      $brew: brew,
      $ends_at: timestamp + calculateBreweryCelebrationDuration(speed),
    },
  });
};
