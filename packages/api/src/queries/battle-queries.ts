export const selectVillageHospitalBuildingIdQuery = `
  SELECT bi.building
  FROM
    building_fields bf
    JOIN building_ids bi ON bi.id = bf.building_id
  WHERE
    bf.village_id = $village_id
    AND bf.level > 0
    AND bi.building IN ('HOSPITAL', 'ASCLEPEION')
  LIMIT 1;
`;

export const insertWoundedTroopsQuery = `
  INSERT INTO wounded_troops (village_id, unit_id, amount, updated_at)
  SELECT
    $village_id,
    ui.id,
    wounded.value,
    $timestamp
  FROM
    json_each($amounts) AS wounded
    JOIN unit_ids ui ON ui.unit = wounded.key
  WHERE TRUE
  ON CONFLICT (village_id, unit_id) DO UPDATE SET
    amount = wounded_troops.amount + EXCLUDED.amount,
    updated_at = EXCLUDED.updated_at;
`;

export const insertEnemyCasualtiesQuery = `
  INSERT INTO enemy_casualty_totals (player_id, unit_id, amount)
  SELECT
    $player_id,
    ui.id,
    casualties.value
  FROM
    json_each($amounts) AS casualties
    JOIN unit_ids ui ON ui.unit = casualties.key
  WHERE TRUE
  ON CONFLICT (player_id, unit_id) DO UPDATE SET
    amount = enemy_casualty_totals.amount + EXCLUDED.amount;
`;

export const updateHeroAfterBattleQuery = `
  UPDATE heroes
  SET
    health = $health,
    next_health_regeneration_at = $next_health_regeneration_at,
    experience = experience + $experience
  WHERE
    id = $hero_id;
`;

export const selectVillageDefensiveStructuresQuery = `
  SELECT
    bi.building AS buildingId,
    MAX(bf.level) AS level
  FROM
    building_fields bf
    JOIN building_ids bi ON bi.id = bf.building_id
  WHERE
    bf.village_id = $village_id
    AND bf.level > 0
    AND (
      bf.field_id = 40
      OR bi.building IN ('RESIDENCE', 'PALACE', 'COMMAND_CENTER', 'STONEMASON', 'TRAPPER')
    )
  GROUP BY
    bi.id
  ORDER BY
    bf.field_id DESC;
`;
