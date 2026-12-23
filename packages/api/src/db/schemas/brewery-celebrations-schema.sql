CREATE TABLE brewery_celebrations
(
  player_id INTEGER PRIMARY KEY,
  brew TEXT NOT NULL CHECK (brew IN ('war', 'siege', 'conquest')),
  ends_at INTEGER NOT NULL,

  FOREIGN KEY (player_id) REFERENCES players (id) ON DELETE CASCADE
) STRICT, WITHOUT ROWID;
