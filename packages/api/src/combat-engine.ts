import { wallDefenceByTribe } from '@pillage-first/game-assets/buildings';
import {
  BREWS,
  calculateBrewAttackBonus,
} from '@pillage-first/game-assets/utils/brewery';
import { getBuildingDefinition } from '@pillage-first/game-assets/utils/buildings';
import { sortTroopsByUnitOrder } from '@pillage-first/game-assets/utils/troops';
import { getUnitDefinition } from '@pillage-first/game-assets/utils/units';
import { getWallBuildingId } from '@pillage-first/game-assets/village';
import type {
  BattleSiegeResult,
  BattleUnit,
} from '@pillage-first/types/models/battle';
import type { BuildingId } from '@pillage-first/types/models/building';
import type { BuildingField } from '@pillage-first/types/models/building-field';
import type {
  CombatInput,
  CombatParticipant,
  CombatResult,
  CombatTroop,
} from '@pillage-first/types/models/combat';
import type { CatapultTarget } from '@pillage-first/types/models/game-event';
import {
  addCombatUnitStatistics,
  applyCombatEffects,
  type CombatEffects,
  calculateCombatLossRates,
  calculateSiegePower,
  calculateTrapEscapeCasualties,
  calculateTroopStrength,
  canCatapultsHitBuilding,
  createCombatStatistics,
  getBuildingDefence,
  getCatapultTargetBuildingIds,
  getCatapultTargetCount,
  getEffectiveWallLevel,
  getWallLevelAfterAttack,
  getWorkingSiegePower,
} from '@pillage-first/utils/game/combat';

type BattleEffects = {
  attacker?: CombatEffects;

  // Defender effects apply at the battle site, including to reinforcements.
  defender?: CombatEffects;
  reinforcements?: ReadonlyMap<string, CombatEffects>;
};

const prepareTroops = ({ troops }: CombatParticipant, trapCount = 0) => {
  const troopsByUnitId = new Map<CombatTroop['unitId'], CombatTroop>();
  let count = 0;

  for (const troop of troops) {
    const { unitId, amount } = troop;
    count += amount;

    const existing = troopsByUnitId.get(unitId);
    if (!existing || existing.amount === 0) {
      troopsByUnitId.set(unitId, troop);
    } else if (amount > 0) {
      troopsByUnitId.set(unitId, {
        ...existing,
        amount: existing.amount + amount,
      });
    }
  }

  const traps = Math.min(trapCount, count);
  const groupedTroops = [...troopsByUnitId.values()];
  // Use the game unit order so proportional trap allocation rounds consistently.
  const orderedTroops =
    traps > 0 && traps < count
      ? sortTroopsByUnitOrder(groupedTroops)
      : groupedTroops;

  let processed = 0;
  let trapped = 0;

  const units = orderedTroops.map(
    ({ unitId, amount, smithyImprovementLevel }) => {
      const definition = getUnitDefinition(unitId);
      processed += amount;

      // Allocate traps proportionally, rounding cumulative counts to use every trap.
      const cumulativeTrapped =
        traps > 0 ? Math.round((processed / count) * traps) : 0;
      const amountImprisoned = cumulativeTrapped - trapped;
      trapped = cumulativeTrapped;

      return {
        definition,
        smithyImprovementLevel,
        amount,
        amountImprisoned,
        fighting: amount - amountImprisoned,
      };
    },
  );

  return { units, fightingCount: count - traps, traps };
};

type PreparedTroops = ReturnType<typeof prepareTroops>['units'];

type HitBuilding = {
  fieldId: BuildingField['id'];
  buildingId: BuildingId;
  level: number;
};

type CatapultTargetFinder = (index: number) => {
  requestedBuildingId: BuildingId | null;
  targeting: BattleSiegeResult['targeting'];
  building: HitBuilding | undefined;
};

export type VillageSiege = {
  catapultTargets: CatapultTarget[];
  buildingFields: HitBuilding[];
};

const getRandomElement = <T>(elements: readonly T[]): T | undefined => {
  return elements[Math.floor(Math.random() * elements.length)];
};

