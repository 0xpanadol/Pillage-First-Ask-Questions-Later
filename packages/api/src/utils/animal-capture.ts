import { ANIMAL_CAGE_ITEM_ID } from '@pillage-first/game-assets/utils/hunters-lodge';
import type { BattleUnit } from '@pillage-first/types/models/battle';
import {
  getTroopAmount,
  type TroopAmounts,
  troopEntries,
} from '@pillage-first/types/models/troop';
import { natureUnitIdSchema } from '@pillage-first/types/models/unit';
import type { DbFacade } from '@pillage-first/utils/facades/database';
import { randomArrayElements } from '@pillage-first/utils/random';
import type {
  CreateEvents,
  EventCreationArgs,
  ResolverResult,
} from '../http/events/resolver';
import { insertHuntingCaptureHistoryQuery } from '../queries/animal-capture-queries';
import { selectVillageIdAndTileIdQuery } from '../queries/village-queries';
import {
  getCombatParticipants,
  type MovementParticipant,
  type OffensiveMovement,
  type OffensiveMovementType,
} from './combat';
import { getHeroHealthStateAt, getHeroIdByPlayerId } from './hero';
import { getEquippedHeroItem, spendEquippedItem } from './hero-items';
import { scheduleOasisRepopulation } from './oasis';
import {
  assessCaptureAnimalCountByIdQuestCompletion,
  assessCaptureAnimalKindCountQuestCompletion,
} from './quests';
import { type CreateNewBattleReport, insertBattleReport } from './report';
import { sendTroopsHome, turnBackTroops } from './troop-movements';
import { removeTroops } from './troops';
import { getVillagePlayerId } from './village';
import {
  type BattleTargetRow,
  battleTargetRowSchema,
} from './zod/battle-schemas';

const getEquippedCageAmount = (database: DbFacade, heroId: number): number => {
  const equippedItem = getEquippedHeroItem(database, heroId, 'consumable');

  return equippedItem?.itemId === ANIMAL_CAGE_ITEM_ID ? equippedItem.amount : 0;
};

const isUnoccupiedOasis = ({ tileType, villageId }: BattleTargetRow) => {
  return tileType === 'oasis' && villageId === null;
};

export const getAnimalCaptureErrors = (
  database: DbFacade,
  {
    type,
    villageId,
    targetTileId,
    troops,
    heroOasisAnimalAction,
  }: EventCreationArgs<OffensiveMovementType>,
): string[] => {
  if (heroOasisAnimalAction !== 'capture') {
    return [];
  }

  if (type === 'troopMovementOasisOccupation') {
    return ['Animals have to be defeated to occupy an oasis'];
  }

  const errors: string[] = [];

  if (Object.keys(troops).some((unitId) => unitId !== 'HERO')) {
    errors.push('Only a hero without troops can capture animals');
  }

  const target = database.selectObject({
    sql: selectVillageIdAndTileIdQuery,
    bind: { $tile_id: targetTileId },
    schema: battleTargetRowSchema,
  });

  if (!target || !isUnoccupiedOasis(target)) {
    errors.push('Animals can only be captured in an unoccupied oasis');
  }

  const heroId = getHeroIdByPlayerId(
    database,
    getVillagePlayerId(database, villageId),
  );

  if (getEquippedCageAmount(database, heroId) === 0) {
    errors.push('Hero has no animal cages equipped');
  }

  return errors;
};

// Every animal is equally likely to end up in a cage.
const drawAnimals = (
  animals: MovementParticipant['troops'],
  cageAmount: number,
): TroopAmounts => {
  const herd = animals.flatMap(({ unitId, amount }) => {
    return Array.from({ length: amount }, () => unitId);
  });
  const captured: TroopAmounts = {};

  for (const unitId of randomArrayElements(herd, cageAmount)) {
    captured[unitId] = (captured[unitId] ?? 0) + 1;
  }

  return captured;
};

