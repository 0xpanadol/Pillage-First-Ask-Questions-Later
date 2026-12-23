import type {
  CombatInput,
  CombatParticipant,
} from '@pillage-first/types/models/combat';
import type { GameEvent } from '@pillage-first/types/models/game-event';
import type { ResourceBundle } from '@pillage-first/types/models/resource';
import type { DbFacade } from '@pillage-first/utils/facades/database';
import { calculateComputedEffect } from '@pillage-first/utils/game/calculate-computed-effect';
import {
  calculateLootableCarryCapacity,
  distributeLoot,
} from '@pillage-first/utils/game/combat';
import { selectAllRelevantEffectsByIdQuery } from '../queries/effect-queries';
import {
  selectCombatDefensesQuery,
  selectCombatHeroQuery,
  selectCombatParticipantsQuery,
} from '../queries/troop-movement-queries';
import { getActiveBrewery } from './brewery';
import {
  getHeroEquipmentBonuses,
  getHeroHealthStateAt,
  getHeroIdByPlayerId,
} from './hero';
import { subtractResourceSiteResourcesAt } from './resource-site';
import { getTrapperCageStats } from './trapper';
import { getVillageTileId } from './village';
import {
  combatDefensesSchema,
  combatHeroRowSchema,
  combatParticipantRowSchema,
} from './zod/battle-schemas';
import { apiEffectsJsonSchema } from './zod/effect-schemas';

export type OffensiveMovementType =
  'troopMovementAttack' | 'troopMovementRaid' | 'troopMovementOasisOccupation';

export type OffensiveMovement = GameEvent<OffensiveMovementType>;

export type MovementParticipant = Omit<CombatParticipant, 'heroStats'> & {
  tileId: number;
};

export const getCombatParticipants = (
  database: DbFacade,
  { originTileId, targetTileId, troops }: OffensiveMovement,
) => {
  const rows = database.selectObjects({
    sql: selectCombatParticipantsQuery,
    bind: {
      $attackers: JSON.stringify(troops),
      $origin_tile_id: originTileId,
      $target_tile_id: targetTileId,
    },
    schema: combatParticipantRowSchema,
  });

  const groups = new Map<
    'attacker' | 'defender' | number,
    MovementParticipant
  >();

  for (const row of rows) {
    const key = row.role === 'reinforcement' ? row.tile_id : row.role;
    let participant = groups.get(key);

    if (!participant) {
      participant = {
        tileId: row.tile_id,
        ownerId: row.player_id,
        homeVillageId: row.village_id,
        tribe: row.tribe,
        troops: [],
      };

      groups.set(key, participant);
    }

    if (row.unit_id !== null && row.amount !== null) {
      participant.troops.push({
        unitId: row.unit_id,
        amount: row.amount,
        smithyImprovementLevel: row.improvement,
      });
    }
  }

  const attacker = groups.get('attacker')!;
  const defender = groups.get('defender')!;

  groups.delete('attacker');
  groups.delete('defender');

  return { attacker, defender, reinforcements: [...groups.values()] };
};

const getCombatHeroStats = (
  database: DbFacade,
  { ownerId, troops }: MovementParticipant,
  timestamp: number,
): CombatParticipant['heroStats'] => {
  if (!troops.some(({ unitId, amount }) => unitId === 'HERO' && amount > 0)) {
    return null;
  }
  const hero = database.selectObject({
    sql: selectCombatHeroQuery,
    bind: { $player_id: ownerId },
    schema: combatHeroRowSchema,
  })!;

  const { id, ...stats } = hero;
  const { health } = getHeroHealthStateAt(database, id, timestamp);
  return { ...stats, health };
};

