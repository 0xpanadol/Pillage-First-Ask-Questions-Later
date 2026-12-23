import { PLAYER_ID } from '@pillage-first/game-assets/player';
import { calculateHospitalizedAmount } from '@pillage-first/game-assets/utils/hospital';
import { getUnitDefinition } from '@pillage-first/game-assets/utils/units';
import type { BattleUnit } from '@pillage-first/types/models/battle';
import type {
  CombatInput,
  CombatParticipant,
  CombatResult,
} from '@pillage-first/types/models/combat';
import type { ResourceBundle } from '@pillage-first/types/models/resource';
import {
  getTroopAmount,
  type TroopAmounts,
} from '@pillage-first/types/models/troop';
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
import {
  attemptConquest,
  type BattleAftermath,
  getAdministrators,
} from './conquest';
import { getHeroIdByPlayerId, updateHeroAfterBattle } from './hero';
import { reactToHostileAct } from './npc-reactions';
import { scheduleNpcRecovery } from './npc-recovery';
import { scheduleOasisRepopulation } from './oasis';
import { removeTroopWheatConsumption } from './reinforcements';
import { insertBattleReport } from './report';
import { addResourceSiteResourcesAt } from './resource-site';
import { applySiegeResults, getVillageSiege } from './siege';
import {
  changeTrapperCageAmount,
  rescuePrisoners,
  trapTroops,
} from './trapper';
import { sendTroopsHome } from './troop-movements';
import { addWoundedTroops, removeTroops } from './troops';
import { conquerVillage } from './village-conquest';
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

// A surviving hero carries off the items of a defeated village. Once a village
// is conquered, they are handed over anyway.
const stealWorldItems = (
  database: DbFacade,
  targetTileId: number,
  attackerId: number | null,
  { survivors, isTargetDefeated }: BattleAftermath,
  isVillageConquered: boolean,
) => {
  const isHeroVictorious = survivors.HERO !== undefined && isTargetDefeated;

  if (attackerId !== PLAYER_ID || !(isHeroVictorious || isVillageConquered)) {
    return [];
  }

  return moveWorldItemsToHero(
    database,
    targetTileId,
    getHeroIdByPlayerId(database, attackerId),
  );
};

