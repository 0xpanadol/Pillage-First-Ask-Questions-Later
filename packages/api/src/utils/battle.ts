import { PLAYER_ID } from '@pillage-first/game-assets/player';
import { calculateHospitalizedAmount } from '@pillage-first/game-assets/utils/hospital';
import { getUnitDefinition } from '@pillage-first/game-assets/utils/units';
import type { BattleUnit } from '@pillage-first/types/models/battle';
import type {
  CombatInput,
  CombatParticipant,
  CombatResult,
} from '@pillage-first/types/models/combat';
import type { DbFacade } from '@pillage-first/utils/facades/database';
import { calculateBattleUnitCasualties } from '@pillage-first/utils/game/combat';
import { resolveCombat } from '../combat-engine';
import type { CreateEvents, ResolverResult } from '../http/events/resolver';
import { selectVillageHospitalBuildingIdQuery } from '../queries/battle-queries';
import {
  creditEnemyCasualties,
  getLosses,
  sumUnitAmounts,
} from './battle-aftermath';
import {
  getCombatInput,
  getCrannyCapacity,
  type OffensiveMovement,
  stealResourcesFromTarget,
} from './combat';
import { getHeroIdByPlayerId, updateHeroAfterBattle } from './hero';
import { scheduleOasisRepopulation } from './oasis';
import { removeTroopWheatConsumption } from './reinforcements';
import { insertBattleReport } from './report';
import { applySiegeResults, getVillageSiege } from './siege';
import { sendTroopsHome } from './troop-movements';
import { addWoundedTroops, removeTroops } from './troops';
import { destroyVillage, isVillageDestroyed } from './village-destruction';
import { moveWorldItemsToHero } from './world-items';
import {
  type BattleTargetRow,
  hospitalBuildingIdSchema,
} from './zod/battle-schemas';

type Contingent = Pick<CombatResult['attacker'], 'units' | 'hero'> & {
  role: 'attacker' | 'defender' | 'reinforcement';
  ownerId: number | null;
  villageId: number | null;
  homeTileId: number;
};

// Only units fighting from or in their home village can be treated there.
const hospitalizeUnits = (
  database: DbFacade,
  { role, ownerId, villageId }: Contingent,
  units: BattleUnit[],
  timestamp: number,
): BattleUnit[] => {
  if (role === 'reinforcement' || ownerId !== PLAYER_ID || villageId === null) {
    return units;
  }

  const hospitalBuildingId =
    database.selectValue({
      sql: selectVillageHospitalBuildingIdQuery,
      bind: { $village_id: villageId },
      schema: hospitalBuildingIdSchema,
    }) ?? null;

  if (hospitalBuildingId === null) {
    return units;
  }

  const treatedUnits = units.map((unit) => ({
    ...unit,
    amountHospitalized: calculateHospitalizedAmount(
      getUnitDefinition(unit.unitId),
      calculateBattleUnitCasualties(unit),
      hospitalBuildingId,
    ),
  }));

  addWoundedTroops(
    database,
    villageId,
    sumUnitAmounts(treatedUnits, ({ amountHospitalized }) => {
      return amountHospitalized;
    }),
    timestamp,
  );

  return treatedUnits;
};

const applyBattleToContingent = (
  database: DbFacade,
  contingent: Contingent,
  { originTileId, targetTileId, resolvesAt }: OffensiveMovement,
  target: BattleTargetRow,
): Contingent => {
  const { role, ownerId, homeTileId, units, hero } = contingent;
  const losses = sumUnitAmounts(units, calculateBattleUnitCasualties);

  // Attackers were removed from their village when they left it.
  if (role !== 'attacker') {
    removeTroops(database, targetTileId, homeTileId, losses);
  }

  // Villages feed everyone they host. Troops in an oasis are fed from home.
  const upkeepTileId =
    role === 'attacker'
      ? originTileId
      : target.tileType === 'oasis'
        ? homeTileId
        : targetTileId;

  removeTroopWheatConsumption(database, losses, upkeepTileId, resolvesAt);

  if (hero !== null && ownerId !== null) {
    updateHeroAfterBattle(database, ownerId, hero, resolvesAt);
  }

  return {
    ...contingent,
    units: hospitalizeUnits(database, contingent, units, resolvesAt),
  };
};

