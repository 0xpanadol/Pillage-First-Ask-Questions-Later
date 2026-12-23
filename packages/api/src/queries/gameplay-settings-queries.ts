export const insertGameplaySettingsQuery = `
  INSERT INTO gameplay_settings (npc_aggression, protection_ends_at)
  VALUES ($npc_aggression, $protection_ends_at);
`;

export const selectGameplaySettingsQuery = `
  SELECT
    npc_aggression AS npcAggression,
    protection_ends_at AS protectionEndsAt
  FROM gameplay_settings;
`;

export const updateNpcAggressionQuery = `
  UPDATE gameplay_settings
  SET npc_aggression = $npc_aggression;
`;
