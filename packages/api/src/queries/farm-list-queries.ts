import { villagePopulation } from './village-queries';

export const selectPlayerFarmListsQuery = `
  SELECT
    fl.id,
    fl.name,
    fl.village_id AS villageId,
    (
      SELECT json_group_array(DISTINCT flt.tile_id)
      FROM farm_list_tiles flt
      WHERE flt.farm_list_id = fl.id
    ) AS tileIds
  FROM
    farm_lists fl
      JOIN villages v ON v.id = fl.village_id
  WHERE
    v.player_id = $player_id
  ORDER BY fl.id;
`;

export const selectPlayerFarmListQuery = `
  SELECT
    fl.id,
    fl.name,
    fl.village_id AS villageId,
    v.tile_id AS villageTileId
  FROM
    farm_lists fl
      JOIN villages v ON v.id = fl.village_id
  WHERE
    fl.id = $farm_list_id
    AND v.player_id = $player_id;
`;

export const insertFarmListQuery = `
  INSERT INTO farm_lists (village_id, name)
  VALUES
    ($village_id, $name)
  RETURNING id;
`;

export const updateFarmListQuery = `
  UPDATE farm_lists
  SET
    name = $name,
    village_id = $village_id
  WHERE
    id = $farm_list_id;
`;

export const deleteFarmListQuery = `
  DELETE
  FROM
    farm_lists
  WHERE
    id = $farm_list_id;
`;

export const selectFarmListTargetsQuery = `
  WITH
    targets AS MATERIALIZED (
      SELECT
        flt.tile_id,
        json_group_object(ui.unit, flt.amount) AS troops
      FROM
        farm_list_tiles flt
          JOIN unit_ids ui ON ui.id = flt.unit_id
      WHERE
        flt.farm_list_id = $farm_list_id
      GROUP BY flt.tile_id
    ),
    attacks AS MATERIALIZED (
      SELECT
        e.meta ->> '$.targetTileId' AS tile_id,
        COUNT(*) AS amount,
        MIN(e.resolves_at) AS next_arrival_at
      FROM
        events e
          JOIN villages v ON v.id = e.village_id
      WHERE
        e.type IN ('troopMovementAttack', 'troopMovementRaid')
        AND e.meta ->> '$.scoutingTarget' IS NULL
        AND v.player_id = $player_id
      GROUP BY 1
    ),
    -- SQLite takes the other columns from the row with the latest timestamp.
    last_battles AS MATERIALIZED (
      SELECT
        b.id,
        b.report_id,
        b.origin_tile_id,
        b.target_tile_id,
        b.loot_wood + b.loot_clay + b.loot_iron + b.loot_wheat AS loot,
        r.report_outcome_id,
        MAX(r.timestamp) AS timestamp
      FROM
        battle_reports b
          JOIN reports r ON r.id = b.report_id
          JOIN villages v ON v.id = r.village_id
      WHERE
        b.target_tile_id IN (SELECT tile_id FROM targets)
        AND v.player_id = $player_id
      GROUP BY b.target_tile_id
    )
  SELECT
    t.id AS tile_id,
    t.x,
    t.y,
    IIF(v.tile_id = t.id, v.name, NULL) AS village_name,
    IIF(v.tile_id = t.id, ${villagePopulation}, NULL) AS population,
    p.name AS player_name,
    p.slug AS player_slug,
    fi.faction,
    targets.troops,
    COALESCE(attacks.amount, 0) AS attacks_underway,
    attacks.next_arrival_at,
    battle.report_id,
    battle.timestamp AS battle_timestamp,
    roi.report_outcome AS battle_outcome,
    battle.loot,
    (
      SELECT json_group_object(ui.unit, bru.amount_after)
      FROM
        battle_report_participants bp
          JOIN battle_report_units bru ON bru.battle_participant_id = bp.id
          JOIN unit_ids ui ON ui.id = bru.unit_id
      WHERE
        bp.battle_id = battle.id
        AND bp.tile_id = battle.origin_tile_id
        AND bru.amount_after > 0
    ) AS survivors
  FROM
    targets
      JOIN tiles t ON t.id = targets.tile_id
      JOIN tiles home ON home.id = $village_tile_id
      LEFT JOIN villages v ON v.id = COALESCE(
        (SELECT id FROM villages WHERE tile_id = t.id),
        (SELECT MAX(village_id) FROM oasis WHERE tile_id = t.id)
      )
      LEFT JOIN players p ON p.id = v.player_id
      LEFT JOIN faction_ids fi ON fi.id = p.faction_id
      LEFT JOIN attacks ON attacks.tile_id = t.id
      LEFT JOIN last_battles battle ON battle.target_tile_id = t.id
      LEFT JOIN report_outcome_ids roi ON roi.id = battle.report_outcome_id
  -- Troops are sent to the closest targets first.
  ORDER BY
    (t.x - home.x) * (t.x - home.x) + (t.y - home.y) * (t.y - home.y),
    t.id;
`;

export const selectTroopsAtHomeQuery = `
  SELECT json_group_object(ui.unit, t.amount)
  FROM
    troops t
      JOIN unit_ids ui ON ui.id = t.unit_id
  WHERE
    t.tile_id = $tile_id
    AND t.source_tile_id = $tile_id;
`;

export const selectFarmListTargetCountQuery = `
  SELECT COUNT(DISTINCT tile_id)
  FROM
    farm_list_tiles
  WHERE
    farm_list_id = $farm_list_id;
`;

// Only villages and oases can be raided, and players don't raid their own.
export const selectHasInvalidFarmListTargetQuery = `
  SELECT EXISTS (
    SELECT 1
    FROM
      json_each($tile_ids) target
        LEFT JOIN villages v ON v.tile_id = target.value
        LEFT JOIN oasis o ON o.tile_id = target.value
        LEFT JOIN villages ov ON ov.id = o.village_id
    WHERE
      (v.id IS NULL AND o.id IS NULL)
      OR COALESCE(v.player_id, ov.player_id) = $player_id
  );
`;

export const insertFarmListTilesQuery = `
  INSERT INTO farm_list_tiles (farm_list_id, tile_id, unit_id, amount)
  SELECT
    $farm_list_id,
    target.value,
    ui.id,
    troop.value
  FROM
    (SELECT DISTINCT value FROM json_each($tile_ids)) target
      CROSS JOIN json_each($troops) troop
      JOIN unit_ids ui ON ui.unit = troop.key;
`;

export const insertClonedFarmListTilesQuery = `
  INSERT INTO farm_list_tiles (farm_list_id, tile_id, unit_id, amount)
  SELECT $cloned_farm_list_id, tile_id, unit_id, amount
  FROM
    farm_list_tiles
  WHERE
    farm_list_id = $farm_list_id;
`;

export const deleteFarmListTilesQuery = `
  DELETE
  FROM
    farm_list_tiles
  WHERE
    farm_list_id = $farm_list_id
    AND tile_id IN (SELECT value FROM json_each($tile_ids));
`;

export const deletePlayerFarmListTileQuery = `
  DELETE
  FROM
    farm_list_tiles
  WHERE
    tile_id = $tile_id
    AND farm_list_id IN (
      SELECT fl.id
      FROM
        farm_lists fl
          JOIN villages v ON v.id = fl.village_id
      WHERE
        v.player_id = $player_id
    );
`;
