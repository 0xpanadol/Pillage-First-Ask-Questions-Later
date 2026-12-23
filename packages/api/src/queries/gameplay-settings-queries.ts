export const insertGameplaySettingsQuery = `
  INSERT INTO gameplay_settings (npc_aggression, are_attacks_while_away_enabled, protection_ends_at)
  VALUES ($npc_aggression, $are_attacks_while_away_enabled, $protection_ends_at);
`;

export const selectGameplaySettingsQuery = `
  SELECT
    npc_aggression AS npcAggression,
    are_attacks_while_away_enabled AS areAttacksWhileAwayEnabled,
    protection_ends_at AS protectionEndsAt,
    paused_at AS pausedAt
  FROM gameplay_settings;
`;

export const updateGameplaySettingsQuery = `
  UPDATE gameplay_settings
  SET
    npc_aggression = COALESCE($npc_aggression, npc_aggression),
    are_attacks_while_away_enabled = COALESCE($are_attacks_while_away_enabled, are_attacks_while_away_enabled);
`;