// The preview has no village inventory. Every targeted building is assumed to
// stand somewhere, and repeated hits share a simulated slot.
const createSimulatedTargetFinder = (
  targets: NonNullable<CombatInput['catapultTargets']>,
  eligibleBuildingIds: BuildingId[],
  isAimDisrupted: boolean,
): CatapultTargetFinder => {
  const hitBuildings = new Map<BuildingId, HitBuilding>();

  return (index) => {
    const { buildingId, level } = targets[index];
    const requestedBuildingId = buildingId === 'random' ? null : buildingId;
    const targeting = isAimDisrupted
      ? 'brewery'
      : requestedBuildingId === null
        ? 'random'
        : 'selected';
    const actualBuildingId =
      targeting === 'selected'
        ? eligibleBuildingIds.find((id) => id === buildingId)
        : getRandomElement(
            eligibleBuildingIds.filter(
              (id) =>
                getBuildingDefinition(id).maxLevel >= level &&
                hitBuildings.get(id)?.level !== 0,
            ),
          );

    if (!actualBuildingId) {
      return { requestedBuildingId, targeting, building: undefined };
    }

    let building = hitBuildings.get(actualBuildingId);

    if (!building) {
      building = {
        fieldId: index + 1,
        buildingId: actualBuildingId,
        level: Math.min(
          level,
          getBuildingDefinition(actualBuildingId).maxLevel,
        ),
      };
      hitBuildings.set(actualBuildingId, building);
    }

    return {
      requestedBuildingId,
      targeting,
      building: building.level > 0 ? building : undefined,
    };
  };
};

// Catapults hit something else when the requested building isn't in the village.
const createVillageTargetFinder = (
  { catapultTargets, buildingFields }: VillageSiege,
  isAimDisrupted: boolean,
): CatapultTargetFinder => {
  const buildings = buildingFields
    .filter(({ buildingId }) => canCatapultsHitBuilding(buildingId))
    .map((buildingField) => ({ ...buildingField }));

  return (index) => {
    const target = catapultTargets[index];
    const requestedBuildingId = target === 'random' ? null : target;
    const standingBuildings = buildings.filter(({ level }) => level > 0);

    if (isAimDisrupted || requestedBuildingId === null) {
      return {
        requestedBuildingId,
        targeting: isAimDisrupted ? 'brewery' : 'random',
        building: getRandomElement(standingBuildings),
      };
    }

    const requestedBuilding = getRandomElement(
      standingBuildings.filter(
        ({ buildingId }) => buildingId === requestedBuildingId,
      ),
    );

    return {
      requestedBuildingId,
      targeting: requestedBuilding ? 'selected' : 'fallback',
      building: requestedBuilding ?? getRandomElement(standingBuildings),
    };
  };
};

const resolveCatapultTargets = (
  targetCount: number,
  findTarget: CatapultTargetFinder,
  workingPower: number,
): BattleSiegeResult[] => {
  const powerPerTarget = workingPower / targetCount;

  return Array.from({ length: targetCount }, (_, index) => {
    const { requestedBuildingId, targeting, building } = findTarget(index);

    if (!building) {
      return {
        requestedBuildingId,
        targeting,
        buildingId: null,
        fieldId: null,
        levelBefore: null,
        levelAfter: null,
        outcome: 'no-target',
        reason: 'target-missing',
      };
    }

    const { buildingId, fieldId, level: levelBefore } = building;
    const buildingStrength = levelBefore * (levelBefore + 1) + 1;
    let levelAfter = levelBefore;

    for (let nextLevel = 0; nextLevel < levelBefore; nextLevel += 1) {
      const requiredPower =
        (buildingStrength - nextLevel * (nextLevel + 1)) / 8;
      if (powerPerTarget >= requiredPower) {
        levelAfter = nextLevel;
        break;
      }
    }

    building.level = levelAfter;

    return {
      requestedBuildingId,
      targeting,
      buildingId,
      fieldId,
      levelBefore,
      levelAfter,
      outcome:
        levelAfter === 0
          ? 'destroyed'
          : levelAfter < levelBefore
            ? 'damaged'
            : 'undamaged',
      reason: levelAfter === levelBefore ? 'insufficient-power' : null,
    };
  });
};