// The administrator that wins a village over stays there for good.
const consumeAdministrator = (
  database: DbFacade,
  { originTileId, resolvesAt }: OffensiveMovement,
  attacker: Contingent,
  survivors: TroopAmounts,
): Contingent => {
  const [{ definition }] = getAdministrators(survivors);

  removeTroopWheatConsumption(
    database,
    { [definition.id]: 1 },
    originTileId,
    resolvesAt,
  );

  return {
    ...attacker,
    units: attacker.units.map((unit) => {
      return unit.unitId === definition.id
        ? { ...unit, amountAfter: unit.amountAfter - 1, amountConsumed: 1 }
        : unit;
    }),
  };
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

// Traps hold on to whoever they caught. A victorious attack also opens those
// that already held someone of the same player.
const resolveTraps = (
  database: DbFacade,
  createEvents: CreateEvents,
  { type, originTileId, resolvesAt }: OffensiveMovement,
  attackedVillageId: number | null,
  attacker: Contingent,
  { survivors, isTargetDefeated }: BattleAftermath,
  trapsDestroyed: number,
) => {
  if (attackedVillageId !== null) {
    trapTroops(
      database,
      attackedVillageId,
      originTileId,
      sumUnitAmounts(attacker.units, (unit) => unit.amountImprisoned),
    );
    changeTrapperCageAmount(database, attackedVillageId, -trapsDestroyed);
  }

  if (
    attackedVillageId === null ||
    type !== 'troopMovementAttack' ||
    !isTargetDefeated ||
    getTroopAmount(survivors) === 0
  ) {
    return {
      trapsDestroyed,
      rescuedUnits: [],
      affectedVillageIds: [],
      affectedTileIds: [],
    };
  }

  const { cagesDestroyed, ...rescue } = rescuePrisoners(
    database,
    createEvents,
    attackedVillageId,
    attacker.ownerId,
    resolvesAt,
  );

  return { ...rescue, trapsDestroyed: trapsDestroyed + cagesDestroyed };
};

// An army that stays in a village has no use for its loot.
const leaveLoot = (
  database: DbFacade,
  { targetTileId, resolvesAt }: OffensiveMovement,
  stolenResources: ResourceBundle,
): ResourceBundle => {
  addResourceSiteResourcesAt(
    database,
    targetTileId,
    resolvesAt,
    stolenResources,
  );

  return [0, 0, 0, 0];
};

const getSurvivors = ({ units }: Contingent): TroopAmounts => {
  return sumUnitAmounts(units, ({ amountAfter }) => amountAfter);
};

const getHostileAct = ({ type }: OffensiveMovement, isVillageLost: boolean) => {
  if (isVillageLost) {
    return 'villageLoss';
  }

  return type === 'troopMovementRaid' ? 'raid' : 'attack';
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

  const army = applyBattleToContingent(
    database,
    contingents.attacker,
    event,
    target,
  );
  const defenders = contingents.defenders.map((contingent) =>
    applyBattleToContingent(database, contingent, event, target),
  );

  const stolenResources = stealResourcesFromTarget(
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

  const aftermath: BattleAftermath = {
    survivors: getSurvivors(army),
    isTargetDefeated: defenders.every(({ units }) => {
      return units.every(({ amountAfter }) => amountAfter === 0);
    }),
  };

  const traps = resolveTraps(
    database,
    createEvents,
    event,
    attackedVillageId,
    army,
    aftermath,
    result.outcome.trapsDestroyed,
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

  const conquestAttempt = attemptConquest(
    database,
    event,
    target,
    aftermath,
    villageDestroyed,
  );
  const isVillageConquered =
    attackedVillageId !== null && conquestAttempt.conquest?.succeeded === true;

  const attacker = isVillageConquered
    ? consumeAdministrator(database, event, army, aftermath.survivors)
    : army;
  const loot = isVillageConquered
    ? leaveLoot(database, event, stolenResources)
    : stolenResources;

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
    attacker.ownerId,
    aftermath,
    isVillageConquered,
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
      outcome: {
        ...result.outcome,
        ...conquestAttempt,
        loot,
        stolenItems,
        villageDestroyed,
        trapsDestroyed: traps.trapsDestroyed,
        rescuedUnits: traps.rescuedUnits,
      },
    },
    attacker,
    defenders,
  );

  const survivors = getSurvivors(attacker);

  if (!isVillageConquered) {
    sendTroopsHome(database, createEvents, event, survivors, { loot });
  }

  if (attacker.ownerId === PLAYER_ID && target.villageId !== null) {
    reactToHostileAct(database, createEvents, {
      act: getHostileAct(event, isVillageConquered || villageDestroyed),
      originVillageId: villageId,
      attackedVillageId: target.villageId,
      timestamp: resolvesAt,
    });
  }

  const villageLoss = isVillageConquered
    ? conquerVillage(
        database,
        createEvents,
        event,
        attackedVillageId,
        survivors,
      )
    : villageDestroyed
      ? destroyVillage(database, createEvents, attackedVillageId!, resolvesAt)
      : { affectedVillageIds: [], affectedTileIds: [] };

  scheduleNpcRecovery(
    database,
    createEvents,
    [attacker, ...defenders].map((contingent) => contingent.villageId),
    resolvesAt,
  );

  return {
    affectedVillageIds: [
      ...new Set([
        villageId,
        target.villageId,
        ...playerDefenders.map((defender) => defender.villageId),
        ...traps.affectedVillageIds,
        ...villageLoss.affectedVillageIds,
      ]),
    ],
    affectedTileIds: [
      ...new Set([
        originTileId,
        targetTileId,
        ...playerDefenders.map(({ homeTileId }) => homeTileId),
        ...traps.affectedTileIds,
        ...villageLoss.affectedTileIds,
      ]),
    ],
  };
};
