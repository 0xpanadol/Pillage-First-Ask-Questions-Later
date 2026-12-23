export const selectPlayerFactionReputationsQuery = `
  SELECT
    fi.faction,
    fr.reputation
  FROM
    faction_reputation fr
      JOIN faction_ids fi ON fr.target_faction_id = fi.id
  WHERE
    fr.player_id = $player_id;
`;

export const selectVillageFactionReputationQuery = `
  SELECT
    fr.target_faction_id AS factionId,
    fr.reputation
  FROM
    villages v
      JOIN players p ON p.id = v.player_id
      JOIN faction_reputation fr ON fr.target_faction_id = p.faction_id
  WHERE
    v.id = $village_id
    AND fr.player_id = $player_id;
`;

export const updateFactionReputationQuery = `
  UPDATE faction_reputation
  SET reputation = $reputation
  WHERE
    player_id = $player_id
    AND target_faction_id = $faction_id;
`;
