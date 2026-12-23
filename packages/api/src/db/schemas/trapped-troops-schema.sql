CREATE TABLE trapped_troops
(
  -- Village that holds the troops. Each of them occupies one of its cages.
  village_id INTEGER NOT NULL,
  -- Tile of the village the troops belong to, which keeps feeding them.
  source_tile_id INTEGER NOT NULL,
  unit_id INTEGER NOT NULL,
  amount INTEGER NOT NULL CHECK (amount > 0),

  PRIMARY KEY (village_id, source_tile_id, unit_id),

  FOREIGN KEY (village_id) REFERENCES villages (id)
    ON DELETE CASCADE
    ON UPDATE CASCADE,
  FOREIGN KEY (source_tile_id) REFERENCES tiles (id) ON DELETE CASCADE,
  FOREIGN KEY (unit_id) REFERENCES unit_ids (id)
) STRICT, WITHOUT ROWID;
