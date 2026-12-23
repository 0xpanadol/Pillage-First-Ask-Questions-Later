import { isNpcVillageWithinReach } from './npc-queries';

const tradeTerms = `
  o.offered_resource AS offeredResource,
  o.offered_amount AS offeredAmount,
  o.requested_resource AS requestedResource,
  o.requested_amount AS requestedAmount
`;

const tradeOffer = `
  SELECT
    o.id,
    ${tradeTerms},
    v.id AS villageId,
    v.tile_id AS tileId,
    t.x,
    t.y
  FROM
    trade_offers o
      JOIN villages v ON v.id = o.village_id
      JOIN tiles t ON t.id = v.tile_id
`;

// NPC players don't trade while their merchants are away or while they still
// recover from an attack.
const busyVillageIds = `
  SELECT village_id
  FROM events
  WHERE
    type IN ('resourceTransfer', 'npcRecovery')
    AND village_id IS NOT NULL
`;

export const insertTradeOffersQuery = `
  INSERT INTO trade_offers (
    village_id,
    offered_resource,
    offered_amount,
    requested_resource,
    requested_amount,
    expires_at
  )
  SELECT
    value ->> '$.villageId',
    value ->> '$.offeredResource',
    value ->> '$.offeredAmount',
    value ->> '$.requestedResource',
    value ->> '$.requestedAmount',
    value ->> '$.expiresAt'
  FROM
    jsonb_each($offers);
`;

export const deleteTradeOfferQuery = `
  DELETE FROM trade_offers
  WHERE id = $offer_id;
`;

export const deletePlayerTradeOfferQuery = `
  DELETE FROM trade_offers
  WHERE
    id = $offer_id
    AND village_id IN (SELECT id FROM villages WHERE player_id = $player_id)
  RETURNING id;
`;

export const selectVillageTradeOffersQuery = `
  SELECT
    o.id,
    ${tradeTerms}
  FROM
    trade_offers o
  WHERE
    o.village_id = $village_id
  ORDER BY
    o.id;
`;

export const selectPlayerTradeOffersQuery = `
  ${tradeOffer}
  WHERE
    v.player_id = $player_id
  ORDER BY
    o.id;
`;

export const deleteStaleNpcTradeOffersQuery = `
  DELETE FROM trade_offers
  WHERE
    expires_at <= $now
    OR (
      expires_at IS NOT NULL
      AND (
        village_id IN (${busyVillageIds})
        OR village_id IN (
          SELECT v.id
          FROM
            villages v
              JOIN players p ON p.id = v.player_id
              JOIN faction_reputation fr
                ON fr.player_id = $player_id
                AND fr.target_faction_id = p.faction_id
          WHERE
            fr.reputation < $min_reputation
        )
      )
    );
`;

export const selectNpcTradeOfferQuery = `
  ${tradeOffer}
  WHERE
    o.id = $offer_id
    AND v.player_id <> $player_id;
`;

export const selectNearbyTradeOfferCountQuery = `
  SELECT COUNT(*)
  FROM
    trade_offers o
      JOIN villages v ON v.id = o.village_id
      JOIN tiles t ON t.id = v.tile_id
  WHERE ${isNpcVillageWithinReach};
`;

export const selectNearbyTradeOffersQuery = `
  SELECT
    o.id,
    ${tradeTerms},
    o.expires_at AS expiresAt,
    v.name AS villageName,
    v.tile_id AS tileId,
    t.x,
    t.y,
    ti.tribe,
    s.map_size AS mapSize,
    s.speed
  FROM
    trade_offers o
      JOIN villages v ON v.id = o.village_id
      JOIN tiles t ON t.id = v.tile_id
      JOIN players p ON p.id = v.player_id
      JOIN tribe_ids ti ON ti.id = p.tribe_id
      CROSS JOIN servers s
  WHERE ${isNpcVillageWithinReach}
  ORDER BY
    o.id;
`;

export const selectNearbyTradersQuery = `
  SELECT
    v.id,
    v.tile_id AS tileId,
    t.x,
    t.y,
    fr.reputation
  FROM
    villages v
      CROSS JOIN tiles t ON t.id = v.tile_id
      CROSS JOIN players p ON p.id = v.player_id
      CROSS JOIN faction_reputation fr
        ON fr.player_id = $player_id
        AND fr.target_faction_id = p.faction_id
  WHERE
    ${isNpcVillageWithinReach}
    AND fr.reputation >= $min_reputation
    AND v.id NOT IN (${busyVillageIds})
    AND v.id NOT IN (SELECT village_id FROM trade_offers)
    AND EXISTS (
      SELECT 1
      FROM
        building_fields bf
          JOIN building_ids bi ON bi.id = bf.building_id
      WHERE
        bf.village_id = v.id
        AND bi.building = 'MARKETPLACE'
        AND bf.level > 0
    );
`;
