export const updateHeroVillageByCurrentVillageQuery = `
  UPDATE heroes
  SET village_id = $target_village_id
  WHERE
    player_id = (
      SELECT player_id
      FROM villages
      WHERE id = $current_village_id
    );
`;

export const selectHeroSpeedQuery = `
  SELECT speed
  FROM heroes
  LIMIT 1;
`;

export const selectHeroIdByPlayerIdQuery = `
  SELECT id
  FROM heroes
  WHERE player_id = $player_id;
`;

export const selectHeroVillageQuery = `
  SELECT
    v.id AS villageId,
    v.tile_id AS tileId,
    v.slug AS villageSlug
  FROM
    heroes h
      JOIN villages v ON v.id = h.village_id
  WHERE
    h.player_id = $player_id;
`;

export const selectIsHeroImprisonedQuery = `
  SELECT EXISTS (
    SELECT 1
    FROM
      heroes h
        JOIN villages v ON v.id = h.village_id
        JOIN trapped_troops tt ON tt.source_tile_id = v.tile_id
        JOIN unit_ids ui ON ui.id = tt.unit_id
    WHERE
      h.player_id = $player_id
      AND ui.unit = 'HERO'
  );
`;

export const selectIsHeroTravellingQuery = `
  SELECT EXISTS (
    SELECT 1
    FROM
      events e
        JOIN villages v ON v.id = e.village_id
    WHERE
      v.player_id = $player_id
      AND e.type LIKE 'troopMovement%'
      AND json_extract(e.meta, '$.troops.HERO') > 0
  );
`;

export const updateHeroHealthQuery = `
  UPDATE heroes
  SET
    health = $health,
    next_health_regeneration_at = $next_health_regeneration_at
  WHERE
    id = $hero_id;
`;

export const selectHeroSpentAttributePointsQuery = `
  SELECT attack_power + resource_production + attack_bonus + defence_bonus
  FROM
    hero_selectable_attributes
  WHERE
    hero_id = $hero_id;
`;

export const resetHeroSelectableAttributesQuery = `
  UPDATE hero_selectable_attributes
  SET
    attack_power = 0,
    resource_production = 0,
    attack_bonus = 0,
    defence_bonus = 0
  WHERE
    hero_id = $hero_id;
`;

export const addHeroAdventurePointsQuery = `
  UPDATE hero_adventures
  SET
    available = available + $amount
  WHERE
    hero_id = $hero_id;
`;

export const deletePendingHeroRevivalsQuery = `
  DELETE
  FROM
    events
  WHERE
    type = 'heroRevival'
    AND village_id IN (
      SELECT id
      FROM villages
      WHERE player_id = $player_id
    );
`;

export const selectEquippedHeroItemQuery = `
  SELECT
    item_id AS itemId,
    amount
  FROM
    hero_equipped_items
  WHERE
    hero_id = $hero_id
    AND slot = $slot;
`;

export const upsertEquippedHeroItemQuery = `
  INSERT INTO
    hero_equipped_items (hero_id, slot, item_id, amount)
  VALUES
    ($hero_id, $slot, $item_id, $amount)
  ON CONFLICT(hero_id, slot) DO UPDATE SET
    item_id = EXCLUDED.item_id,
    amount = EXCLUDED.amount;
`;

export const reduceEquippedHeroItemQuery = `
  UPDATE hero_equipped_items
  SET
    amount = amount - $amount
  WHERE
    hero_id = $hero_id
    AND slot = $slot;
`;

export const deleteEquippedHeroItemQuery = `
  DELETE
  FROM
    hero_equipped_items
  WHERE
    hero_id = $hero_id
    AND slot = $slot;
`;

export const selectHeroInventoryAmountByHeroIdAndItemIdQuery = `
  SELECT amount
  FROM
    hero_inventory
  WHERE
    hero_id = $hero_id
    AND item_id = $item_id;
`;

export const insertHeroItemIntoHeroInventoryQuery = `
  INSERT INTO
    hero_inventory (hero_id, item_id, amount)
  SELECT h.id, $item_id, $amount
  FROM
    heroes h
      JOIN villages v ON v.player_id = h.player_id
  WHERE
    v.id = $village_id
  ON CONFLICT(hero_id, item_id) DO UPDATE SET
    amount = amount + EXCLUDED.amount;
`;

export const insertHeroItemIntoHeroInventoryByHeroIdQuery = `
  INSERT INTO
    hero_inventory (hero_id, item_id, amount)
  VALUES
    ($hero_id, $item_id, $amount)
  ON CONFLICT(hero_id, item_id) DO UPDATE SET
    amount = amount + EXCLUDED.amount;
`;

export const deleteHeroInventoryItemByHeroIdAndItemIdQuery = `
  DELETE
  FROM
    hero_inventory
  WHERE
    hero_id = $hero_id
    AND item_id = $item_id;
`;

export const updateHeroInventoryItemAmountByHeroIdAndItemIdQuery = `
  UPDATE hero_inventory
  SET
    amount = amount - $amount
  WHERE
    hero_id = $hero_id
    AND item_id = $item_id;
`;
