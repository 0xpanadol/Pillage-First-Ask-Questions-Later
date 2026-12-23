import { z } from 'zod';
import {
  calculateHeroAttributePoints,
  calculateHeroLevel,
} from '@pillage-first/game-assets/utils/hero';
import {
  heroInventoryEntryDtoSchema,
  heroLoadoutEntryDtoSchema,
  heroProductionUpdateDtoSchema,
} from '@pillage-first/types/dtos/hero';
import {
  heroResourceToProduceSchema,
  heroSchema,
} from '@pillage-first/types/models/hero';
import { heroAdventuresSchema } from '@pillage-first/types/models/hero-adventures';
import { heroLoadoutSlotSchema } from '@pillage-first/types/models/hero-loadout';
import { tileIdSchema } from '@pillage-first/types/models/tile';
import { getPlayerHeroAdventureStateAt } from '../../utils/adventures';
import { createEvents } from '../../utils/create-event';
import {
  getHeroVillage,
  updateHeroEquipmentBonuses,
  updateHeroResourceProductionEffects,
} from '../../utils/hero';
import { syncHeroAuctionState } from '../../utils/hero-auctions';
import { consumeItem, equipItem, unequipItem } from '../../utils/hero-items';
import { updateResourceSiteResourcesAt } from '../../utils/resource-site';
import { numberSchema } from '../../utils/zod/primitive-schemas';
import { createController } from '../controller';
import {
  mapHero,
  mapHeroInventoryEntry,
  mapHeroLoadoutEntry,
} from './mappers/hero-mapper';
import {
  getHeroInventorySchema,
  getHeroLoadoutSchema,
  getHeroSchema,
  heroAdventureVillageRowSchema,
  heroItemAmountSchema,
  heroSelectableAttributesRowSchema,
} from './schemas/hero-schemas';

export const getHero = createController('/me/hero', {
  summary: 'Get hero details',
  response: heroSchema,
})(({ database, context: { playerId } }) => {
  const row = database.selectObject({
    sql: `
        SELECT
          h.id,
          h.health,
          h.next_health_regeneration_at,
          servers.speed AS world_speed,
          h.experience,
          h.base_attack_power,
          h.health_regeneration,
          h.damage_reduction,
          h.experience_modifier,
          h.speed,
          ti.tribe,
          EXISTS (
            SELECT 1 FROM hero_equipped_items
            WHERE hero_id = h.id AND slot = 'horse'
          ) AS mounted,
          h.village_id,
          home.tile_id AS home_tile_id,
          h.natarian_attack_bonus,
          h.attack_bonus,
          h.defence_bonus,
          h.resource_to_produce,
          hsa.attack_power,
          hsa.resource_production,
          hsa.attack_bonus,
          hsa.defence_bonus,
          (
            SELECT t.tile_id
            FROM troops t
              JOIN unit_ids ui ON t.unit_id = ui.id
              JOIN villages home ON home.id = h.village_id
            WHERE ui.unit = 'HERO'
              AND t.source_tile_id = home.tile_id
              AND t.amount > 0
            LIMIT 1
          ) AS stationed_tile_id,
          (
            SELECT captor.tile_id
            FROM trapped_troops tt
              JOIN unit_ids ui ON ui.id = tt.unit_id
              JOIN villages captor ON captor.id = tt.village_id
            WHERE ui.unit = 'HERO'
              AND tt.source_tile_id = home.tile_id
            LIMIT 1
          ) AS prison_tile_id,
          CASE WHEN e.id IS NULL THEN NULL
            WHEN e.type = 'troopMovementAdventure'
              OR json_extract(e.meta, '$.originalMovementType') = 'troopMovementAdventure'
            THEN 'adventure' ELSE 'travel' END AS movement_type,
          CASE WHEN e.type = 'troopMovementAdventure'
            THEN e.resolves_at + e.duration ELSE e.resolves_at END AS movement_ends_at
        FROM
          heroes h
            CROSS JOIN servers
            JOIN villages home ON home.id = h.village_id
            JOIN players p ON p.id = h.player_id
            JOIN tribe_ids ti ON ti.id = p.tribe_id
            JOIN
            hero_selectable_attributes hsa ON h.id = hsa.hero_id
            LEFT JOIN events e ON e.id = (
              SELECT movement.id
              FROM events movement
                JOIN villages v ON v.id = movement.village_id
              WHERE v.player_id = h.player_id
                AND movement.type LIKE 'troopMovement%'
                AND json_extract(movement.meta, '$.troops.HERO') > 0
              ORDER BY movement.resolves_at
              LIMIT 1
            )
        WHERE
          h.player_id = $player_id;
      `,
    bind: { $player_id: playerId },
    schema: getHeroSchema,
  })!;

  return mapHero(row);
});

