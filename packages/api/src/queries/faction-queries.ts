export const selectFactionOverviewsQuery = `
  WITH
    faction_villages AS MATERIALIZED (
      SELECT
        p.faction_id,
        v.player_id,
        v.id,
        v.tile_id,
        v.name,
        t.x,
        t.y,
        COALESCE((
          SELECT SUM(-e.value)
          FROM effects e
          WHERE
            e.tile_id = v.tile_id
            AND e.effect_id = 1 /* wheatProduction */
            AND e.type_id = 1 /* base */
            AND e.scope_id = 2 /* village */
            AND e.source_id = 1 /* building */
            AND e.source_specifier = 0
        ), 0) AS population,
        ROW_NUMBER() OVER (
          PARTITION BY p.faction_id
          ORDER BY
            (t.x - home.x) * (t.x - home.x) + (t.y - home.y) * (t.y - home.y),
            v.id
        ) AS proximity
      FROM
        villages v
          JOIN tiles t ON t.id = v.tile_id
          JOIN players p ON p.id = v.player_id
          JOIN villages home_village ON home_village.id = $village_id
          JOIN tiles home ON home.id = home_village.tile_id
      WHERE v.player_id <> $player_id
    ),

    faction_sizes AS (
      SELECT
        faction_id,
        COUNT(DISTINCT player_id) AS player_count,
        COUNT(*) AS village_count,
        SUM(population) AS population
      FROM faction_villages
      GROUP BY faction_id
    )

  SELECT
    fi.faction,
    COALESCE(fs.player_count, 0) AS player_count,
    COALESCE(fs.village_count, 0) AS village_count,
    COALESCE(fs.population, 0) AS population,
    closest.id AS village_id,
    closest.tile_id,
    closest.name AS village_name,
    closest.x AS coordinates_x,
    closest.y AS coordinates_y
  FROM
    faction_ids fi
      LEFT JOIN faction_sizes fs ON fs.faction_id = fi.id
      LEFT JOIN faction_villages closest
        ON closest.faction_id = fi.id
        AND closest.proximity = 1
  WHERE fi.faction <> 'player'
  ORDER BY fi.id;
`;