export const getCombatInput = (
  database: DbFacade,
  event: OffensiveMovement,
): CombatInput => {
  const { attacker, defender, reinforcements } = getCombatParticipants(
    database,
    event,
  );

  const defenses =
    defender.homeVillageId === null
      ? { wallLevel: 0, residenceLevel: 0, stonemasonLevel: 0 }
      : database.selectObject({
          sql: selectCombatDefensesQuery,
          bind: { $village_id: defender.homeVillageId },
          schema: combatDefensesSchema,
        })!;

  const toParticipant = (group: MovementParticipant): CombatParticipant => ({
    ownerId: group.ownerId,
    homeVillageId: group.homeVillageId,
    tribe: group.tribe,
    troops: group.troops,
    heroStats: getCombatHeroStats(database, group, event.resolvesAt),
  });

  const trapCount =
    defender.homeVillageId === null
      ? 0
      : getTrapperCageStats(database, defender.homeVillageId).free;

  return {
    combatMode: event.type === 'troopMovementRaid' ? 'raid' : 'attack',
    attacker: {
      ...toParticipant(attacker),
      village: {
        brewery: getActiveBrewery(
          database,
          attacker.ownerId!,
          event.resolvesAt,
        ),
      },
    },
    defender: {
      ...toParticipant(defender),
      village: { ...defenses, trapCount },
      reinforcements: reinforcements.map((group) => ({
        ...toParticipant(group),
        id: String(group.tileId),
      })),
    },
  };
};

const TEUTONIC_HERO_CRANNY_REDUCTION = 20;

// Percentage of the cranny capacity that a hero finds anyway. Pouches add up with the ability of Teutons.
const getHeroCrannyReduction = (
  database: DbFacade,
  {
    ownerId,
    tribe,
    heroStats,
  }: Pick<CombatParticipant, 'ownerId' | 'tribe' | 'heroStats'>,
): number => {
  if (ownerId === null || heroStats === null) {
    return 0;
  }

  const { crannyReduction } = getHeroEquipmentBonuses(
    database,
    getHeroIdByPlayerId(database, ownerId),
    tribe,
  );

  return tribe === 'teutons'
    ? crannyReduction + TEUTONIC_HERO_CRANNY_REDUCTION
    : crannyReduction;
};

export const getCrannyCapacity = (
  database: DbFacade,
  villageId: number,
  villageTileId: number,
  attacker: Pick<CombatParticipant, 'ownerId' | 'tribe' | 'heroStats'>,
): number => {
  const effects = database.selectValue({
    sql: selectAllRelevantEffectsByIdQuery,
    bind: {
      $effect_id: 'crannyCapacity',
      $village_id: villageId,
    },
    schema: apiEffectsJsonSchema,
  })!;

  if (!effects.some(({ type }) => type === 'base')) {
    return 0;
  }

  const { total } = calculateComputedEffect(
    'crannyCapacity',
    effects,
    villageTileId,
  );

  const hiddenShare = 100 - getHeroCrannyReduction(database, attacker);

  return Math.floor((total * hiddenShare) / 100);
};

export const stealResourcesFromTarget = (
  database: DbFacade,
  targetVillageId: number | null,
  targetTileId: number,
  timestamp: number,
  carryCapacity: number,
  crannyCapacity: number,
): ResourceBundle => {
  if (carryCapacity <= 0) {
    return [0, 0, 0, 0];
  }

  if (typeof targetVillageId === 'number') {
    return subtractResourceSiteResourcesAt(
      database,
      getVillageTileId(database, targetVillageId),
      timestamp,
      ({ currentWood, currentClay, currentIron, currentWheat }) => {
        const availableResources: ResourceBundle = [
          currentWood,
          currentClay,
          currentIron,
          currentWheat,
        ];

        return distributeLoot(
          availableResources,
          calculateLootableCarryCapacity(
            availableResources,
            carryCapacity,
            crannyCapacity,
          ),
        );
      },
    );
  }

  return subtractResourceSiteResourcesAt(
    database,
    targetTileId,
    timestamp,
    ({ currentWood, currentClay, currentIron, currentWheat }) =>
      distributeLoot(
        [currentWood, currentClay, currentIron, currentWheat],
        carryCapacity,
      ),
  );
};
