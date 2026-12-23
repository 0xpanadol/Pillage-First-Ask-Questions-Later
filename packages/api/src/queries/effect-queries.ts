// Keep tile lookups and nonlocal scope lookups separate so each can use its
// own index. IS NOT also includes nonlocal effects with a NULL tile.
// Keep this predicate identical to the partial index definition.
const villageTile = '(SELECT tile_id FROM villages WHERE id = $village_id)';

const effectAttributes = `
    JOIN effect_type_ids et ON et.id = e.type_id
    JOIN effect_scope_ids es ON es.id = e.scope_id
    JOIN effect_source_ids eso ON eso.id = e.source_id
`;

const effectLookup = `
  FROM relevant_effects e
    CROSS JOIN (SELECT id, effect AS effect_name FROM effect_ids) ei ON ei.id = e.effect_id
    ${effectAttributes}
`;

// Return one JSON value to avoid reading every field of every row across WASM.
const effectJson = `
  SELECT json_group_array(json_object(
    'id', effect_name,
    'value', e.value,
    'type', et.type,
    'scope', es.scope,
    'source', eso.source,
    'tileId', e.tile_id,
    'sourceSpecifier', e.source_specifier
  ))
`;

export const selectAllRelevantEffectsQuery = `
  WITH relevant_effects AS (
    SELECT * FROM effects WHERE tile_id = $tile_id
    UNION ALL
    SELECT * FROM effects
    WHERE scope_id IN (1, 3) AND tile_id IS NOT $tile_id
  )
  ${effectJson}
  ${effectLookup};
`;

export const selectResourceSiteResourcesRelevantEffectsByTileIdQuery = `
  WITH resource_effect_ids AS MATERIALIZED (
    SELECT id FROM effect_ids WHERE effect IN (
      'warehouseCapacity', 'granaryCapacity', 'woodProduction', 'clayProduction',
      'ironProduction', 'wheatProduction', 'unitWheatConsumption'
    )
  ), relevant_effects AS (
    SELECT * FROM effects
    WHERE tile_id = $tile_id AND effect_id IN (SELECT id FROM resource_effect_ids)
    UNION ALL
    SELECT * FROM effects
    WHERE scope_id IN (1, 3) AND tile_id IS NOT $tile_id
      AND effect_id IN (SELECT id FROM resource_effect_ids)
  )
  -- Keep the order aligned with resourceEffectsJsonSchema.
  SELECT json_group_array(json_array(
    effect_name, e.value, et.type, es.scope, eso.source, e.tile_id, e.source_specifier
  ))
  ${effectLookup};
`;

export const selectAllRelevantEffectsByIdQuery = `
  WITH relevant_effects AS (
    SELECT * FROM effects
    WHERE tile_id = ${villageTile}
      AND effect_id = (SELECT id FROM effect_ids WHERE effect = $effect_id)
    UNION ALL
    SELECT * FROM effects
    WHERE scope_id IN (1, 3) AND tile_id IS NOT ${villageTile}
      AND effect_id = (SELECT id FROM effect_ids WHERE effect = $effect_id)
  )
  ${effectJson}
  ${effectLookup};
`;

export const selectTroopTravelDurationInputsQuery = `
  WITH wanted_effects AS NOT MATERIALIZED (
    SELECT id, effect AS effect_name FROM effect_ids
    WHERE effect IN ('unitSpeed', 'unitSpeedAfter20Fields')
  ), relevant_effects AS (
    SELECT e.*, wanted.effect_name
    FROM wanted_effects wanted
      CROSS JOIN effects e
    WHERE e.tile_id = ${villageTile} AND e.effect_id = wanted.id
    UNION ALL
    SELECT e.*, wanted.effect_name
    FROM wanted_effects wanted
      CROSS JOIN effects e
    WHERE e.scope_id IN (1, 3) AND e.effect_id = wanted.id
      AND e.tile_id IS NOT ${villageTile}
  )
  ${effectJson} AS effects,
    (SELECT map_size FROM servers LIMIT 1) AS mapSize,
    (SELECT speed FROM heroes LIMIT 1) AS heroSpeed,
    EXISTS (
      SELECT 1 FROM hero_equipped_items WHERE slot = 'horse'
    ) AS isHeroMounted,
    (
      SELECT JSON_GROUP_ARRAY(item_id) FROM hero_equipped_items
    ) AS equippedItemIds,
    (
      SELECT ti.tribe
      FROM heroes h
        JOIN players p ON p.id = h.player_id
        JOIN tribe_ids ti ON ti.id = p.tribe_id
      LIMIT 1
    ) AS heroTribe,
    (
      SELECT COUNT(*)
      FROM villages
      WHERE
        tile_id IN ($origin_tile_id, $target_tile_id)
        AND player_id = (SELECT player_id FROM heroes LIMIT 1)
    ) = 2 AS isBetweenOwnVillages
  FROM relevant_effects e
    ${effectAttributes};
`;

export const selectWheatProductionEffectIdQuery = `
  SELECT id FROM effect_ids WHERE effect = 'wheatProduction';
`;

