import { z } from 'zod';
import { PLAYER_ID } from '@pillage-first/game-assets/player';
import {
  calculateHeroEquipmentBonuses,
  getMountedArmySpeedBonus,
} from '@pillage-first/game-assets/utils/hero';
import { getItemDefinition } from '@pillage-first/game-assets/utils/items';
import { heroLoadoutEntryDtoSchema } from '@pillage-first/types/dtos/hero';
import type {
  GameEvent,
  TroopMovementEventType,
} from '@pillage-first/types/models/game-event';
import { heroSchema } from '@pillage-first/types/models/hero';
import { tribeSchema } from '@pillage-first/types/models/tribe';
import type { TroopAmounts } from '@pillage-first/types/models/troop';
import type { DbFacade } from '@pillage-first/utils/facades/database';
import { calculateTravelDuration } from '@pillage-first/utils/game/troop-movement-duration';
import type {
  CreateEvents,
  EventCreationArgs,
  ResolverResult,
} from '../http/events/resolver';
import { selectTroopTravelDurationInputsQuery } from '../queries/effect-queries';
import { selectFriendlyMovementTargetQuery } from '../queries/troop-movement-queries';
import { getVillagePlayerId } from './village';
import { apiEffectsJsonSchema } from './zod/effect-schemas';
import { coercedBooleanSchema, numberSchema } from './zod/primitive-schemas';
import { troopTargetRowSchema } from './zod/troop-movement-schemas';

export const getFriendlyMovementTarget = (
  database: DbFacade,
  {
    villageId,
    targetTileId,
  }: Pick<
    EventCreationArgs<TroopMovementEventType>,
    'villageId' | 'targetTileId'
  >,
) => {
  return database.selectObject({
    sql: selectFriendlyMovementTargetQuery,
    bind: {
      $target_tile_id: targetTileId,
      $village_id: villageId,
      $player_id: getVillagePlayerId(database, villageId),
      $ally_player_id: PLAYER_ID,
    },
    schema: troopTargetRowSchema,
  });
};

export const getMovementDuration = (
  database: DbFacade,
  calculateDuration: () => number,
) => {
  const isInstantUnitTravelEnabled = database.selectValue({
    sql: 'SELECT is_instant_unit_travel_enabled FROM developer_settings',
    schema: coercedBooleanSchema,
  })!;

  if (isInstantUnitTravelEnabled) {
    return 0;
  }

  return calculateDuration();
};

const troopTravelDurationInputsRowSchema = z.strictObject({
  effects: apiEffectsJsonSchema,
  mapSize: numberSchema,
  heroSpeed: heroSchema.shape.stats.shape.speed,
  isHeroMounted: coercedBooleanSchema,
  equippedItemIds: z
    .string()
    .transform((value) => JSON.parse(value))
    .pipe(z.array(heroLoadoutEntryDtoSchema.shape.itemId)),
  heroTribe: tribeSchema,
  isBetweenOwnVillages: coercedBooleanSchema,
});

export const getTravelDuration = (
  database: DbFacade,
  event: EventCreationArgs<TroopMovementEventType>,
) => {
  const { type, villageId, targetTileId, originTileId, troops } = event;

  // Troops are as fast on their way home as they were when they left it.
  const isReturning = type === 'troopMovementReturn';

  const {
    effects,
    mapSize,
    heroSpeed,
    isHeroMounted,
    equippedItemIds,
    heroTribe,
    isBetweenOwnVillages,
  } = database.selectObject({
    sql: selectTroopTravelDurationInputsQuery,
    bind: {
      $village_id: villageId,
      $origin_tile_id: originTileId,
      $target_tile_id: targetTileId,
    },
    schema: troopTravelDurationInputsRowSchema,
  })!;

  const equipmentBonuses = calculateHeroEquipmentBonuses(
    heroTribe,
    equippedItemIds.map(getItemDefinition),
  );

  return calculateTravelDuration({
    targetTileId: isReturning ? originTileId : targetTileId,
    originTileId: isReturning ? targetTileId : originTileId,
    mapSize,
    troops,
    effects,
    isReturning,
    isBetweenOwnVillages,
    hero: {
      ...equipmentBonuses,
      speed: heroSpeed,
      mountedArmySpeedBonus: getMountedArmySpeedBonus(heroTribe, isHeroMounted),
    },
  });
};

export const calculateMovementDuration = (
  database: DbFacade,
  event: EventCreationArgs<TroopMovementEventType>,
) => {
  return Math.ceil(
    getMovementDuration(database, () => getTravelDuration(database, event)),
  );
};

export const sendTroopsHome = (
  database: DbFacade,
  createEvents: CreateEvents,
  {
    type,
    villageId,
    originTileId,
    targetTileId,
    resolvesAt,
  }: Pick<
    GameEvent<TroopMovementEventType>,
    'type' | 'villageId' | 'originTileId' | 'targetTileId' | 'resolvesAt'
  >,
  troops: TroopAmounts,
  {
    loot,
    capturedAnimals,
  }: Pick<GameEvent<'troopMovementReturn'>, 'loot' | 'capturedAnimals'> = {},
): void => {
  if (Object.keys(troops).length === 0) {
    return;
  }

  createEvents<'troopMovementReturn'>(database, {
    type: 'troopMovementReturn',
    originalMovementType: type,
    villageId,
    originTileId: targetTileId,
    targetTileId: originTileId,
    startsAt: resolvesAt,
    troops,
    loot,
    capturedAnimals,
  });
};

// The target can be destroyed or change owners before the troops arrive.
export const turnBackTroops = (
  database: DbFacade,
  createEvents: CreateEvents,
  event: GameEvent<TroopMovementEventType>,
): ResolverResult => {
  const { villageId, originTileId, targetTileId, troops } = event;

  sendTroopsHome(database, createEvents, event, troops);

  return {
    affectedVillageIds: [villageId],
    affectedTileIds: [originTileId, targetTileId],
  };
};
