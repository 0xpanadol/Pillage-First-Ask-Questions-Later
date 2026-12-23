// The population of a village is stored as the wheat its buildings consume.
const population = `
  COALESCE(
    (
      SELECT SUM(-e.value)
      FROM effects e
      WHERE
        e.tile_id = v.tile_id
        AND e.effect_id = 1 /* wheatProduction */
        AND e.type_id = 1 /* base */
        AND e.scope_id = 2 /* village */
        AND e.source_id = 1 /* building */
        AND e.source_specifier = 0
    ),
    0
  )
`;

const playerVillage = `
  SELECT
    v.id,
    v.tile_id AS tileId,
    t.x,
    t.y,
    ${population} AS population
  FROM
    villages v
      JOIN tiles t ON t.id = v.tile_id
  WHERE v.player_id = $player_id
`;

export const selectPlayerVillagesQuery = `${playerVillage};`;

export const selectPlayerVillageQuery = `
  ${playerVillage}
    AND v.id = $village_id;
`;

// Tiles are numbered row by row, so a range of them narrows down the villages
// before their coordinates are looked up.
export const isNpcVillageWithinReach = `
  v.tile_id BETWEEN $first_tile_id AND $last_tile_id
  AND v.player_id <> $player_id
  AND (t.x - $x) * (t.x - $x) + (t.y - $y) * (t.y - $y) <= $reach * $reach
`;

export const selectNpcNeighboursQuery = `
  SELECT
    v.id,
    v.tile_id AS tileId,
    p.faction_id AS factionId,
    t.x,
    t.y,
    fr.reputation,
    ${population} AS population
  FROM
    villages v
      CROSS JOIN tiles t ON t.id = v.tile_id
      CROSS JOIN players p ON p.id = v.player_id
      CROSS JOIN faction_reputation fr
        ON fr.player_id = $player_id
        AND fr.target_faction_id = p.faction_id
  WHERE ${isNpcVillageWithinReach};
`;

export const selectHomeTroopsQuery = `
  SELECT json_group_object(ui.unit, t.amount)
  FROM
    troops t
      JOIN unit_ids ui ON ui.id = t.unit_id
  WHERE
    t.tile_id = $tile_id
    AND t.source_tile_id = $tile_id;
`;

// Everyone who belongs to a village, no matter where they are at the moment.
export const selectVillageArmyQuery = `
  WITH army(unit, amount) AS (
    SELECT ui.unit, t.amount
    FROM
      troops t
        JOIN unit_ids ui ON ui.id = t.unit_id
    WHERE t.source_tile_id = $tile_id
    UNION ALL
    SELECT ui.unit, tt.amount
    FROM
      trapped_troops tt
        JOIN unit_ids ui ON ui.id = tt.unit_id
    WHERE tt.source_tile_id = $tile_id
    UNION ALL
    SELECT troop.key, troop.value
    FROM
      events e,
      json_each(e.meta, '$.troops') AS troop
    WHERE e.village_id = $village_id
  )
  SELECT json_group_object(unit, amount)
  FROM (
    SELECT unit, SUM(amount) AS amount
    FROM army
    GROUP BY unit
  );
`;

export const selectNpcVillageQuery = `
  SELECT
    v.tile_id AS tileId,
    t.x,
    t.y,
    ti.tribe,
    rfc.resource_field_composition AS resourceFieldComposition,
    s.seed,
    s.map_size AS mapSize
  FROM
    villages v
      JOIN tiles t ON t.id = v.tile_id
      JOIN resource_field_composition_ids rfc ON rfc.id = t.resource_field_composition_id
      JOIN players p ON p.id = v.player_id
      JOIN tribe_ids ti ON ti.id = p.tribe_id
      CROSS JOIN servers s
  WHERE
    v.id = $village_id
    AND v.player_id <> $player_id;
`;

export const selectNpcVillageIdsWithoutRecoveryQuery = `
  SELECT v.id
  FROM
    json_each($village_ids) AS requested
      JOIN villages v ON v.id = requested.value
  WHERE
    v.player_id <> $player_id
    AND NOT EXISTS (
      SELECT 1
      FROM events e
      WHERE
        e.village_id = v.id
        AND e.type = 'npcRecovery'
    );
`;

export const selectNpcActivityExistsQuery = `
  SELECT EXISTS (SELECT 1 FROM events WHERE type = 'npcActivity');
`;

// Allies stay for as long as another NPC player is on the way to attack.
export const selectAlliesToRecallQuery = `
  SELECT
    host.id AS hostVillageId,
    host.tile_id AS hostTileId,
    t.source_tile_id AS homeTileId,
    json_group_object(ui.unit, t.amount) AS troops
  FROM
    villages host
      CROSS JOIN troops t ON t.tile_id = host.tile_id
      JOIN villages home ON home.tile_id = t.source_tile_id
      JOIN unit_ids ui ON ui.id = t.unit_id
  WHERE
    host.player_id = $player_id
    AND home.player_id <> $player_id
    AND NOT EXISTS (
      SELECT 1
      FROM
        events e
          JOIN villages attacker ON attacker.id = e.village_id
      WHERE
        e.type IN ('troopMovementAttack', 'troopMovementRaid')
        AND e.meta ->> '$.targetTileId' = host.tile_id
        AND attacker.player_id <> $player_id
    )
  GROUP BY
    host.id,
    home.id;
`;