export const insertEffectQuery = `
  INSERT INTO effects (effect_id, value, type_id, scope_id, source_id, tile_id, source_specifier)
  VALUES (
    $effect_id,
    $value,
    (SELECT id FROM effect_type_ids WHERE type = $type),
    (SELECT id FROM effect_scope_ids WHERE scope = $scope),
    (SELECT id FROM effect_source_ids WHERE source = $source),
    $tile_id,
    $source_specifier
  );
`;

export const insertEffectByEffectNameQuery = `
  INSERT INTO effects (effect_id, value, type_id, scope_id, source_id, tile_id, source_specifier)
  VALUES (
    (
      SELECT id
      FROM
        effect_ids
      WHERE
        effect = $effect_name
    ),
    $value,
    (SELECT id FROM effect_type_ids WHERE type = $type),
    (SELECT id FROM effect_scope_ids WHERE scope = $scope),
    (SELECT id FROM effect_source_ids WHERE source = $source),
    $tile_id,
    $source_specifier
  );
`;

export const updatePopulationEffectQuery = `
  UPDATE effects
  SET
    value = value - ($value)
  WHERE
    effect_id = 1 /* wheatProduction */
    AND type_id = 1 /* base */
    AND scope_id = 2 /* village */
    AND source_id = 1 /* building */
    AND tile_id = (SELECT tile_id FROM villages WHERE id = $village_id)
    AND source_specifier = 0;
`;

export const updateBuildingEffectQuery = `
  UPDATE effects
  SET
    value = $value
  WHERE
    effect_id = (SELECT id FROM effect_ids WHERE effect = $effect_id)
    AND tile_id = (SELECT tile_id FROM villages WHERE id = $village_id)
    AND type_id = (SELECT id FROM effect_type_ids WHERE type = $type)
    AND scope_id = (SELECT id FROM effect_scope_ids WHERE scope = 'village')
    AND source_id = (SELECT id FROM effect_source_ids WHERE source = 'building')
    AND source_specifier = $source_specifier;
`;

export const deleteHeroEffectsQuery = `
  DELETE
  FROM
    effects
  WHERE
    source_id = 2 /* hero */
    AND tile_id IN (
      SELECT villages.tile_id
      FROM
        heroes
        JOIN villages ON villages.id = heroes.village_id
      WHERE
        heroes.player_id = $player_id
      );
`;

// Production of every resource, based on the attribute points and selected resource of the player's hero.
const heroResourceProduction = `
  SELECT
    v.tile_id,
    ei.id AS effect_id,
    hsa.resource_production * CASE
      WHEN h.resource_to_produce = 'shared'
        THEN IIF(ti.tribe = 'egyptians', 12, 9)
      WHEN ei.effect = h.resource_to_produce || 'Production'
        THEN IIF(ti.tribe = 'egyptians', 40, 30)
      ELSE 0
    END AS value
  FROM
    heroes AS h
      JOIN villages AS v ON v.id = h.village_id
      JOIN hero_selectable_attributes AS hsa ON h.id = hsa.hero_id
      JOIN players AS p ON h.player_id = p.id
      JOIN tribe_ids AS ti ON p.tribe_id = ti.id
      CROSS JOIN effect_ids AS ei
  WHERE
    h.player_id = $player_id
    AND ei.effect IN (
      'woodProduction',
      'clayProduction',
      'ironProduction',
      'wheatProduction'
    )
`;

export const insertHeroEffectsQuery = `
  INSERT INTO effects (tile_id, effect_id, value, type_id, scope_id, source_id, source_specifier)
  SELECT
    production.tile_id,
    production.effect_id,
    production.value,
    1 /* base */,
    2 /* village */,
    2 /* hero */,
    0
  FROM (${heroResourceProduction}) AS production;
`;

export const updateHeroResourceProductionEffectsQuery = `
  UPDATE effects
  SET
    value = production.value
  FROM (${heroResourceProduction}) AS production
  WHERE
    effects.effect_id = production.effect_id
    AND effects.tile_id = production.tile_id
    AND effects.source_id = 2 /* hero */
    AND effects.source_specifier = 0;
`;

export const updateHeroVillageEffectsByVillageIdQuery = `
  UPDATE effects
  SET tile_id = (SELECT tile_id FROM villages WHERE id = $target_village_id)
  WHERE
    source_id = 2 /* hero */
    AND scope_id = 2 /* village */
    AND tile_id = (SELECT tile_id FROM villages WHERE id = $current_village_id);
`;

export const updateWheatProductionByTroopsAndTileIdEffectQuery = `
  UPDATE effects
  SET
    value = value + $increase_amount
  WHERE
    effect_id = 1 /* wheatProduction */
    AND source_id = 7 /* troops */
    AND tile_id = $tile_id;
`;

export const deleteArtifactEffectsQuery = `
  DELETE FROM effects
  WHERE
    tile_id = $tile_id
    AND source_id = (
      SELECT id FROM effect_source_ids WHERE source = 'artifact'
    );
`;

export const deleteBuildingEffectsQuery = `
  DELETE FROM effects
  WHERE
    tile_id = (SELECT tile_id FROM villages WHERE id = $village_id)
    AND source_specifier = $building_field_id
    AND source_id = (
      SELECT id FROM effect_source_ids WHERE source = 'building'
    );
`;
