export const selectSuccessorVillageQuery = `
  SELECT
    successor.id AS villageId,
    successor.tile_id AS tileId
  FROM
    villages v
      JOIN tiles t ON t.id = v.tile_id
      JOIN villages successor
        ON successor.player_id = v.player_id
        AND successor.id <> v.id
      JOIN tiles st ON st.id = successor.tile_id
  WHERE
    v.id = $village_id
  ORDER BY
    (st.x - t.x) * (st.x - t.x) + (st.y - t.y) * (st.y - t.y),
    successor.id
  LIMIT 1;
`;

export const insertVillageOwnershipHistoryQuery = `
  INSERT INTO village_ownership_history (tile_id, lost_at, player_id, name)
  SELECT tile_id, $lost_at, player_id, name
  FROM villages
  WHERE id = $village_id
  ON CONFLICT DO NOTHING;
`;

// Troops from other villages inside the village, and its own troops abroad.
export const selectTroopsSeparatedByVillageQuery = `
  SELECT
    t.tile_id AS tileId,
    t.source_tile_id AS homeTileId,
    host.id AS hostVillageId,
    home.id AS homeVillageId,
    json_group_object(ui.unit, t.amount) AS troops
  FROM
    troops t
      JOIN unit_ids ui ON ui.id = t.unit_id
      LEFT JOIN villages host ON host.tile_id = t.tile_id
      LEFT JOIN villages home ON home.tile_id = t.source_tile_id
  WHERE
    (t.tile_id = $tile_id OR t.source_tile_id = $tile_id)
    AND t.tile_id <> t.source_tile_id
  GROUP BY
    t.tile_id,
    t.source_tile_id
  ORDER BY
    t.tile_id,
    t.source_tile_id;
`;

export const deleteTroopsByVillageTileQuery = `
  DELETE FROM troops
  WHERE
    tile_id = $tile_id
    OR source_tile_id = $tile_id;
`;

export const deleteIncomingResourceTransfersQuery = `
  DELETE FROM events
  WHERE
    type = 'resourceTransfer'
    AND village_id <> $village_id
    AND meta ->> '$.targetTileId' = $tile_id
  RETURNING
    village_id AS villageId,
    meta ->> '$.originTileId' AS originTileId,
    meta ->> '$.resources.wood' AS wood,
    meta ->> '$.resources.clay' AS clay,
    meta ->> '$.resources.iron' AS iron,
    meta ->> '$.resources.wheat' AS wheat;
`;

export const moveHeroRevivalQuery = `
  UPDATE events
  SET village_id = $successor_village_id
  WHERE
    type = 'heroRevival'
    AND village_id = $village_id;
`;

export const deleteVillageEventsQuery = `
  DELETE FROM events
  WHERE village_id = $village_id;
`;

export const selectOccupiedOasisTileIdsQuery = `
  SELECT DISTINCT tile_id
  FROM oasis
  WHERE village_id = $village_id;
`;

export const selectIsHeroOfVillageAliveQuery = `
  SELECT h.health > 0
  FROM
    heroes h
      JOIN villages v ON v.id = h.village_id AND v.player_id = h.player_id
  WHERE
    v.id = $village_id;
`;

// Unique artifacts can't be lost, so the closest village without any items
// takes them in.
export const moveWorldItemsToNeighbouringVillageQuery = `
  UPDATE world_items
  SET
    tile_id = COALESCE(
      (
        SELECT v.tile_id
        FROM
          villages v
            JOIN tiles t ON t.id = v.tile_id
            JOIN tiles origin ON origin.id = $tile_id
        WHERE
          v.player_id <> $player_id
          AND v.tile_id <> $tile_id
          AND NOT EXISTS (
            SELECT 1
            FROM
              world_items wi
            WHERE
              wi.tile_id = v.tile_id
          )
        ORDER BY
          (t.x - origin.x) * (t.x - origin.x) + (t.y - origin.y) * (t.y - origin.y),
          v.id
        LIMIT 1
      ),
      tile_id
    )
  WHERE
    tile_id = $tile_id;
`;

// Reports about what happened inside a village are of no use without it.
export const deleteInternalVillageReportsQuery = `
  DELETE FROM reports
  WHERE
    village_id = $village_id
    AND type_id IN (
      SELECT id
      FROM report_type_ids
      WHERE
        report_type IN (
          'unitResearch',
          'unitImprovement',
          'scheduledConstructionCancellation'
        )
    );
`;

// Everything else still matters to the player who lost the village.
export const moveVillageRecordsQueries = [
  'reports',
  'unit_training_history',
].map(
  (table) => `
    UPDATE ${table}
    SET village_id = $successor_village_id
    WHERE village_id = $village_id;
  `,
);

// Removed buildings are recorded in the history, so they have to go first.
export const deleteVillageRecordsQueries = [
  'building_fields',
  'building_level_change_history',
  'scheduled_building_construction_cancellation_history',
  'farm_lists',
  'bookmarks',
].map((table) => `DELETE FROM ${table} WHERE village_id = $village_id;`);

export const deleteVillageQuery = `
  DELETE FROM villages
  WHERE id = $village_id;
`;

export const deleteVillageTileDataQueries = [
  'farm_list_tiles',
  'effects',
  'loyalties',
].map((table) => `DELETE FROM ${table} WHERE tile_id = $tile_id;`);

export const deleteResourceSiteQuery = `
  DELETE FROM resource_sites
  WHERE tile_id = $tile_id;
`;
