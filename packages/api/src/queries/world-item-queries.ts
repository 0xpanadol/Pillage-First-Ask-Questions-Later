export const insertWorldItemQuery = `
  INSERT INTO world_items (item_id, amount, tile_id)
  VALUES ($item_id, $amount, $tile_id);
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
