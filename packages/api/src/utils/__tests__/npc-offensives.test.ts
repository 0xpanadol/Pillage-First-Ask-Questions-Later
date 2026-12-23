import { afterEach, describe, expect, test, vi } from 'vitest';
import {
  prepareTestDatabase,
  setTestBuildingLevel,
} from '@pillage-first/api/testing';
import { resolveEvent } from '../../http/events/resolve-event';
import { createEvents } from '../create-event';
import { getPlayerVillages } from '../npc-neighbours';
import {
  launchNpcOffensives,
  provokeNpcOffensive,
  retaliate,
} from '../npc-offensives';
import { getVillageFactionReputation } from '../reputation';
import { calculateMovementDuration } from '../troop-movements';
import { getReports, getTroops } from './battle-helpers';
import {
  forbidAttacksWhileAway,
  getEvents,
  mockRandom,
  NOW,
  setAggression,
  setFaction,
  setHomeTroops,
  setPopulation,
  setupNeighbours,
} from './npc-helpers';

type Database = Awaited<ReturnType<typeof prepareTestDatabase>>;

// Values for: whether a village is targeted, who attacks it, whether they only
// scout it, whether they attack instead of raiding and with how many troops.
const RAID = [0, 0, 0.99, 0.99, 0, 0.99];
const ATTACK = [0, 0, 0.99, 0, 0, 0.99];
const SCOUTING = [0, 0, 0, 0, 0];

const launch = (database: Database, rolls: number[]) => {
  using _random = mockRandom(...rolls);

  return launchNpcOffensives(
    database,
    createEvents,
    getPlayerVillages(database),
    NOW,
  );
};

const getOffensives = (database: Database) => [
  ...getEvents(database, 'troopMovementAttack'),
  ...getEvents(database, 'troopMovementRaid'),
];

afterEach(() => {
  vi.useRealTimers();
});

describe(launchNpcOffensives, () => {
  test('raids a village with half of the offensive units', async () => {
    using database = await prepareTestDatabase();
    const { home, enemy } = setupNeighbours(database);

    const targets = launch(database, RAID);

    expect(targets.map(({ id }) => id)).toStrictEqual([home.id]);

    const [offensive] = getOffensives(database);

    expect(offensive).toMatchObject({
      type: 'troopMovementRaid',
      villageId: enemy.id,
      originTileId: enemy.tileId,
      targetTileId: home.tileId,
      startsAt: NOW,
      troops: { SWORDSMAN: 50 },
    });
    expect(offensive.duration).toBe(
      calculateMovementDuration(database, offensive),
    );
    expect(getTroops(database, enemy.tileId)).toMatchObject({
      PHALANX: 100,
      SWORDSMAN: 50,
    });
  });

  test.each([
    { faction: 'npc7', troops: { SWORDSMAN: 80, GAUL_RAM: 9 } },
    {
      faction: 'npc8',
      troops: { SWORDSMAN: 80, GAUL_RAM: 9, GAUL_CATAPULT: 9 },
    },
  ] as const)(
    'brings siege units to an attack of $faction',
    async ({ faction, troops }) => {
      using database = await prepareTestDatabase();
      const { enemy } = setupNeighbours(database);

      setFaction(database, enemy.playerId, faction);
      launch(database, ATTACK);

      expect(getOffensives(database)).toMatchObject([
        { type: 'troopMovementAttack', troops },
      ]);
    },
  );

  test('never attacks a village while its faction is only unfriendly', async () => {
    using database = await prepareTestDatabase();
    const { enemy } = setupNeighbours(database);

    setFaction(database, enemy.playerId, 'npc6');
    launch(database, ATTACK);

    expect(getOffensives(database)).toMatchObject([
      { type: 'troopMovementRaid' },
    ]);
  });

  test('scouts a village without alarming anyone', async () => {
    using database = await prepareTestDatabase();
    setupNeighbours(database);

    launch(database, SCOUTING);

    expect(getOffensives(database)).toMatchObject([
      {
        type: 'troopMovementRaid',
        scoutingTarget: 'resources',
        troops: { GAUL_SCOUT: 2 },
      },
    ]);
    expect(getEvents(database, 'troopMovementReinforcements')).toHaveLength(0);
  });

  test.each([
    {
      reason: 'the player is protected',
      prepare: (database: Database) =>
        setAggression(database, 'aggressive', NOW + 1),
    },
    {
      reason: 'NPC players are peaceful',
      prepare: (database: Database) => setAggression(database, 'peaceful'),
    },
    {
      reason: 'the player is away',
      prepare: forbidAttacksWhileAway,
    },
    {
      reason: 'the attacker would be too large',
      prepare: (
        database: Database,
        { enemy }: ReturnType<typeof setupNeighbours>,
      ) => setPopulation(database, enemy.tileId, 151),
    },
    {
      reason: 'the attacker would be too small',
      prepare: (
        database: Database,
        { enemy }: ReturnType<typeof setupNeighbours>,
      ) => setPopulation(database, enemy.tileId, 24),
    },
    {
      reason: 'every faction is on good terms with the player',
      prepare: (
        database: Database,
        { enemy }: ReturnType<typeof setupNeighbours>,
      ) => setFaction(database, enemy.playerId, 'npc5'),
    },
    {
      reason: 'the attacker has nobody left to send',
      prepare: (
        database: Database,
        { enemy }: ReturnType<typeof setupNeighbours>,
      ) =>
        setHomeTroops(database, enemy.tileId, { PHALANX: 100, SWORDSMAN: 8 }),
    },
    {
      reason: 'the attacker lost their rally point',
      prepare: (
        database: Database,
        { enemy }: ReturnType<typeof setupNeighbours>,
      ) => setTestBuildingLevel(database, enemy.id, 'RALLY_POINT', 0, 39),
    },
  ])('leaves the player alone when $reason', async ({ prepare }) => {
    using database = await prepareTestDatabase();
    const neighbours = setupNeighbours(database);

    prepare(database, neighbours);

    expect(launch(database, RAID)).toStrictEqual([]);
    expect(getOffensives(database)).toHaveLength(0);
  });

  test('attacks larger targets of an aggressive game world', async () => {
    using database = await prepareTestDatabase();
    const { enemy } = setupNeighbours(database);

    setAggression(database, 'aggressive');
    setPopulation(database, enemy.tileId, 300);

    expect(launch(database, RAID)).toHaveLength(1);
  });

  test('only leaves the player alone for as long as they are away', async () => {
    using database = await prepareTestDatabase();
    setupNeighbours(database);

    vi.useFakeTimers({ now: NOW });
    forbidAttacksWhileAway(database);

    expect(launch(database, RAID)).toHaveLength(1);
  });

  test.each([
    { rolls: RAID, offensive: 'raid' },
    { rolls: ATTACK, offensive: 'attack' },
    { rolls: SCOUTING, offensive: 'scouting party' },
  ])(
    'turns an $offensive back if it arrives while the player is away',
    async ({ rolls }) => {
      using database = await prepareTestDatabase();
      const { home, enemy } = setupNeighbours(database);

      launch(database, rolls);
      forbidAttacksWhileAway(database);

      const [{ id, troops, resolvesAt, duration }] = getOffensives(database);

      resolveEvent(database, id);

      expect(getReports(database)).toHaveLength(0);
      expect(getTroops(database, home.tileId)).not.toMatchObject(troops);
      expect(getEvents(database, 'troopMovementReturn')).toMatchObject([
        {
          targetTileId: enemy.tileId,
          troops,
          startsAt: resolvesAt,
          duration,
        },
      ]);
    },
  );

  test('goes through if the player is there when it arrives', async () => {
    using database = await prepareTestDatabase();
    setupNeighbours(database);

    launch(database, RAID);
    forbidAttacksWhileAway(database);

    const [{ id, resolvesAt }] = getOffensives(database);

    vi.useFakeTimers({ now: resolvesAt });
    resolveEvent(database, id);

    expect(getReports(database)).toHaveLength(1);
  });

  test('ends up in a report of the player', async () => {
    using database = await prepareTestDatabase();
    const { home } = setupNeighbours(database);

    setHomeTroops(database, home.tileId, { PHALANX: 1 });
    launch(database, RAID);
    resolveEvent(database, getOffensives(database)[0].id);

    expect(getReports(database)).toMatchObject([
      { villageId: home.id, outcome: 'defenderFullLoss' },
    ]);
  });
});

