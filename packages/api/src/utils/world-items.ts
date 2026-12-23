import type { z } from 'zod';
import { battleStolenItemSchema } from '@pillage-first/types/models/battle';
import type { DbFacade } from '@pillage-first/utils/facades/database';
import {
  deleteWorldItemsByTileIdQuery,
  selectWorldItemByTileIdQuery,
} from '../queries/world-item-queries';
import { addHeroInventoryItem } from './hero';

type LootableItem = z.infer<typeof battleStolenItemSchema>;

export const getWorldItemOnTile = (
  database: DbFacade,
  tileId: number,
): LootableItem | undefined => {
  return database.selectObject({
    sql: selectWorldItemByTileIdQuery,
    bind: { $tile_id: tileId },
    schema: battleStolenItemSchema,
  });
};

export const moveWorldItemsToHero = (
  database: DbFacade,
  tileId: number,
  heroId: number,
): LootableItem[] => {
  const items = database.selectObjects({
    sql: deleteWorldItemsByTileIdQuery,
    bind: { $tile_id: tileId },
    schema: battleStolenItemSchema,
  });

  for (const { itemId, amount } of items) {
    addHeroInventoryItem(database, heroId, itemId, amount);
  }

  return items;
};