const resolveParticipant = (
  { tribe, heroStats }: CombatParticipant,
  troops: PreparedTroops,
  lossRate: number,
): CombatResult['attacker'] => {
  const heroTroop = troops.find(
    ({ definition, amount }) => definition.id === 'HERO' && amount > 0,
  );

  let hero: CombatResult['attacker']['hero'] = null;

  if (heroTroop && heroStats) {
    const damage = Math.max(
      0,
      Math.round(lossRate * 100) - heroStats.damageReduction,
    );

    hero = {
      healthBefore: heroStats.health,
      healthAfter:
        heroTroop.fighting === 0
          ? heroStats.health
          : lossRate === 1 || damage >= 90
            ? 0
            : Math.max(0, heroStats.health - damage),
      experienceGained: 0,
      consumables: [],
    };
  }

  const units: BattleUnit[] = troops.map(
    ({ definition, amount, amountImprisoned, fighting }) => {
      const { id } = definition;

      return {
        unitId: id,
        amountBefore: amount,
        amountAfter:
          id === 'HERO' && hero
            ? hero.healthAfter > 0
              ? fighting
              : 0
            : fighting - Math.round(fighting * lossRate),
        amountImprisoned,
        amountHospitalized: 0,
        amountBandaged: 0,
        amountConsumed: 0,
      };
    },
  );

  return { tribe, hero, units };
};

const calculateParticipantStatistics = (
  units: readonly BattleUnit[],
  troops: PreparedTroops,
) => {
  const statistics = createCombatStatistics();

  for (let index = 0; index < units.length; index += 1) {
    addCombatUnitStatistics(statistics, units[index], troops[index].definition);
  }

  return statistics;
};

