import { z } from 'zod';
import { getItemDefinition } from '@pillage-first/game-assets/utils/items';
import { heroLoadoutEntryDtoSchema } from '@pillage-first/types/dtos/hero';
import type { HeroItem } from '@pillage-first/types/models/hero-item';
import type { HeroLoadoutSlot } from '@pillage-first/types/models/hero-loadout';
import type { DbFacade } from '@pillage-first/utils/facades/database';
import {
  addHeroAdventurePointsQuery,
  deleteEquippedHeroItemQuery,
  deletePendingHeroRevivalsQuery,
  reduceEquippedHeroItemQuery,
  resetHeroSelectableAttributesQuery,
  selectEquippedHeroItemQuery,
  selectHeroSpentAttributePointsQuery,
  selectIsHeroImprisonedQuery,
  selectIsHeroTravellingQuery,
  updateHeroHealthQuery,
  upsertEquippedHeroItemQuery,
} from '../queries/hero-queries';
import { materializeHeroAdventurePointsAt } from './adventures';
import {
  addHeroExperience,
  addHeroInventoryItem,
  getHeroHealthStateAt,
  getHeroIdByPlayerId,
  getHeroInventoryAmount,
  getHeroVillage,
  getNextHeroHealthRegenerationAt,
  removeHeroInventoryItem,
  reviveHero,
  updateHeroEquipmentBonuses,
  updateHeroResourceProductionEffects,
} from './hero';
import { adjustLoyalty, getLoyalty } from './loyalty';
import { updateResourceSiteResourcesAt } from './resource-site';
import { coercedBooleanSchema, numberSchema } from './zod/primitive-schemas';

const EXPERIENCE_PER_SCROLL = 10;

const equippedHeroItemRowSchema = z.strictObject({
  itemId: heroLoadoutEntryDtoSchema.shape.itemId,
  amount: heroLoadoutEntryDtoSchema.shape.amount,
});

type HeroItemUseArgs = {
  database: DbFacade;
  playerId: number;
  heroId: number;
  amount: number;
  timestamp: number;
};

// Applies the item and returns how many items were actually spent
type HeroItemEffect = (args: HeroItemUseArgs) => number;

const drinkHealingPotions: HeroItemEffect = ({
  database,
  heroId,
  amount,
  timestamp,
}) => {
  const { health, nextHealthRegenerationAt, interval } = getHeroHealthStateAt(
    database,
    heroId,
    timestamp,
  );

  if (health === 0) {
    throw new Error('Healing potions cannot be used on a dead hero');
  }

  if (health === 100) {
    throw new Error('Hero is already at full health');
  }

  const usedAmount = Math.min(amount, 100 - health);
  const nextHealth = health + usedAmount;

  database.exec({
    sql: updateHeroHealthQuery,
    bind: {
      $hero_id: heroId,
      $health: nextHealth,
      $next_health_regeneration_at: getNextHeroHealthRegenerationAt(
        nextHealth,
        nextHealthRegenerationAt,
        interval,
        timestamp,
      ),
    },
  });

  return usedAmount;
};

const drinkRevivalPotion: HeroItemEffect = ({
  database,
  playerId,
  heroId,
  timestamp,
}) => {
  const { health } = getHeroHealthStateAt(database, heroId, timestamp);

  if (health > 0) {
    throw new Error('Hero is already alive');
  }

  database.exec({
    sql: deletePendingHeroRevivalsQuery,
    bind: { $player_id: playerId },
  });

  reviveHero(database, playerId, timestamp);

  return 1;
};

const readBookOfWisdom: HeroItemEffect = ({
  database,
  playerId,
  heroId,
  timestamp,
}) => {
  const spentAttributePoints = database.selectValue({
    sql: selectHeroSpentAttributePointsQuery,
    bind: { $hero_id: heroId },
    schema: numberSchema,
  })!;

  if (spentAttributePoints === 0) {
    throw new Error('Hero has no attribute points to reset');
  }

  updateResourceSiteResourcesAt(
    database,
    getHeroVillage(database, playerId).tileId,
    timestamp,
  );

  database.exec({
    sql: resetHeroSelectableAttributesQuery,
    bind: { $hero_id: heroId },
  });

  database.exec({
    sql: 'UPDATE heroes SET attack_bonus = 0, defence_bonus = 0 WHERE id = $hero_id;',
    bind: { $hero_id: heroId },
  });

  updateHeroEquipmentBonuses(database, heroId);
  updateHeroResourceProductionEffects(database, playerId);

  return 1;
};

const readExperienceScrolls: HeroItemEffect = ({
  database,
  playerId,
  amount,
}) => {
  addHeroExperience(database, EXPERIENCE_PER_SCROLL * amount, playerId);

  return amount;
};

const readAdventureMaps: HeroItemEffect = ({
  database,
  heroId,
  amount,
  timestamp,
}) => {
  materializeHeroAdventurePointsAt(database, heroId, timestamp);

  database.exec({
    sql: addHeroAdventurePointsQuery,
    bind: { $hero_id: heroId, $amount: amount },
  });

  return amount;
};

