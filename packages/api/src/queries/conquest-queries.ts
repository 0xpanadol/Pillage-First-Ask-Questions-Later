export const selectIsPlayerHoldingLargeCelebrationQuery = `
  SELECT EXISTS (
    SELECT 1
    FROM villages
    WHERE
      player_id = $player_id
      AND celebration_type = 'large'
      AND celebration_ends_at > $timestamp
  );
`;

export const selectConqueredVillageQuery = `
  SELECT
    v.name,
    v.player_id AS playerId,
    ti.tribe
  FROM
    villages v
      JOIN players p ON p.id = v.player_id
      JOIN tribe_ids ti ON ti.id = p.tribe_id
  WHERE
    v.id = $village_id;
`;