// A surviving hero carries off the items of a defeated village.
const stealWorldItems = (
  database: DbFacade,
  targetTileId: number,
  attacker: Contingent,
  defenders: Contingent[],
) => {
  const isHeroStanding = attacker.units.some(({ unitId, amountAfter }) => {
    return unitId === 'HERO' && amountAfter > 0;
  });
  const isTargetDefeated = defenders.every(({ units }) => {
    return units.every(({ amountAfter }) => amountAfter === 0);
  });

  if (attacker.ownerId !== PLAYER_ID || !isHeroStanding || !isTargetDefeated) {
    return [];
  }

  return moveWorldItemsToHero(
    database,
    targetTileId,
    getHeroIdByPlayerId(database, attacker.ownerId),
  );
};

const insertPlayerBattleReports = (
  database: DbFacade,
  { type, originTileId, targetTileId, resolvesAt }: OffensiveMovement,
  target: BattleTargetRow,
  { outcome, siegeResults, statistics }: CombatResult,
  attacker: Contingent,
  defenders: Contingent[],
) => {
  const toReportParticipant = ({
    ownerId,
    homeTileId,
    units,
    hero,
  }: Contingent) => ({
    playerId: ownerId,
    tileId: homeTileId,
    units,
    hero:
      hero === null || ownerId === null
        ? null
        : { ...hero, heroId: getHeroIdByPlayerId(database, ownerId) },
  });

  const [defender, ...reinforcements] = defenders;

  const report = {
    timestamp: resolvesAt,
    originTileId,
    targetTileId,
    isRaid: type === 'troopMovementRaid',
    loot: outcome.loot,
    attackerPoints: statistics.attacker.points,
    defenderPoints: statistics.defender.points,
    loyaltyBefore: outcome.loyaltyBefore,
    loyaltyAfter: outcome.loyaltyAfter,
    conquest: outcome.conquest,
    villageDestroyed: outcome.villageDestroyed,
    trapsDestroyed: outcome.trapsDestroyed,
    rescuedUnits: outcome.rescuedUnits,
    capturedAnimals: outcome.capturedAnimals,
    stolenItems: outcome.stolenItems,
    attacker: toReportParticipant(attacker),
    defender: toReportParticipant(defender),
    reinforcements: reinforcements.map(toReportParticipant),
    siegeResults,
  };

  // Every village that took part gets its own report.
  const outcomeByVillageId = new Map<
    number,
    Parameters<typeof insertBattleReport>[1]['outcome']
  >();

  if (attacker.ownerId === PLAYER_ID) {
    outcomeByVillageId.set(
      attacker.villageId!,
      `attacker${getLosses(attacker.units)}`,
    );
  }

  if (defender.ownerId === PLAYER_ID) {
    outcomeByVillageId.set(
      target.villageId!,
      `defender${getLosses(defenders.flatMap(({ units }) => units))}`,
    );
  }

  for (const { ownerId, villageId, units } of reinforcements) {
    // A village that defends its own oasis already has a report.
    if (ownerId === PLAYER_ID && !outcomeByVillageId.has(villageId!)) {
      outcomeByVillageId.set(villageId!, `defender${getLosses(units)}`);
    }
  }

  for (const [villageId, reportOutcome] of outcomeByVillageId) {
    insertBattleReport(database, {
      ...report,
      villageId,
      outcome: reportOutcome,
    });
  }
};

