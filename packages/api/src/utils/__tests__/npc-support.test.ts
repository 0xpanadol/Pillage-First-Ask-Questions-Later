import { describe, expect, test } from 'vitest';
import {
  prepareTestDatabase,
  setTestBuildingLevel,
  setTestVillageResources,
} from '@pillage-first/api/testing';
import { resolveEvent } from '../../http/events/resolve-event';
import { createEvents } from '../create-event';
import { getHomeTroops } from '../npc-army';
import { getNpcNeighbours, getPlayerVillages } from '../npc-neighbours';
import {
  recallNpcReinforcements,
  sendNpcGift,
  sendNpcReinforcements,
} from '../npc-support';
import { calculateMovementDuration } from '../troop-movements';
import { addTroops } from '../troops';
import {
  getListings,
  getReturnMovement,
  getTroops,
  getTroopUpkeep,
  setTroopUpkeep,
} from './battle-helpers';
import {
  getEvents,
  mockRandom,
  NOW,
  setFaction,
  setHomeTroops,
  setupNeighbours,
} from './npc-helpers';

type Database = Awaited<ReturnType<typeof prepareTestDatabase>>;

const DAY = 24 * 60 * 60 * 1000;

// Values for: how generous the ally has to be, who receives the gift, who sends
// it and how much of it.
const GIFT = [0, 0, 0, 0.999_999];

describe(sendNpcReinforcements, () => {
  const askForHelp = (
    database: Database,
    attackDuration: number,
    ...rolls: number[]
  ) => {
    const [target] = getPlayerVillages(database);

    using _random = mockRandom(...rolls);

    sendNpcReinforcements(
      database,
      createEvents,
      getNpcNeighbours(database, target),
      target,
      NOW,
      attackDuration,
    );
  };

  test('defends a friend with a part of the defensive units', async () => {
    using database = await prepareTestDatabase();
    const { home, ally } = setupNeighbours(database);

    askForHelp(database, DAY, 0);

    expect(getEvents(database, 'troopMovementReinforcements')).toMatchObject([
      {
        villageId: ally.id,
        originTileId: ally.tileId,
        targetTileId: home.tileId,
        startsAt: NOW,
        troops: { PHALANX: 20 },
      },
    ]);
    expect(getHomeTroops(database, ally.tileId)).toStrictEqual({
      PHALANX: 80,
      SWORDSMAN: 100,
    });
  });

  test('only helps if the troops arrive before the attack', async () => {
    using database = await prepareTestDatabase();
    const { home, ally } = setupNeighbours(database);
    const duration = calculateMovementDuration(database, {
      type: 'troopMovementReinforcements',
      villageId: ally.id,
      originTileId: ally.tileId,
      targetTileId: home.tileId,
      troops: { PHALANX: 20 },
    });

    askForHelp(database, duration, 0);
    expect(getEvents(database, 'troopMovementReinforcements')).toHaveLength(0);

    askForHelp(database, duration + 1, 0);
    expect(getEvents(database, 'troopMovementReinforcements')).toMatchObject([
      { duration },
    ]);
  });

  test('is out of the question without a rally point', async () => {
    using database = await prepareTestDatabase();
    const { ally } = setupNeighbours(database);

    setTestBuildingLevel(database, ally.id, 'RALLY_POINT', 0, 39);
    askForHelp(database, DAY, 0);

    expect(getEvents(database, 'troopMovementReinforcements')).toHaveLength(0);
  });

  test('is up to chance', async () => {
    using database = await prepareTestDatabase();
    setupNeighbours(database);

    askForHelp(database, DAY, 0, 0.3);

    expect(getEvents(database, 'troopMovementReinforcements')).toHaveLength(0);
  });

  test('is not expected from factions that are only neutral', async () => {
    using database = await prepareTestDatabase();
    const { ally } = setupNeighbours(database);

    setFaction(database, ally.playerId, 'npc5');
    askForHelp(database, DAY, 0);

    expect(getEvents(database, 'troopMovementReinforcements')).toHaveLength(0);
  });

  test('does not send a handful of troops', async () => {
    using database = await prepareTestDatabase();
    const { ally } = setupNeighbours(database);

    setHomeTroops(database, ally.tileId, { PHALANX: 24 });
    askForHelp(database, DAY, 0);

    expect(getEvents(database, 'troopMovementReinforcements')).toHaveLength(0);
  });

  test('stations the allies in the village and tells the player', async () => {
    using database = await prepareTestDatabase();
    const { home, ally } = setupNeighbours(database);

    setTroopUpkeep(database, home.tileId, 0);
    setTroopUpkeep(database, ally.tileId, 200);
    askForHelp(database, DAY, 0);

    const [movement] = getEvents(database, 'troopMovementReinforcements');
    resolveEvent(database, movement.id);

    expect(getTroops(database, home.tileId, ally.tileId)).toStrictEqual({
      PHALANX: 20,
    });
    expect(getTroopUpkeep(database, home.tileId)).toBe(20);
    expect(getTroopUpkeep(database, ally.tileId)).toBe(180);
    expect(getListings(database)).toMatchObject([
      { type: 'movement', villageId: home.id },
    ]);
  });
});

