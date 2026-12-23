// Every moment the game world keeps track of.
export const timestampColumns: [table: string, column: string][] = [
  ['brewery_celebrations', 'ends_at'],
  ['building_level_change_history', 'timestamp'],
  ['culture_points', 'culture_points_updated_at'],
  ['events', 'starts_at'],
  ['gameplay_settings', 'protection_ends_at'],
  ['hero_adventures', 'last_updated_at'],
  ['hero_auction_buy_listings', 'expires_at'],
  ['hero_auction_history', 'completed_at'],
  ['hero_auction_sell_listings', 'sells_at'],
  ['heroes', 'next_health_regeneration_at'],
  ['loyalties', 'next_loyalty_increase_at'],
  ['quests', 'collected_at'],
  ['quests', 'completed_at'],
  ['reports', 'timestamp'],
  ['resource_sites', 'updated_at'],
  ['scheduled_building_construction_cancellation_history', 'timestamp'],
  ['servers', 'created_at'],
  ['trade_offers', 'expires_at'],
  ['trade_routes', 'starts_at'],
  ['unit_training_history', 'timestamp'],
  ['village_ownership_history', 'lost_at'],
  ['villages', 'celebration_ends_at'],
  ['wounded_troops', 'updated_at'],
];

export const shiftTimestampQueries = timestampColumns.map(([table, column]) => {
  return `
    UPDATE ${table}
    SET ${column} = ${column} + $offset
    WHERE ${column} IS NOT NULL;
  `;
});

export const updateWorldPausedAtQuery = `
  UPDATE gameplay_settings
  SET paused_at = $paused_at;
`;

export const selectWorldPausedAtQuery = `
  SELECT paused_at
  FROM gameplay_settings;
`;
