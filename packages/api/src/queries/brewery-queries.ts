export const selectBreweryCelebrationQuery = `
  SELECT brew, ends_at AS endsAt
  FROM
    brewery_celebrations
  WHERE
    player_id = $player_id
    AND ends_at > $timestamp;
`;

export const selectPlayerBreweryLevelQuery = `
  SELECT COALESCE(MAX(bf.level), 0)
  FROM
    villages v
      JOIN building_fields bf ON bf.village_id = v.id
      JOIN building_ids bi ON bi.id = bf.building_id
  WHERE
    v.player_id = $player_id
    AND bi.building = 'BREWERY';
`;

export const upsertBreweryCelebrationQuery = `
  INSERT INTO brewery_celebrations (player_id, brew, ends_at)
  VALUES ($player_id, $brew, $ends_at)
  ON CONFLICT (player_id) DO UPDATE SET
    brew = excluded.brew,
    ends_at = excluded.ends_at;
`;
