export const selectTrapperCageStatsQuery = `
  WITH cages(total, occupied) AS (
    SELECT
      COALESCE(
        (SELECT amount FROM trapper_cages WHERE village_id = $village_id),
        0
      ),
      COALESCE(
        (SELECT SUM(amount) FROM trapped_troops WHERE village_id = $village_id),
        0
      )
  )
  SELECT total, total - occupied AS free, occupied
  FROM cages;
`;

export const upsertTrapperCagesQuery = `
  INSERT INTO trapper_cages (village_id, amount)
  VALUES ($village_id, $amount)
  ON CONFLICT (village_id) DO UPDATE SET
    amount = EXCLUDED.amount;
`;

export const deleteTrapperCagesQuery = `
  DELETE FROM trapper_cages
  WHERE village_id = $village_id;
`;

export const selectQueuedTrapperCageAmountQuery = `
  SELECT COUNT(*)
  FROM events
  WHERE
    village_id = $village_id
    AND type = 'trapperCageProduction';
`;

export const insertTrappedTroopsQuery = `
  INSERT INTO trapped_troops (village_id, source_tile_id, unit_id, amount)
  SELECT
    $village_id,
    $source_tile_id,
    ui.id,
    trapped.value
  FROM
    json_each($amounts) AS trapped
      JOIN unit_ids ui ON ui.unit = trapped.key
  WHERE TRUE
  ON CONFLICT (village_id, source_tile_id, unit_id) DO UPDATE SET
    amount = trapped_troops.amount + EXCLUDED.amount;
`;

export const selectPrisonersQuery = `
  SELECT
    holder.id AS villageId,
    holder.tile_id AS tileId,
    home.id AS homeVillageId,
    home.tile_id AS homeTileId,
    home.player_id AS homePlayerId,
    json_group_object(ui.unit, tt.amount) AS troops
  FROM
    trapped_troops tt
      JOIN villages holder ON holder.id = tt.village_id
      JOIN villages home ON home.tile_id = tt.source_tile_id
      JOIN unit_ids ui ON ui.id = tt.unit_id
  WHERE
    tt.village_id = $village_id
  GROUP BY
    home.id;
`;

export const deletePrisonersQuery = `
  DELETE FROM trapped_troops
  WHERE
    village_id = $village_id
    AND source_tile_id = $source_tile_id;
`;

export const selectCaptorVillageIdsQuery = `
  SELECT DISTINCT village_id
  FROM trapped_troops
  WHERE source_tile_id = $source_tile_id;
`;

export const selectVillageTrappedTroopsQuery = `
  SELECT
    CASE
      WHEN tt.village_id = $village_id THEN 'prisoners'
      ELSE 'captives'
    END AS role,
    ti.tribe,
    p.name AS playerName,
    p.slug AS playerSlug,
    v.id AS villageId,
    v.name AS villageName,
    t.x,
    t.y,
    json_group_array(
      json_object('unitId', ui.unit, 'amount', tt.amount)
      ORDER BY ui.id
    ) AS troops
  FROM
    trapped_troops tt
      JOIN villages holder ON holder.id = tt.village_id
      JOIN villages home ON home.tile_id = tt.source_tile_id
      JOIN players home_player ON home_player.id = home.player_id
      JOIN tribe_ids ti ON ti.id = home_player.tribe_id
      -- The other village of the two
      JOIN villages v
        ON v.id = CASE WHEN holder.id = $village_id THEN home.id ELSE holder.id END
      JOIN players p ON p.id = v.player_id
      JOIN tiles t ON t.id = v.tile_id
      JOIN unit_ids ui ON ui.id = tt.unit_id
  WHERE
    holder.id = $village_id
    OR home.id = $village_id
  GROUP BY
    role,
    v.id
  ORDER BY
    v.name,
    v.id;
`;
