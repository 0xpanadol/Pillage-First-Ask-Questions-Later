import {
  NPC_MAX_ALLIES_PER_ATTACK,
  NPC_MIN_ARMY_SIZE,
  npcAllyBehaviours,
  npcGiftShare,
  npcTroopShares,
} from '@pillage-first/game-assets/npc';
import { PLAYER_ID } from '@pillage-first/game-assets/player';
import type { Resources } from '@pillage-first/types/models/resource';
import { getTroopAmount } from '@pillage-first/types/models/troop';
import type { DbFacade } from '@pillage-first/utils/facades/database';
import { randomFloat } from '@pillage-first/utils/math';
import {
  randomArrayElement,
  randomWeightedArrayElement,
} from '@pillage-first/utils/random';
import type { CreateEvents, ResolverResult } from '../http/events/resolver';
import { selectAlliesToRecallQuery } from '../queries/npc-queries';
import {
  getMerchantAmount,
  getTotalResourceAmount,
  getVillageMerchantStats,
} from './marketplace';
import { getHomeTroops, isDefensiveUnit, pickTroops } from './npc-army';
import { getNpcNeighbours, type NpcNeighbour } from './npc-neighbours';
import { returnStationedTroops } from './reinforcements';
import { calculateResourceSiteResourcesAt } from './resource-site';
import { calculateMovementDuration } from './troop-movements';
import { moveTroopWheatConsumption } from './troop-upkeep';
import { allyToRecallRowSchema, type PlayerVillage } from './zod/npc-schemas';

const highestGiftChance = Math.max(
  ...[...npcAllyBehaviours.values()].map(({ giftChance }) => giftChance),
);

const pickAlly = (neighbours: NpcNeighbour[]): NpcNeighbour | undefined => {
  return randomWeightedArrayElement(
    neighbours.filter(({ reputationLevel }) => {
      return npcAllyBehaviours.has(reputationLevel);
    }),
    ({ reputationLevel, distance }) => {
      return npcAllyBehaviours.get(reputationLevel)!.weight / distance;
    },
  );
};

// Allies only set off if they can make it there before the attack does.
export const sendNpcReinforcements = (
  database: DbFacade,
  createEvents: CreateEvents,
  neighbours: NpcNeighbour[],
  target: PlayerVillage,
  startsAt: number,
  attackDuration: number,
): void => {
  const askedVillageIds = new Set<number>();

  for (let i = 0; i < NPC_MAX_ALLIES_PER_ATTACK; i += 1) {
    const ally = pickAlly(
      neighbours.filter(({ id, hasRallyPoint }) => {
        return hasRallyPoint && !askedVillageIds.has(id);
      }),
    );

    if (!ally) {
      return;
    }

    askedVillageIds.add(ally.id);

    const { reinforcementChance } = npcAllyBehaviours.get(
      ally.reputationLevel,
    )!;

    if (Math.random() >= reinforcementChance) {
      continue;
    }

    const troops = pickTroops(
      getHomeTroops(database, ally.tileId),
      isDefensiveUnit,
      npcTroopShares.reinforcement,
    );

    if (getTroopAmount(troops) < NPC_MIN_ARMY_SIZE) {
      continue;
    }

    const movement = {
      type: 'troopMovementReinforcements',
      villageId: ally.id,
      originTileId: ally.tileId,
      targetTileId: target.tileId,
      troops,
      startsAt,
    } as const;
    const duration = calculateMovementDuration(database, movement);

    if (duration < attackDuration) {
      createEvents<'troopMovementReinforcements'>(database, {
        ...movement,
        duration,
      });
    }
  }
};

export const recallNpcReinforcements = (
  database: DbFacade,
  createEvents: CreateEvents,
  timestamp: number,
): ResolverResult => {
  const allies = database.selectObjects({
    sql: selectAlliesToRecallQuery,
    bind: { $player_id: PLAYER_ID },
    schema: allyToRecallRowSchema,
  });

  for (const { hostTileId, homeTileId, troops } of allies) {
    returnStationedTroops(
      createEvents,
      database,
      hostTileId,
      homeTileId,
      troops,
      timestamp,
    );
    moveTroopWheatConsumption(
      database,
      troops,
      hostTileId,
      homeTileId,
      timestamp,
    );
  }

  return {
    affectedVillageIds: allies.map(({ hostVillageId }) => hostVillageId),
    affectedTileIds: allies.map(({ hostTileId }) => hostTileId),
  };
};

const pickGift = (
  database: DbFacade,
  { tileId }: NpcNeighbour,
  capacity: number,
  timestamp: number,
): Resources => {
  const { currentWood, currentClay, currentIron, currentWheat } =
    calculateResourceSiteResourcesAt(database, tileId, timestamp);
  const stock = currentWood + currentClay + currentIron + currentWheat;
  const share = Math.min(
    randomFloat(...npcGiftShare),
    stock > 0 ? capacity / stock : 0,
  );

  return {
    wood: Math.floor(currentWood * share),
    clay: Math.floor(currentClay * share),
    iron: Math.floor(currentIron * share),
    wheat: Math.floor(currentWheat * share),
  };
};

export const sendNpcGift = (
  database: DbFacade,
  createEvents: CreateEvents,
  playerVillages: PlayerVillage[],
  timestamp: number,
): PlayerVillage | null => {
  const roll = Math.random();

  // Most of the time nobody is generous enough, so there's no need to look.
  if (playerVillages.length === 0 || roll >= highestGiftChance) {
    return null;
  }

  const target = randomArrayElement(playerVillages);
  const ally = pickAlly(getNpcNeighbours(database, target));

  if (
    !ally ||
    roll >= npcAllyBehaviours.get(ally.reputationLevel)!.giftChance
  ) {
    return null;
  }

  const { merchant, marketplaceLevel, usedMerchantAmount } =
    getVillageMerchantStats(database, ally.id);
  const { merchantCapacity } = merchant;
  const resources = pickGift(
    database,
    ally,
    (marketplaceLevel - usedMerchantAmount) * merchantCapacity,
    timestamp,
  );

  // It's not worth sending a merchant that isn't fully loaded.
  if (getTotalResourceAmount(resources) < merchantCapacity) {
    return null;
  }

  createEvents<'resourceTransfer'>(database, {
    type: 'resourceTransfer',
    villageId: ally.id,
    originTileId: ally.tileId,
    targetTileId: target.tileId,
    targetVillageId: target.id,
    resources,
    merchantAmount: getMerchantAmount(resources, merchantCapacity),
    repeatRemaining: 0,
    repeatResources: resources,
    startsAt: timestamp,
  });

  return target;
};
