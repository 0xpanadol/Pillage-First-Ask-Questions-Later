CREATE TABLE trade_offers
(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  village_id INTEGER NOT NULL
    REFERENCES villages (id)
    ON DELETE CASCADE
    ON UPDATE CASCADE,
  offered_resource TEXT NOT NULL CHECK (offered_resource IN ('wood', 'clay', 'iron', 'wheat')),
  offered_amount INTEGER NOT NULL CHECK (offered_amount > 0),
  requested_resource TEXT NOT NULL CHECK (requested_resource IN ('wood', 'clay', 'iron', 'wheat')),
  requested_amount INTEGER NOT NULL CHECK (requested_amount > 0),
  -- Offers of the player stay up until they're withdrawn.
  expires_at INTEGER,
  CHECK (offered_resource <> requested_resource)
) STRICT;

CREATE INDEX idx_trade_offers_village_id ON trade_offers (village_id);
