CREATE TABLE gameplay_settings
(
  npc_aggression TEXT NOT NULL CHECK (npc_aggression IN ('peaceful', 'normal', 'aggressive')),
  protection_ends_at INTEGER NOT NULL,
  are_attacks_while_away_enabled INTEGER NOT NULL DEFAULT 1 CHECK (are_attacks_while_away_enabled IN (0, 1)),
  paused_at INTEGER
) STRICT;