const getContingents = (
  { originTileId, targetTileId }: OffensiveMovement,
  input: CombatInput,
  result: CombatResult,
) => {
  const createContingent = (
    role: Contingent['role'],
    homeTileId: number,
    { ownerId, homeVillageId }: CombatParticipant,
    { units, hero }: CombatResult['attacker'],
  ): Contingent => ({
    role,
    ownerId,
    villageId: homeVillageId,
    homeTileId,
    units,
    hero,
  });

  return {
    attacker: createContingent(
      'attacker',
      originTileId,
      input.attacker,
      result.attacker,
    ),
    defenders: [
      createContingent(
        'defender',
        targetTileId,
        input.defender,
        result.defender,
      ),
      ...input.defender.reinforcements.map((participant, index) =>
        createContingent(
          'reinforcement',
          // Reinforcements are identified by the tile they came from.
          Number(participant.id),
          participant,
          result.defender.reinforcements[index],
        ),
      ),
    ],
  };
};

export const resolveBattle = (
  database: DbFacade,
  event: OffensiveMovement,
  target: BattleTargetRow,
  createEvents: CreateEvents,
): ResolverResult => {
  const { villageId, originTileId, targetTileId, resolvesAt } = event;

  const attackedVillageId =
    target.tileType === 'oasis' ? null : target.villageId;

  const input = getCombatInput(database, event);
  const result = resolveCombat(
    input,
    {},
    attackedVillageId === null
      ? undefined
      : getVillageSiege(database, event, attackedVillageId),
  );
  const contingents = getContingents(event, input, result);

  const attacker = applyBattleToContingent(
    database,
    contingents.attacker,
    event,
    target,
  );
  const defenders = contingents.defenders.map((contingent) =>
    applyBattleToContingent(database, contingent, event, target),
  );

  const loot = stealResourcesFromTarget(
    database,
    attackedVillageId,
    targetTileId,
    resolvesAt,
    result.outcome.totalCarryCapacity,
    attackedVillageId === null
      ? 0
      : getCrannyCapacity(
          database,
          attackedVillageId,
          targetTileId,
          input.attacker,
        ),
  );

  let villageDestroyed = false;

  if (attackedVillageId !== null) {
    applySiegeResults(
      database,
      createEvents,
      attackedVillageId,
      result.siegeResults,
      resolvesAt,
    );

    villageDestroyed =
      result.siegeResults.length > 0 &&
      isVillageDestroyed(database, attackedVillageId);
  }

  if (target.tileType === 'oasis') {
    scheduleOasisRepopulation(
      createEvents,
      database,
      targetTileId,
      resolvesAt,
      'clear',
    );
  }

  const stolenItems = stealWorldItems(
    database,
    targetTileId,
    attacker,
    defenders,
  );

  const playerDefenders = defenders.filter(({ ownerId }) => {
    return ownerId === PLAYER_ID;
  });

  if (attacker.ownerId === PLAYER_ID) {
    creditEnemyCasualties(
      database,
      sumUnitAmounts(
        defenders.flatMap(({ units }) => units),
        calculateBattleUnitCasualties,
      ),
      resolvesAt,
    );
  } else if (playerDefenders.length > 0) {
    creditEnemyCasualties(
      database,
      sumUnitAmounts(attacker.units, calculateBattleUnitCasualties),
      resolvesAt,
    );
  }

  insertPlayerBattleReports(
    database,
    event,
    target,
    {
      ...result,
      outcome: { ...result.outcome, loot, stolenItems, villageDestroyed },
    },
    attacker,
    defenders,
  );

  const survivors = sumUnitAmounts(attacker.units, ({ amountAfter }) => {
    return amountAfter;
  });

  sendTroopsHome(database, createEvents, event, survivors, { loot });

  const aftermath: ResolverResult = villageDestroyed
    ? destroyVillage(database, createEvents, attackedVillageId!, resolvesAt)
    : { affectedVillageIds: [], affectedTileIds: [] };

  return {
    affectedVillageIds: [
      ...new Set([
        villageId,
        target.villageId,
        ...playerDefenders.map((defender) => defender.villageId),
        ...aftermath.affectedVillageIds,
      ]),
    ],
    affectedTileIds: [
      ...new Set([
        originTileId,
        targetTileId,
        ...playerDefenders.map(({ homeTileId }) => homeTileId),
        ...aftermath.affectedTileIds,
      ]),
    ],
  };
};
