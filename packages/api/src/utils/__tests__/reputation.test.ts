import { describe, expect, test } from 'vitest';
import {
  prepareTestDatabase,
  setTestBuildingLevel,
  setTestVillageResources,
} from '@pillage-first/api/testing';
import {
  GIFTED_RESOURCES_PER_REPUTATION_POINT,
  MAX_REPUTATION,
  reputationChanges,
} from '@pillage-first/game-assets/reputation';
import type { DbFacade } from '@pillage-first/utils/facades/database';
import { resolveEvent } from '../../http/events/resolve-event';
import { createEvents } from '../create-event';
import { changeVillageFactionReputation } from '../reputation';
import { attack, raid } from './battle-helpers';
import {
  getEvents,
  getReputation,
  mockRandom,
  setFaction,
  setHomeTroops,
  setReputation,
  setupNeighbours,
} from './npc-helpers';

const START = 50_000;

const setup = (database: DbFacade) => {
  const neighbours = setupNeighbours(database);

  setReputation(database, 'npc7', START);
  setHomeTroops(database, neighbours.enemy.tileId, { GAUL_SCOUT: 1 });

  return neighbours;
};

describe(changeVillageFactionReputation, () => {
  test('changes how the faction of a village sees the player', async () => {
    using database = await prepareTestDatabase();
    const { enemy } = setup(database);
    const otherReputation = getReputation(database, 'npc1');

    expect(
      changeVillageFactionReputation(database, enemy.id, -100),
    ).toMatchObject({ reputation: START - 100 });
    expect(getReputation(database, 'npc7')).toBe(START - 100);
    expect(getReputation(database, 'npc1')).toBe(otherReputation);
  });

  test('stays within its limits', async () => {
    using database = await prepareTestDatabase();
    const { enemy } = setup(database);

    changeVillageFactionReputation(database, enemy.id, -MAX_REPUTATION);
    expect(getReputation(database, 'npc7')).toBe(0);

    changeVillageFactionReputation(database, enemy.id, 2 * MAX_REPUTATION);
    expect(getReputation(database, 'npc7')).toBe(MAX_REPUTATION);
  });
});

describe('hostile acts', () => {
  test.each([
    { act: 'raid', send: raid },
    { act: 'attack', send: attack },
  ] as const)('of the player cost reputation: $act', async ({ act, send }) => {
    using database = await prepareTestDatabase();
    const { home, enemy } = setup(database);

    send(database, home, enemy.tileId, { PHALANX: 10 });

    expect(getReputation(database, 'npc7')).toBe(
      START + reputationChanges[act],
    );
  });

  test('include scouting, but only if somebody notices', async () => {
    using database = await prepareTestDatabase();
    const { home, enemy } = setup(database);
    const scout = () => {
      raid(
        database,
        home,
        enemy.tileId,
        { GAUL_SCOUT: 10 },
        {
          scoutingTarget: 'resources',
        },
      );
    };

    scout();
    expect(getReputation(database, 'npc7')).toBe(
      START + reputationChanges.scouting,
    );

    setHomeTroops(database, enemy.tileId, { PHALANX: 1 });
    scout();
    expect(getReputation(database, 'npc7')).toBe(
      START + reputationChanges.scouting,
    );
  });

  test('of NPC players do not change anything', async () => {
    using database = await prepareTestDatabase();
    const { home, enemy } = setup(database);

    raid(database, enemy, home.tileId, { PHALANX: 10 });

    expect(getReputation(database, 'npc7')).toBe(START);
  });

  test('may provoke other villages of the same faction', async () => {
    using database = await prepareTestDatabase();
    const { home, ally, enemy } = setup(database);

    setFaction(database, ally.playerId, 'npc7');
    setReputation(database, 'npc7', 36_100);

    using _random = mockRandom(0);

    raid(database, home, enemy.tileId, { PHALANX: 10 });

    expect(getEvents(database, 'troopMovementAttack')).toMatchObject([
      { villageId: ally.id, targetTileId: home.tileId },
    ]);
  });
});

describe('resources sent by the player', () => {
  test.each([
    {
      type: 'gifts',
      isTraded: false,
      gain: Math.floor(520 / GIFTED_RESOURCES_PER_REPUTATION_POINT),
    },
    { type: 'traded resources', isTraded: true, gain: 0 },
  ])('$type change reputation by $gain', async ({ isTraded, gain }) => {
    using database = await prepareTestDatabase();
    const { home, enemy } = setup(database);

    setTestBuildingLevel(database, home.id, 'MARKETPLACE', 10, 32);
    setTestVillageResources(
      database,
      home.tileId,
      { wood: 700, clay: 700, iron: 700, wheat: 700 },
      Date.now(),
    );
    createEvents<'resourceTransfer'>(database, {
      type: 'resourceTransfer',
      villageId: home.id,
      originTileId: home.tileId,
      targetTileId: enemy.tileId,
      targetVillageId: enemy.id,
      resources: { wood: 300, clay: 200, iron: 0, wheat: 20 },
      merchantAmount: 1,
      repeatRemaining: 0,
      repeatResources: { wood: 300, clay: 200, iron: 0, wheat: 20 },
      ...(isTraded && { tradeOfferVillageId: enemy.id }),
    });

    const [transfer] = getEvents(database, 'resourceTransfer');
    resolveEvent(database, transfer.id);

    expect(getReputation(database, 'npc7')).toBe(START + gain);
  });
});