export const resolveCombat = (
  { combatMode, attacker, defender, catapultTargets }: CombatInput,
  effects: BattleEffects = {},
  villageSiege?: VillageSiege,
): CombatResult => {
  const attackingTroops = prepareTroops(
    attacker,
    defender.tribe === 'gauls' ? defender.village.trapCount : 0,
  );
  const defenders = [defender, ...defender.reinforcements];
  const defendingTroops = defenders.map((participant) =>
    prepareTroops(participant),
  );

  const { infantry, cavalry } = calculateTroopStrength(
    attackingTroops.units,
    attacker.heroStats,
    'attacker',
  );
  const troopAttack = infantry + cavalry;
  const cavalryShare =
    troopAttack > 0 ? Math.round((cavalry / troopAttack) * 10_000) / 10_000 : 0;

  const natarianBonus =
    attacker.heroStats &&
    defender.tribe === 'natars' &&
    attackingTroops.units.some(
      ({ definition, fighting }) => definition.id === 'HERO' && fighting > 0,
    )
      ? attacker.heroStats.natarianAttackBonus
      : 0;
  const { brewery } = attacker.village;
  const brewBonus =
    brewery === null
      ? 0
      : calculateBrewAttackBonus(brewery.brew, brewery.level);
  const attack = attackingTroops.fightingCount
    ? applyCombatEffects(troopAttack, 'attack', effects.attacker) *
      (1 + natarianBonus / 100) *
      (1 + brewBonus / 100)
    : 0;

  let infantryDefence = 0;
  let cavalryDefence = 0;
  let unitCount = attackingTroops.fightingCount;

  for (const [index, participant] of defenders.entries()) {
    const troops = defendingTroops[index];
    const strength = calculateTroopStrength(
      troops.units,
      participant.heroStats,
      'defender',
    );
    const reinforcement = defender.reinforcements[index - 1];
    const context =
      reinforcement && effects.reinforcements?.get(reinforcement.id);

    infantryDefence += applyCombatEffects(
      applyCombatEffects(strength.infantry, 'infantryDefence', context),
      'defence',
      context,
    );
    cavalryDefence += applyCombatEffects(
      applyCombatEffects(strength.cavalry, 'cavalryDefence', context),
      'defence',
      context,
    );
    unitCount += troops.fightingCount;
  }

  const { wallLevel, residenceLevel, stonemasonLevel = 0 } = defender.village;
  const defenceAtWallLevel = (effectiveWallLevel: number) => {
    const { flatDefence, wallMultiplier } = getBuildingDefence(
      defender.tribe,
      wallLevel,
      residenceLevel,
      effectiveWallLevel,
    );

    const staticDefence = flatDefence + 10;
    const infantry = applyCombatEffects(
      infantryDefence + staticDefence,
      'infantryDefence',
      effects.defender,
    );
    const cavalry = applyCombatEffects(
      cavalryDefence + staticDefence,
      'cavalryDefence',
      effects.defender,
    );
    const weightedDefence = infantry + (cavalry - infantry) * cavalryShare;

    return (
      applyCombatEffects(
        applyCombatEffects(weightedDefence, 'defence', effects.defender),
        'defenceBonus',
        effects.defender,
      ) * wallMultiplier
    );
  };

  const originalDefence = defenceAtWallLevel(wallLevel);
  const ramPower =
    combatMode === 'attack' && wallLevel > 0
      ? calculateSiegePower(attackingTroops.units, 'siege-ram')
      : 0;
  const requestedTargetCount =
    combatMode === 'attack' && defender.tribe !== 'nature'
      ? ((villageSiege?.catapultTargets ?? catapultTargets)?.length ?? 0)
      : 0;
  const catapultPower =
    requestedTargetCount > 0
      ? calculateSiegePower(attackingTroops.units, 'siege-catapult')
      : 0;
  let buildingDurability = 1;
  if (ramPower > 0 || catapultPower > 0) {
    const stonemasonDurability =
      getBuildingDefinition('STONEMASON')
        .effects(defender.tribe)
        .find(({ effectId }) => effectId === 'buildingDurability')
        ?.valuesPerLevel[stonemasonLevel] ?? 1;
    buildingDurability = Math.max(
      1,
      applyCombatEffects(
        stonemasonDurability,
        'buildingDurability',
        effects.defender,
      ),
    );
  }

  const siegeResults: BattleSiegeResult[] = [];

  let defence = originalDefence;

  if (ramPower > 0) {
    const durability =
      wallDefenceByTribe[defender.tribe].durability * buildingDurability;
    const effectiveLevel = getEffectiveWallLevel(
      wallLevel,
      durability,
      ramPower,
      attack,
      originalDefence,
    );
    defence =
      effectiveLevel === wallLevel
        ? originalDefence
        : defenceAtWallLevel(effectiveLevel);

    const buildingId = getWallBuildingId(defender.tribe);
    const fieldId = 40;
    const levelAfter = getWallLevelAfterAttack(
      wallLevel,
      durability,
      ramPower,
      attack,
      defence,
      unitCount,
    );

    siegeResults.push({
      requestedBuildingId: buildingId,
      targeting: 'selected',
      buildingId,
      fieldId,
      levelBefore: wallLevel,
      levelAfter,
      outcome:
        levelAfter === 0
          ? 'destroyed'
          : levelAfter < wallLevel
            ? 'damaged'
            : 'undamaged',
      reason: levelAfter === wallLevel ? 'insufficient-power' : null,
    });
  }

  const lossRates =
    attackingTroops.fightingCount === 0
      ? { attacker: 0, defender: 0 }
      : calculateCombatLossRates(
          combatMode,
          Math.round(attack),
          Math.round(defence),
          unitCount,
        );

  const attackerLossRate =
    attackingTroops.fightingCount === 1 &&
    attack < 83 &&
    defender.tribe !== 'nature'
      ? 1
      : lossRates.attacker;

  const resolvedAttacker = resolveParticipant(
    attacker,
    attackingTroops.units,
    attackerLossRate,
  );

  const trapsDestroyed =
    combatMode === 'attack' &&
    lossRates.defender === 1 &&
    resolvedAttacker.units.some(({ amountAfter }) => amountAfter > 0)
      ? attackingTroops.traps
      : 0;

  if (trapsDestroyed > 0) {
    for (const unit of resolvedAttacker.units) {
      unit.amountAfter +=
        unit.amountImprisoned -
        calculateTrapEscapeCasualties(unit.amountImprisoned);
      unit.amountImprisoned = 0;
    }
  }

  const resolvedDefenders = defenders.map((participant, index) =>
    resolveParticipant(
      participant,
      defendingTroops[index].units,
      lossRates.defender,
    ),
  );

  const attackerStatistics = calculateParticipantStatistics(
    resolvedAttacker.units,
    attackingTroops.units,
  );
  const statisticsByDefender = resolvedDefenders.map(({ units }, index) =>
    calculateParticipantStatistics(units, defendingTroops[index].units),
  );

  const defenderStatistics = createCombatStatistics();

  for (const statistics of statisticsByDefender) {
    defenderStatistics.supplyBefore += statistics.supplyBefore;
    defenderStatistics.supplyLost += statistics.supplyLost;
    defenderStatistics.resourcesLost += statistics.resourcesLost;
    for (const [index, loss] of statistics.resourcesLostByType.entries()) {
      defenderStatistics.resourcesLostByType[index] += loss;
    }
  }

  if (
    attacker.heroStats &&
    resolvedAttacker.hero &&
    attackingTroops.units.some(
      ({ definition, fighting }) => definition.id === 'HERO' && fighting > 0,
    )
  ) {
    resolvedAttacker.hero.experienceGained = Math.round(
      defenderStatistics.supplyLost *
        (1 + attacker.heroStats.experienceModifier / 100),
    );
  }

  for (const [index, { hero }] of resolvedDefenders.entries()) {
    const { heroStats } = defenders[index];

    if (hero && heroStats && defenderStatistics.supplyBefore > 0) {
      const { supplyBefore } = statisticsByDefender[index];

      hero.experienceGained = Math.round(
        attackerStatistics.supplyLost *
          (supplyBefore / defenderStatistics.supplyBefore) *
          (1 + heroStats.experienceModifier / 100),
      );
    }
  }

  let totalCarryCapacity = 0;

  for (let index = 0; index < resolvedAttacker.units.length; index += 1) {
    totalCarryCapacity +=
      resolvedAttacker.units[index].amountAfter *
      attackingTroops.units[index].definition.unitCarryCapacity;
  }

  if (catapultPower > 0) {
    let fightingCatapultCount = 0;

    for (const { definition, fighting } of attackingTroops.units) {
      if (definition.tier === 'siege-catapult') {
        fightingCatapultCount += fighting;
      }
    }

    const isAimDisrupted =
      brewery !== null && !BREWS[brewery.brew].canCatapultsAim;

    siegeResults.push(
      ...resolveCatapultTargets(
        Math.min(
          requestedTargetCount,
          getCatapultTargetCount(20, fightingCatapultCount),
        ),
        villageSiege
          ? createVillageTargetFinder(villageSiege, isAimDisrupted)
          : createSimulatedTargetFinder(
              catapultTargets!,
              getCatapultTargetBuildingIds(20, defender.tribe),
              isAimDisrupted,
            ),
        getWorkingSiegePower(catapultPower, attack, defence) /
          buildingDurability,
      ),
    );
  }

  return {
    attacker: resolvedAttacker,
    defender: {
      ...resolvedDefenders[0],
      reinforcements: defender.reinforcements.map(({ id }, index) => ({
        id,
        ...resolvedDefenders[index + 1],
      })),
    },
    outcome: {
      loot: [0, 0, 0, 0],
      totalCarryCapacity,
      loyaltyBefore: null,
      loyaltyAfter: null,
      conquest: null,
      villageDestroyed: false,
      trapsDestroyed,
      rescuedUnits: [],
      capturedAnimals: [],
      stolenItems: [],
    },
    siegeResults,
    statistics: {
      attacker: { ...attackerStatistics, points: Math.round(attack) },
      defender: { ...defenderStatistics, points: Math.round(defence) },
    },
  };
};