describe(recallNpcReinforcements, () => {
  test('sends allies home once nobody attacks anymore', async () => {
    using database = await prepareTestDatabase();
    const { home, ally } = setupNeighbours(database);

    setHomeTroops(database, home.tileId, { LEGIONNAIRE: 5 });
    addTroops(database, home.tileId, ally.tileId, { PHALANX: 20 });
    setTroopUpkeep(database, home.tileId, 25);
    setTroopUpkeep(database, ally.tileId, 180);

    expect(recallNpcReinforcements(database, createEvents, NOW)).toStrictEqual({
      affectedVillageIds: [home.id],
      affectedTileIds: [home.tileId],
    });
    expect(getTroops(database, home.tileId, ally.tileId)).toStrictEqual({});
    expect(getTroops(database, home.tileId)).toStrictEqual({ LEGIONNAIRE: 5 });
    expect(getTroopUpkeep(database, home.tileId)).toBe(5);
    expect(getTroopUpkeep(database, ally.tileId)).toBe(200);

    const movement = getReturnMovement(database)!;

    expect(movement).toMatchObject({
      villageId: ally.id,
      targetTileId: ally.tileId,
      startsAt: NOW,
      troops: { PHALANX: 20 },
    });

    resolveEvent(database, movement.id);

    expect(getHomeTroops(database, ally.tileId).PHALANX).toBe(120);
  });

  test('keeps allies around while somebody is on the way', async () => {
    using database = await prepareTestDatabase();
    const { home, ally, enemy } = setupNeighbours(database);

    addTroops(database, home.tileId, ally.tileId, { PHALANX: 20 });
    createEvents<'troopMovementRaid'>(database, {
      type: 'troopMovementRaid',
      villageId: enemy.id,
      originTileId: enemy.tileId,
      targetTileId: home.tileId,
      troops: { SWORDSMAN: 5 },
      startsAt: NOW,
    });

    recallNpcReinforcements(database, createEvents, NOW);

    expect(getTroops(database, home.tileId, ally.tileId)).toStrictEqual({
      PHALANX: 20,
    });
  });
});

describe(sendNpcGift, () => {
  const setupGenerousAlly = (database: Database) => {
    const neighbours = setupNeighbours(database);
    const { ally } = neighbours;

    setTestBuildingLevel(database, ally.id, 'MARKETPLACE', 5, 32);
    setTestVillageResources(
      database,
      ally.tileId,
      { wood: 1600, clay: 1200, iron: 800, wheat: 400 },
      NOW,
    );

    return neighbours;
  };

  const askForGift = (database: Database, ...rolls: number[]) => {
    using _random = mockRandom(...rolls);

    return sendNpcGift(
      database,
      createEvents,
      getPlayerVillages(database),
      NOW,
    );
  };

  test('shares some of the resources of a friend', async () => {
    using database = await prepareTestDatabase();
    const { home, ally } = setupGenerousAlly(database);

    expect(askForGift(database, ...GIFT)?.id).toBe(home.id);
    expect(getEvents(database, 'resourceTransfer')).toMatchObject([
      {
        villageId: ally.id,
        targetVillageId: home.id,
        startsAt: NOW,
        resources: { wood: 399, clay: 299, iron: 199, wheat: 99 },
      },
    ]);
  });

  test('never sends more than the merchants can carry', async () => {
    using database = await prepareTestDatabase();
    const { ally } = setupGenerousAlly(database);

    setTestBuildingLevel(database, ally.id, 'MARKETPLACE', 1, 32);
    askForGift(database, ...GIFT);

    const [{ merchantAmount }] = getEvents(database, 'resourceTransfer');

    expect(merchantAmount).toBe(1);
  });

  test.each([
    { reason: 'nobody feels generous', rolls: [0.08] },
    { reason: 'the ally does not feel generous', rolls: [0.079, 0] },
  ])('does not happen when $reason', async ({ rolls }) => {
    using database = await prepareTestDatabase();
    const { ally } = setupGenerousAlly(database);

    setFaction(database, ally.playerId, 'npc2');

    expect(askForGift(database, ...rolls)).toBeNull();
    expect(getEvents(database, 'resourceTransfer')).toHaveLength(0);
  });

  test('is not worth it without a marketplace or enough resources', async () => {
    using database = await prepareTestDatabase();
    const { ally } = setupGenerousAlly(database);

    setTestBuildingLevel(database, ally.id, 'MARKETPLACE', 0, 32);
    expect(askForGift(database, ...GIFT)).toBeNull();

    setTestBuildingLevel(database, ally.id, 'MARKETPLACE', 5, 32);
    setTestVillageResources(
      database,
      ally.tileId,
      { wood: 0, clay: 0, iron: 0, wheat: 0 },
      NOW,
    );
    expect(askForGift(database, ...GIFT)).toBeNull();
  });

  test('has nowhere to go without a village', async () => {
    using database = await prepareTestDatabase();
    setupGenerousAlly(database);

    using _random = mockRandom(0);

    expect(sendNpcGift(database, createEvents, [], NOW)).toBeNull();
  });
});
