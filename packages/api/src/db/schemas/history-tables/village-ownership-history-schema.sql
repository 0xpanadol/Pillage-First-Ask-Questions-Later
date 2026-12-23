-- Villages that were destroyed or changed owners. Reports use this to describe villages as they were back then.
CREATE TABLE village_ownership_history
(
  tile_id INTEGER NOT NULL,
  lost_at INTEGER NOT NULL,
  player_id INTEGER NOT NULL,
  name TEXT NOT NULL,

  PRIMARY KEY (tile_id, lost_at),

  FOREIGN KEY (tile_id) REFERENCES tiles (id) ON DELETE CASCADE,
  FOREIGN KEY (player_id) REFERENCES players (id)
) STRICT, WITHOUT ROWID;