export const getHeroLoadout = createController('/me/hero/equipped-items', {
  summary: 'Get hero loadout',
  response: z.array(heroLoadoutEntryDtoSchema),
})(({ database, context: { playerId } }) => {
  const rows = database.selectObjects({
    sql: `
      SELECT slot, item_id, amount
      FROM
        hero_equipped_items
      WHERE
        hero_id = (
          SELECT id
          FROM
            heroes
          WHERE player_id = $player_id
          )
    `,
    bind: { $player_id: playerId },
    schema: getHeroLoadoutSchema,
  });

  return rows.map(mapHeroLoadoutEntry);
});

export const getHeroInventory = createController('/me/hero/inventory', {
  summary: 'Get hero inventory',
  response: z.array(heroInventoryEntryDtoSchema),
})(({ database, context: { playerId } }) => {
  const heroId = syncHeroAuctionState(database, playerId, Date.now());

  const rows = database.selectObjects({
    sql: `
      SELECT i.item_id, i.amount
      FROM
        hero_inventory i
      WHERE
        i.hero_id = $hero_id
    `,
    bind: {
      $hero_id: heroId,
    },
    schema: getHeroInventorySchema,
  });

  return rows.map(mapHeroInventoryEntry);
});

export const getHeroAdventures = createController('/me/hero/adventures', {
  summary: 'Get hero adventures',
  response: heroAdventuresSchema,
})(({ database, context: { playerId } }) => {
  const { available, completed, nextAvailableAt } =
    getPlayerHeroAdventureStateAt(database, Date.now(), playerId);

  return heroAdventuresSchema.parse({
    available,
    completed,
    nextAvailableAt,
  });
});

export const startHeroAdventure = createController(
  '/me/hero/adventures',
  'post',
  {
    summary: 'Start hero adventure',
  },
)(({ database, context: { playerId } }) => {
  const { health, isHeroStationedInOwnVillage, tileId, villageId } =
    database.selectObject({
      sql: `
        SELECT
          h.health,
          t.tile_id = v.tile_id
            AND t.source_tile_id = v.tile_id
            AND t.amount > 0
            AS isHeroStationedInOwnVillage,
          t.tile_id AS tileId,
          v.id AS villageId
        FROM
          heroes h
            JOIN unit_ids ui ON ui.unit = 'HERO'
            JOIN troops t ON t.unit_id = ui.id
            JOIN villages v ON v.tile_id = t.tile_id
            AND v.player_id = h.player_id
        WHERE
          h.player_id = $player_id
        LIMIT 1;
      `,
      bind: { $player_id: playerId },
      schema: heroAdventureVillageRowSchema,
    })!;

  if (health <= 0) {
    throw new Error('Hero is dead');
  }

  if (!isHeroStationedInOwnVillage) {
    throw new Error('Hero is not stationed in his home village');
  }

  const adventureTargetTileId = database.selectValue({
    sql: 'SELECT id FROM tiles WHERE x = 0 AND y = 0;',
    schema: tileIdSchema,
  })!;

  createEvents<'troopMovementAdventure'>(database, {
    type: 'troopMovementAdventure',
    villageId,
    originTileId: tileId,
    targetTileId: adventureTargetTileId,
    troops: { HERO: 1 },
  });
});