export const recordCapturedAnimals = (
  database: DbFacade,
  animals: TroopAmounts,
  playerId: number,
  timestamp: number,
): void => {
  database.exec({
    sql: insertHuntingCaptureHistoryQuery,
    bind: {
      $player_id: playerId,
      $amounts: JSON.stringify(animals),
    },
  });

  for (const [unitId] of troopEntries(animals)) {
    assessCaptureAnimalCountByIdQuestCompletion(
      database,
      natureUnitIdSchema.parse(unitId),
      timestamp,
      playerId,
    );
  }

  assessCaptureAnimalKindCountQuestCompletion(database, timestamp, playerId);
};

// Captured animals are neither casualties nor a part of the oasis anymore.
const toReportUnit = (
  { unitId, amount }: MovementParticipant['troops'][number],
  amountCaptured = 0,
): BattleUnit => ({
  unitId,
  amountBefore: amount,
  amountAfter: amount - amountCaptured,
  amountHospitalized: 0,
  amountImprisoned: amountCaptured,
  amountBandaged: 0,
  amountConsumed: 0,
});

// Cages snap shut before anyone gets to fight.
const peacefulOutcome = {
  loot: [0, 0, 0, 0],
  attackerPoints: 0,
  defenderPoints: 0,
  loyaltyBefore: null,
  loyaltyAfter: null,
  conquest: null,
  villageDestroyed: false,
  trapsDestroyed: 0,
  rescuedUnits: [],
  stolenItems: [],
  siegeResults: [],
} satisfies Partial<CreateNewBattleReport>;

export const resolveAnimalCapture = (
  database: DbFacade,
  event: OffensiveMovement,
  target: BattleTargetRow,
  createEvents: CreateEvents,
): ResolverResult => {
  // Somebody else has moved in while the hero was on their way.
  if (!isUnoccupiedOasis(target)) {
    return turnBackTroops(database, createEvents, event);
  }

  const { type, villageId, originTileId, targetTileId, resolvesAt } = event;

  const { attacker, defender } = getCombatParticipants(database, event);
  const playerId = attacker.ownerId!;
  const heroId = getHeroIdByPlayerId(database, playerId);
  const { health } = getHeroHealthStateAt(database, heroId, resolvesAt);

  const capturedAnimals = drawAnimals(
    defender.troops,
    getEquippedCageAmount(database, heroId),
  );
  const usedCageAmount = getTroopAmount(capturedAnimals);

  if (usedCageAmount > 0) {
    spendEquippedItem(database, heroId, 'consumable', usedCageAmount);
    removeTroops(database, targetTileId, targetTileId, capturedAnimals);
    recordCapturedAnimals(database, capturedAnimals, playerId, resolvesAt);
    scheduleOasisRepopulation(
      createEvents,
      database,
      targetTileId,
      resolvesAt,
      'clear',
    );
  }

  insertBattleReport(database, {
    villageId,
    timestamp: resolvesAt,
    outcome: 'attackerNoLoss',
    originTileId,
    targetTileId,
    isRaid: type === 'troopMovementRaid',
    ...peacefulOutcome,
    capturedAnimals: troopEntries(capturedAnimals).map(([unitId, amount]) => ({
      unitId: natureUnitIdSchema.parse(unitId),
      amount,
    })),
    attacker: {
      playerId,
      tileId: originTileId,
      units: attacker.troops.map((troop) => toReportUnit(troop)),
      hero: {
        heroId,
        healthBefore: health,
        healthAfter: health,
        experienceGained: 0,
        consumables:
          usedCageAmount > 0
            ? [{ itemId: ANIMAL_CAGE_ITEM_ID, amount: usedCageAmount }]
            : [],
      },
    },
    defender: {
      playerId: null,
      tileId: targetTileId,
      units: defender.troops.map((troop) =>
        toReportUnit(troop, capturedAnimals[troop.unitId]),
      ),
      hero: null,
    },
    reinforcements: [],
  });

  sendTroopsHome(database, createEvents, event, event.troops, {
    capturedAnimals,
  });

  return {
    affectedVillageIds: [villageId],
    affectedTileIds: [originTileId, targetTileId],
  };
};
