import { isTroopOwnerOfEvent, troopCarryingEventTypes } from './player-queries';
import { getHorseDrinkingTroughLevelSql } from './village-queries';

export const selectHorseDrinkingTroughLevelByTileIdQuery = `
  SELECT ${getHorseDrinkingTroughLevelSql('v.id')} AS level
  FROM villages v
  WHERE v.tile_id = $tile_id;
`;

// Villages feed everyone they host. Troops of theirs that are on the move, in
// an oasis or in a cage are fed from home.
export const selectTroopsFedByVillageQuery = `
  WITH fed_troops(unit, amount) AS (
    SELECT ui.unit, t.amount
    FROM
      troops t
        JOIN unit_ids ui ON ui.id = t.unit_id
    WHERE t.tile_id = $tile_id
    UNION ALL
    SELECT ui.unit, t.amount
    FROM
      troops t
        JOIN unit_ids ui ON ui.id = t.unit_id
    WHERE
      t.source_tile_id = $tile_id
      AND t.tile_id <> $tile_id
      AND NOT EXISTS (
        SELECT 1 FROM villages host WHERE host.tile_id = t.tile_id
      )
    UNION ALL
    SELECT ui.unit, tt.amount
    FROM
      trapped_troops tt
        JOIN unit_ids ui ON ui.id = tt.unit_id
    WHERE tt.source_tile_id = $tile_id
    UNION ALL
    SELECT carried.key, carried.value
    FROM
      events e
        JOIN villages v ON v.tile_id = $tile_id AND ${isTroopOwnerOfEvent}
        JOIN json_each(e.meta, '$.troops') carried
    WHERE e.type IN (${troopCarryingEventTypes})
  )
  SELECT json_group_object(unit, amount)
  FROM (
    SELECT unit, SUM(amount) AS amount
    FROM fed_troops
    GROUP BY unit
  );
`;
