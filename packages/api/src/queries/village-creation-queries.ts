export const selectVillageFoundationQuery = `
  SELECT
    ti.tribe,
    rfc.resource_field_composition AS resourceFieldComposition
  FROM
    tiles t
      JOIN resource_field_composition_ids rfc
        ON rfc.id = t.resource_field_composition_id
      CROSS JOIN players p
      JOIN tribe_ids ti ON ti.id = p.tribe_id
  WHERE
    t.id = $tile_id
    AND p.id = $player_id;
`;

// Only villages of the player can be visited, so others don't need a slug.
export const insertVillageQuery = `
  INSERT INTO villages (name, slug, tile_id, player_id)
  VALUES (
    $name,
    CASE
      WHEN $has_slug THEN (
        -- Counting villages would repeat a slug once one of them is lost.
        SELECT 'v-' || (COALESCE(MAX(CAST(SUBSTR(slug, 3) AS INTEGER)), 0) + 1)
        FROM villages
        WHERE player_id = $player_id
      )
    END,
    $tile_id,
    $player_id
  )
  RETURNING id;
`;

export const insertGatherersHutExpeditionByVillageIdQuery = `
  INSERT INTO gatherers_hut_expeditions (village_id, completed)
  VALUES ($village_id, 0)
  ON CONFLICT(village_id) DO NOTHING;
`;

export const insertBuildingFieldsQuery = `
  INSERT INTO building_fields (village_id, field_id, building_id, level)
  SELECT
    $village_id,
    field.value ->> '$.fieldId',
    bi.id,
    field.value ->> '$.level'
  FROM
    json_each($building_fields) AS field
      JOIN building_ids bi ON bi.building = field.value ->> '$.buildingId';
`;

export const insertBuildingEffectsQuery = `
  INSERT INTO effects (
    effect_id,
    value,
    type_id,
    scope_id,
    source_id,
    tile_id,
    source_specifier
  )
  SELECT
    effect_ids.id,
    json_extract(effect.value, '$.value'),
    effect_type_ids.id,
    effect_scope_ids.id,
    effect_source_ids.id,
    (SELECT tile_id FROM villages WHERE id = $village_id),
    json_extract(effect.value, '$.sourceSpecifier')
  FROM
    json_each($effects) AS effect
    JOIN effect_ids
      ON effect_ids.effect = json_extract(effect.value, '$.effectId')
    JOIN effect_type_ids
      ON effect_type_ids.type = json_extract(effect.value, '$.type')
    JOIN effect_scope_ids
      ON effect_scope_ids.scope = 'village'
    JOIN effect_source_ids
      ON effect_source_ids.source = 'building';
`;

export const insertResourceSiteByTileIdQuery = `
  INSERT INTO
    resource_sites (tile_id, wood, clay, iron, wheat, updated_at)
  VALUES
    ($tile_id, 750, 750, 750, 750, $updatedAt)
  ON CONFLICT(tile_id) DO NOTHING;
`;

export const insertVillageQuestsQuery = `
  INSERT INTO quests (quest_id, completed_at, collected_at, village_id, player_id)
  SELECT
    quest.value ->> '$.id',
    quest.value ->> '$.completedAt',
    NULL,
    v.id,
    v.player_id
  FROM
    json_each($quests) AS quest
      JOIN villages v ON v.id = $village_id;
`;
