CREATE TABLE gameplay_settings
(
  npc_aggression TEXT NOT NULL CHECK (npc_aggression IN ('peaceful', 'normal', 'aggressive')),
  protection_ends_at INTEGER NOT NULL
) STRICT;