export const changeHeroAttributes = createController(
  '/me/hero/attributes',
  'patch',
  {
    summary: 'Change hero attributes',
    requestBody: z.strictObject({
      attackPower: numberSchema.int().min(0).max(100),
      resourceProduction: numberSchema.int().min(0).max(100),
      attackBonus: numberSchema.int().min(0).max(100),
      defenceBonus: numberSchema.int().min(0).max(100),
    }),
    response: heroProductionUpdateDtoSchema,
  },
)(
  ({
    database,
    context: { playerId },
    body: { attackPower, resourceProduction, attackBonus, defenceBonus },
  }) => {
    const { tileId, villageSlug } = getHeroVillage(database, playerId);

    database.transaction(() => {
      const hero = database.selectObject({
        sql: `
          SELECT h.id, h.experience, ti.tribe,
            hsa.attack_power AS attackPower,
            hsa.resource_production AS resourceProduction,
            hsa.attack_bonus AS attackBonus,
            hsa.defence_bonus AS defenceBonus
          FROM
            heroes h
              JOIN hero_selectable_attributes hsa ON hsa.hero_id = h.id
              JOIN players p ON h.player_id = p.id
              JOIN tribe_ids ti ON p.tribe_id = ti.id
          WHERE
            p.id = $player_id
        `,
        bind: { $player_id: playerId },
        schema: heroSelectableAttributesRowSchema,
      })!;

      const { level } = calculateHeroLevel(hero.experience);

      const spentPoints =
        attackPower + resourceProduction + attackBonus + defenceBonus;

      if (spentPoints > calculateHeroAttributePoints(level)) {
        throw new Error('Not enough hero attribute points');
      }

      if (
        attackPower < hero.attackPower ||
        resourceProduction < hero.resourceProduction ||
        attackBonus < hero.attackBonus ||
        defenceBonus < hero.defenceBonus
      ) {
        throw new Error('Hero attribute points cannot be decreased');
      }

      database.exec({
        sql: `
          UPDATE hero_selectable_attributes
          SET
            attack_power = $attackPower,
            resource_production = $resourceProduction,
            attack_bonus = $attackBonus,
            defence_bonus = $defenceBonus
          WHERE
            hero_id = $hero_id
        `,
        bind: {
          $hero_id: hero.id,
          $attackPower: attackPower,
          $resourceProduction: resourceProduction,
          $attackBonus: attackBonus,
          $defenceBonus: defenceBonus,
        },
      });

      const strengthPerPoint = hero.tribe.toLowerCase() === 'romans' ? 100 : 80;
      const initialStrength = hero.tribe.toLowerCase() === 'romans' ? 100 : 80;

      updateResourceSiteResourcesAt(database, tileId, Date.now());

      database.exec({
        sql: `
          UPDATE heroes
          SET
            base_attack_power = $initialStrength + ($strengthPerPoint * $attackPower),
            attack_bonus = $attackBonus * 2, -- 0.2% * 10 (stored as integer)
            defence_bonus = $defenceBonus * 2
          WHERE
            id = $hero_id
        `,
        bind: {
          $hero_id: hero.id,
          $initialStrength: initialStrength,
          $strengthPerPoint: strengthPerPoint,
          $attackPower: attackPower,
          $attackBonus: attackBonus,
          $defenceBonus: defenceBonus,
        },
      });

      updateHeroEquipmentBonuses(database, hero.id);

      updateHeroResourceProductionEffects(database, playerId);
    });

    return { tileId, villageSlug };
  },
);

export const changeHeroResourceToProduce = createController(
  '/me/hero/resource-to-produce',
  'patch',
  {
    summary: 'Change hero resource to produce',
    requestBody: z.strictObject({
      resource: heroResourceToProduceSchema,
    }),
    response: heroProductionUpdateDtoSchema,
  },
)(({ database, context: { playerId }, body: { resource } }) => {
  const { tileId, villageSlug } = getHeroVillage(database, playerId);

  database.transaction(() => {
    database.exec({
      sql: `
        UPDATE heroes
        SET
          resource_to_produce = $resource
        WHERE
          player_id = $player_id
      `,
      bind: {
        $player_id: playerId,
        $resource: resource,
      },
    });

    updateResourceSiteResourcesAt(database, tileId, Date.now());

    updateHeroResourceProductionEffects(database, playerId);
  });

  return { tileId, villageSlug };
});

export const equipHeroItem = createController(
  '/me/hero/equipped-items',
  'patch',
  {
    summary: 'Equip hero item',
    requestBody: heroItemAmountSchema,
  },
)(({ database, context: { playerId }, body: { itemId, amount } }) => {
  database.transaction(() => {
    equipItem(database, playerId, itemId, amount);
  });
});

export const unequipHeroItem = createController(
  '/me/hero/equipped-items/:slot',
  'delete',
  {
    summary: 'Unequip hero item',
    requestParams: {
      path: z.strictObject({
        slot: heroLoadoutSlotSchema,
      }),
    },
  },
)(({ database, context: { playerId }, path: { slot } }) => {
  database.transaction(() => {
    unequipItem(database, playerId, slot);
  });
});

export const useHeroItem = createController('/me/hero/item', 'post', {
  summary: 'Use hero item',
  requestBody: heroItemAmountSchema,
})(({ database, context: { playerId }, body: { itemId, amount } }) => {
  database.transaction(() => {
    consumeItem(database, playerId, itemId, amount, Date.now());
  });
});
