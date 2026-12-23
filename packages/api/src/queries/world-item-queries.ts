import { artifacts } from '@pillage-first/game-assets/items';

const artifactIds = artifacts.map((item) => item.id);

export const selectArtifactsAroundVillageQuery = `
  SELECT
    wi.item_id,
    t.x,
    t.y,
    vt.x AS vx,
    vt.y AS vy
  FROM
    world_items wi
      JOIN tiles t ON t.id = wi.tile_id
      JOIN villages v ON v.id = $village_id
      JOIN tiles vt ON vt.id = v.tile_id
  WHERE
    wi.item_id IN (${artifactIds.join(',')});
`;

export const selectWorldItemByTileIdQuery = `
  SELECT
    item_id AS itemId,
    amount
  FROM
    world_items
  WHERE
    tile_id = $tile_id
  LIMIT 1;
`;

export const deleteWorldItemsByTileIdQuery = `
  DELETE
  FROM
    world_items
  WHERE
    tile_id = $tile_id
  RETURNING
    item_id AS itemId,
    amount;
`;