const breakLoyaltySeals: HeroItemEffect = ({
  database,
  playerId,
  amount,
  timestamp,
}) => {
  const { tileId } = getHeroVillage(database, playerId);
  const { loyalty } = getLoyalty(database, tileId, timestamp);

  if (loyalty === 100) {
    throw new Error('Village loyalty is at maximum');
  }

  const usedAmount = Math.min(amount, 100 - loyalty);

  adjustLoyalty(database, tileId, usedAmount, timestamp);

  return usedAmount;
};

const heroItemEffects: Partial<Record<HeroItem['name'], HeroItemEffect>> = {
  HEALING_POTION: drinkHealingPotions,
  REVIVAL_POTION: drinkRevivalPotion,
  BOOK_OF_WISDOM: readBookOfWisdom,
  EXPERIENCE_SCROLL: readExperienceScrolls,
  ADVENTURE_MAP: readAdventureMaps,
  LOYALTY_SEAL: breakLoyaltySeals,
};

const assertEquipmentCanBeChanged = (
  database: DbFacade,
  playerId: number,
): void => {
  const isHeroImprisoned = database.selectValue({
    sql: selectIsHeroImprisonedQuery,
    bind: { $player_id: playerId },
    schema: coercedBooleanSchema,
  });

  if (isHeroImprisoned) {
    throw new Error('Equipment cannot be changed while hero is imprisoned');
  }

  const isHeroTravelling = database.selectValue({
    sql: selectIsHeroTravellingQuery,
    bind: { $player_id: playerId },
    schema: coercedBooleanSchema,
  });

  if (isHeroTravelling) {
    throw new Error('Equipment cannot be changed while hero is travelling');
  }
};

export const getEquippedHeroItem = (
  database: DbFacade,
  heroId: number,
  slot: HeroLoadoutSlot,
) => {
  return database.selectObject({
    sql: selectEquippedHeroItemQuery,
    bind: { $hero_id: heroId, $slot: slot },
    schema: equippedHeroItemRowSchema,
  });
};

export const equipItem = (
  database: DbFacade,
  playerId: number,
  itemId: HeroItem['id'],
  amount: number,
): void => {
  assertEquipmentCanBeChanged(database, playerId);

  const heroId = getHeroIdByPlayerId(database, playerId);

  // Throws if hero doesn't own enough items, so item definition always exists afterwards
  removeHeroInventoryItem(database, heroId, itemId, amount);

  const { slot, category } = getItemDefinition(itemId);

  if (slot === 'non-equipable') {
    throw new Error('Item cannot be equipped');
  }

  if (category === 'wearable' && amount > 1) {
    throw new Error('Only one item can be worn per equipment slot');
  }

  const equippedItem = getEquippedHeroItem(database, heroId, slot);
  const isAddingToStack =
    category === 'consumable' && equippedItem?.itemId === itemId;

  if (equippedItem && !isAddingToStack) {
    addHeroInventoryItem(
      database,
      heroId,
      equippedItem.itemId,
      equippedItem.amount,
    );
  }

  database.exec({
    sql: upsertEquippedHeroItemQuery,
    bind: {
      $hero_id: heroId,
      $slot: slot,
      $item_id: itemId,
      $amount: isAddingToStack ? equippedItem.amount + amount : amount,
    },
  });

  updateHeroEquipmentBonuses(database, heroId);
};

export const unequipItem = (
  database: DbFacade,
  playerId: number,
  slot: HeroLoadoutSlot,
): void => {
  assertEquipmentCanBeChanged(database, playerId);

  const heroId = getHeroIdByPlayerId(database, playerId);
  const equippedItem = getEquippedHeroItem(database, heroId, slot);

  if (!equippedItem) {
    return;
  }

  database.exec({
    sql: deleteEquippedHeroItemQuery,
    bind: { $hero_id: heroId, $slot: slot },
  });

  addHeroInventoryItem(
    database,
    heroId,
    equippedItem.itemId,
    equippedItem.amount,
  );

  updateHeroEquipmentBonuses(database, heroId);
};

export const spendEquippedItem = (
  database: DbFacade,
  heroId: number,
  slot: HeroLoadoutSlot,
  amount: number,
): void => {
  const equippedItem = getEquippedHeroItem(database, heroId, slot);

  if (!equippedItem || equippedItem.amount < amount) {
    throw new Error('Not enough items equipped');
  }

  if (equippedItem.amount === amount) {
    database.exec({
      sql: deleteEquippedHeroItemQuery,
      bind: { $hero_id: heroId, $slot: slot },
    });

    return;
  }

  database.exec({
    sql: reduceEquippedHeroItemQuery,
    bind: { $hero_id: heroId, $slot: slot, $amount: amount },
  });
};

export const consumeItem = (
  database: DbFacade,
  playerId: number,
  itemId: HeroItem['id'],
  amount: number,
  timestamp: number,
): void => {
  const heroId = getHeroIdByPlayerId(database, playerId);

  if (getHeroInventoryAmount(database, heroId, itemId) < amount) {
    throw new Error('Not enough items in inventory');
  }

  const applyItemEffect = heroItemEffects[getItemDefinition(itemId).name];

  if (!applyItemEffect) {
    throw new Error('Item cannot be used');
  }

  const usedAmount = applyItemEffect({
    database,
    playerId,
    heroId,
    amount,
    timestamp,
  });

  removeHeroInventoryItem(database, heroId, itemId, usedAmount);
};
