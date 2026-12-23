import { isTroopOwnerOfEvent, troopCarryingEventTypes } from './player-queries';
import { getHorseDrinkingTroughLevelSql } from './village-queries';

export const selectPlayerConstructionsQuery = `
  SELECT village_id, building_id, level, ends_at
  FROM (
    SELECT
      e.village_id,
      e.meta ->> '$.buildingId' AS building_id,
      e.meta ->> '$.level' AS level,
      e.resolves_at AS ends_at,
      0 AS queue_position,
      e.id
    FROM
      events e
        JOIN villages v ON v.id = e.village_id
    WHERE
      e.type IN ('buildingConstruction', 'buildingLevelChange')
      AND v.player_id = $player_id
      -- Demolitions lower the level.
      AND e.meta ->> '$.level' > e.meta ->> '$.previousLevel'
    UNION ALL
    SELECT
      sbu.village_id,
      bi.building,
      sbu.level,
      NULL,
      sbu.queue_position,
      sbu.id
    FROM
      scheduled_building_upgrades sbu
        JOIN villages v ON v.id = sbu.village_id
        JOIN building_ids bi ON bi.id = sbu.building_id
    WHERE
      v.player_id = $player_id
  )
  ORDER BY village_id, ends_at NULLS LAST, queue_position, id;
`;

export const selectPlayerTroopTrainingQuery = `
  SELECT
    e.village_id,
    e.meta ->> '$.buildingId' AS building_id,
    e.meta ->> '$.unitId' AS unit_id,
    COUNT(*) AS amount,
    MAX(e.resolves_at) AS ends_at
  FROM
    events e
      JOIN villages v ON v.id = e.village_id
  WHERE
    e.type = 'troopTraining'
    AND v.player_id = $player_id
  GROUP BY 1, 2, 3
  ORDER BY e.village_id, ends_at;
`;

export const selectPlayerTroopCountsQuery = `
  WITH player_villages AS (
    SELECT id, tile_id FROM villages WHERE player_id = $player_id
  ),
  troop_groups (village_id, feeding_village_id, unit_id, at_home, in_transit, stationed_away) AS (
    SELECT
      v.id,
      -- Troops in an oasis are fed from home.
      COALESCE(host.id, v.id),
      ui.unit,
      IIF(t.tile_id = v.tile_id, t.amount, 0),
      0,
      IIF(t.tile_id = v.tile_id, 0, t.amount)
    FROM
      troops t
        JOIN player_villages v ON v.tile_id = t.source_tile_id
        JOIN unit_ids ui ON ui.id = t.unit_id
        LEFT JOIN villages host ON host.tile_id = t.tile_id
    UNION ALL
    SELECT v.id, v.id, ui.unit, 0, 0, tt.amount
    FROM
      trapped_troops tt
        JOIN player_villages v ON v.tile_id = tt.source_tile_id
        JOIN unit_ids ui ON ui.id = tt.unit_id
    UNION ALL
    SELECT v.id, v.id, carried.key, 0, carried.value, 0
    FROM
      events e
        JOIN player_villages v ON ${isTroopOwnerOfEvent}
        JOIN json_each(e.meta, '$.troops') carried
    WHERE
      e.type IN (${troopCarryingEventTypes})
  )
  SELECT
    village_id,
    unit_id,
    SUM(at_home) AS at_home,
    SUM(in_transit) AS in_transit,
    SUM(stationed_away) AS stationed_away,
    ${getHorseDrinkingTroughLevelSql('feeding_village_id')} AS horse_drinking_trough_level
  FROM
    troop_groups
  GROUP BY village_id, unit_id, feeding_village_id;
`;
