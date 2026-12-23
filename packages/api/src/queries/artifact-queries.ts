import { artifacts } from '@pillage-first/game-assets/items';

const artifactIds = artifacts.map(({ id }) => id).join(',');

export const selectArtifactsAroundVillageQuery = `
  SELECT
    wi.item_id,
    t.x,
    t.y,
    origin.x AS origin_x,
    origin.y AS origin_y,
    v.name AS village_name,
    p.name AS player_name,
    p.slug AS player_slug
  FROM
    villages home
      JOIN tiles origin ON origin.id = home.tile_id
      JOIN villages v ON v.player_id <> home.player_id
      JOIN players p ON p.id = v.player_id
      JOIN tiles t ON t.id = v.tile_id
      JOIN world_items wi ON wi.tile_id = v.tile_id
  WHERE
    home.id = $village_id
    AND wi.item_id IN (${artifactIds})
  ORDER BY
    (t.x - origin.x) * (t.x - origin.x) + (t.y - origin.y) * (t.y - origin.y),
    t.id,
    wi.item_id;
`;

// A Treasury keeps its artifact on the tile of the village, so whoever takes
// the village over also gets the artifact.
export const selectTreasuryArtifactsQuery = `
  SELECT
    wi.item_id AS itemId,
    v.id AS villageId,
    e.resolves_at AS activatesAt
  FROM
    villages v
      JOIN world_items wi ON wi.tile_id = v.tile_id
      LEFT JOIN events e
        ON e.village_id = v.id
        AND e.type = 'artifactActivation'
  WHERE
    v.player_id = $player_id
    AND wi.item_id IN (${artifactIds})
  ORDER BY
    v.id;
`;

export const deleteArtifactActivationQuery = `
  DELETE FROM events
  WHERE
    village_id = $village_id
    AND type = 'artifactActivation';
`;