describe(retaliate, () => {
  const provoke = (
    database: Database,
    { home, enemy }: ReturnType<typeof setupNeighbours>,
    roll: number,
    attackedVillageId = -1,
  ) => {
    const { factionId } = getVillageFactionReputation(database, enemy.id)!;

    using _random = mockRandom(roll, 0, 0.99, 0.99, 0, 0.99);

    retaliate(database, createEvents, {
      originVillageId: home.id,
      attackedVillageId,
      factionId,
      reputationLevel: 'hostile',
      timestamp: NOW,
    });
  };

  test('strikes back at the village the player attacked from', async () => {
    using database = await prepareTestDatabase();
    const neighbours = setupNeighbours(database);

    provoke(database, neighbours, 0.049);

    expect(getOffensives(database)).toMatchObject([
      {
        villageId: neighbours.enemy.id,
        targetTileId: neighbours.home.tileId,
      },
    ]);
  });

  test('is up to chance', async () => {
    using database = await prepareTestDatabase();
    const neighbours = setupNeighbours(database);

    provoke(database, neighbours, 0.05);

    expect(getOffensives(database)).toHaveLength(0);
  });

  test('is left to the neighbours of the attacked village', async () => {
    using database = await prepareTestDatabase();
    const neighbours = setupNeighbours(database);

    provoke(database, neighbours, 0, neighbours.enemy.id);

    expect(getOffensives(database)).toHaveLength(0);
  });

  test('never happens while the player is away and wants to be left alone', async () => {
    using database = await prepareTestDatabase();
    const neighbours = setupNeighbours(database);

    forbidAttacksWhileAway(database);
    provoke(database, neighbours, 0);

    expect(getOffensives(database)).toHaveLength(0);
  });

  test('never happens in a peaceful game world', async () => {
    using database = await prepareTestDatabase();
    const neighbours = setupNeighbours(database);

    setAggression(database, 'peaceful');
    provoke(database, neighbours, 0);

    expect(getOffensives(database)).toHaveLength(0);
  });
});

describe(provokeNpcOffensive, () => {
  test('ignores protection and the size of villages', async () => {
    using database = await prepareTestDatabase();
    const { home, enemy } = setupNeighbours(database);

    setAggression(database, 'peaceful', NOW + 1);
    setPopulation(database, enemy.tileId, 5000);
    provokeNpcOffensive(database, createEvents, home.id, NOW);

    expect(getOffensives(database)).toHaveLength(1);
  });

  test('fails without anyone to attack', async () => {
    using database = await prepareTestDatabase();
    const { home, enemy } = setupNeighbours(database);

    setFaction(database, enemy.playerId, 'npc1');

    expect(() => {
      provokeNpcOffensive(database, createEvents, home.id, NOW);
    }).toThrow('Nobody is able to attack this village');
  });

  test('only affects villages of the player', async () => {
    using database = await prepareTestDatabase();
    const { enemy } = setupNeighbours(database);

    expect(() => {
      provokeNpcOffensive(database, createEvents, enemy.id, NOW);
    }).toThrow('Village does not belong to player');
  });
});
