import { z } from 'zod';
import { setTestBuildingLevel } from '@pillage-first/api/testing';
import { PLAYER_ID } from '@pillage-first/game-assets/player';
import { getItemByName } from '@pillage-first/game-assets/utils/items';
import type {
  ArtifactId,
  HeroItem,
} from '@pillage-first/types/models/hero-item';
import type { DbFacade } from '@pillage-first/utils/facades/database';
import { activateArtifact, placeArtifactInTreasury } from '../artifacts';
import {
  addHeroInventoryItem,
  getHeroIdByPlayerId,
  getHeroInventoryAmount,
} from '../hero';

export const TREASURY_FIELD_ID = 25;

export const getItemId = (name: HeroItem['name']) => getItemByName(name).id;

export const giveItem = (
  database: DbFacade,
  name: HeroItem['name'],
  amount = 1,
) => {
  addHeroInventoryItem(
    database,
    getHeroIdByPlayerId(database, PLAYER_ID),
    getItemId(name),
    amount,
  );
};

export const getOwnedAmount = (database: DbFacade, name: HeroItem['name']) => {
  return getHeroInventoryAmount(
    database,
    getHeroIdByPlayerId(database, PLAYER_ID),
    getItemId(name),
  );
};

export const getArtifactEffects = (database: DbFacade, tileId: number) => {
  return database.selectObjects({
    sql: `
      SELECT ei.effect, e.value, eti.type, e.source_specifier AS itemId
      FROM effects e
        JOIN effect_ids ei ON ei.id = e.effect_id
        JOIN effect_type_ids eti ON eti.id = e.type_id
        JOIN effect_source_ids esi ON esi.id = e.source_id
      WHERE e.tile_id = $tile_id AND esi.source = 'artifact'
      ORDER BY e.id;
    `,
    bind: { $tile_id: tileId },
    schema: z.strictObject({
      effect: z.string(),
      value: z.number(),
      type: z.string(),
      itemId: z.number(),
    }),
  });
};

export const setupActiveArtifact = (
  database: DbFacade,
  { id, tileId }: { id: number; tileId: number },
  name: ArtifactId,
  timestamp: number,
) => {
  setTestBuildingLevel(database, id, 'TREASURY', 20, TREASURY_FIELD_ID);
  giveItem(database, name);
  placeArtifactInTreasury(database, id, getItemId(name));
  activateArtifact(database, tileId, getItemId(name), timestamp);
};
