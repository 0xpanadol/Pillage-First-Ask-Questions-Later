export const selectVillageBuildingFieldsQuery = `
  SELECT
    bf.field_id AS fieldId,
    bi.building AS buildingId,
    bf.level
  FROM
    building_fields bf
      JOIN building_ids bi ON bi.id = bf.building_id
  WHERE
    bf.village_id = $village_id
  ORDER BY
    bf.field_id;
`;

const constructionEventFilter = `
  village_id = $village_id
  AND type IN ('buildingConstruction', 'buildingLevelChange', 'buildingDestruction')
  AND meta ->> '$.buildingFieldId' = $building_field_id
`;

export const deleteConstructionEventsQuery = `
  DELETE FROM events
  WHERE ${constructionEventFilter};
`;

export const deleteScheduledUpgradesByFieldQuery = `
  DELETE FROM scheduled_building_upgrades
  WHERE
    village_id = $village_id
    AND building_field_id = $building_field_id;
`;

export const deleteCompletedDowngradesQuery = `
  DELETE FROM events
  WHERE
    ${constructionEventFilter}
    AND type = 'buildingLevelChange'
    AND meta ->> '$.level' < meta ->> '$.previousLevel'
    AND meta ->> '$.level' >= $level;
`;

// Upgrades still add a single level. Downgrades still end at the same level.
export const lowerConstructionEventsQuery = `
  UPDATE events
  SET
    meta = CASE
      WHEN meta ->> '$.level' > meta ->> '$.previousLevel'
        THEN json_set(meta, '$.previousLevel', $level, '$.level', $level + 1)
      ELSE json_set(meta, '$.previousLevel', $level)
    END
  WHERE ${constructionEventFilter};
`;

export const lowerScheduledUpgradesQuery = `
  UPDATE scheduled_building_upgrades
  SET
    level = level - $lost_levels
  WHERE
    village_id = $village_id
    AND building_field_id = $building_field_id;
`;
