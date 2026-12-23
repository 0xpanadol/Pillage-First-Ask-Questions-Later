CREATE TABLE trapper_cages
(
  village_id INTEGER PRIMARY KEY,
  amount INTEGER NOT NULL CHECK (amount > 0),

  FOREIGN KEY (village_id) REFERENCES villages (id)
    ON DELETE CASCADE
    ON UPDATE CASCADE
) STRICT;
