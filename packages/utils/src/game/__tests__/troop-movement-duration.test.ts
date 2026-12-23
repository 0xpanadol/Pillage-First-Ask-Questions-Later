import { describe, expect, test } from 'vitest';
import {
  getUnitDefinition,
  getUnitsByTribe,
} from '@pillage-first/game-assets/utils/units';
import {
  unitSpeedAfter20FieldsHeroBonusEffectMock,
  unitSpeedHeroBonusEffectMock,
} from '@pillage-first/mocks/effect';
import type { Effect } from '@pillage-first/types/models/effect';
import type { TroopAmounts } from '@pillage-first/types/models/troop';
import type { Village } from '@pillage-first/types/models/village';
import { coordinatesToTileId } from '../../map';
import { calculateTravelDuration } from '../troop-movement-duration';

const origin: Village['coordinates'] = { x: 0, y: 0 };
const mapSize = 100;
const originTileId = coordinatesToTileId(origin, mapSize);
const hero = {
  speed: 7,
  mountedArmySpeedBonus: 0,
  returnSpeedBonus: 0,
  ownVillageSpeedBonus: 0,
  longDistanceSpeedBonus: 0,
};

describe(calculateTravelDuration, () => {
  test('uses the slowest unit speed when multiple troops are sent (<= 20 tiles, no effects)', () => {
    const target: Village['coordinates'] = { x: 10, y: 0 };

    const romans = getUnitsByTribe('romans');
    const [firstRoman, ...remainingRomans] = romans;

    if (!firstRoman) {
      throw new Error('Expected roman units to exist');
    }

    let slowest = firstRoman;
    let fastest = firstRoman;

    for (const roman of remainingRomans) {
      if (roman.unitSpeed < slowest.unitSpeed) {
        slowest = roman;
      }

      if (roman.unitSpeed > fastest.unitSpeed) {
        fastest = roman;
      }
    }

    const troops: TroopAmounts = { [fastest.id]: 1, [slowest.id]: 1 };

    const effects: Effect[] = [];

    const expectedMs = (10 / slowest.unitSpeed) * 3_600_000;

    const ms = calculateTravelDuration({
      originTileId,
      targetTileId: coordinatesToTileId(target, mapSize),
      mapSize,
      troops,
      effects,
      hero,
    });

    expect(ms).toBeCloseTo(expectedMs, 6);
  });

  test('applies unitSpeed bonus for distances <= 20 tiles', () => {
    const target: Village['coordinates'] = { x: 20, y: 0 };

    const romans = getUnitsByTribe('romans');
    const [unit] = romans;

    const troops: TroopAmounts = { [unit.id]: 1 };
    const effects: Effect[] = [
      { ...unitSpeedHeroBonusEffectMock, tileId: originTileId },
    ];

    const { unitSpeed } = getUnitDefinition(unit.id);
    const expectedMs =
      (20 / (unitSpeed * unitSpeedHeroBonusEffectMock.value)) * 3_600_000;

    const ms = calculateTravelDuration({
      originTileId,
      targetTileId: coordinatesToTileId(target, mapSize),
      mapSize,
      troops,
      effects,
      hero,
    });

    expect(ms).toBeCloseTo(expectedMs, 6);
  });

  test('applies piecewise speed: <=20 with unitSpeed, remaining with unitSpeedAfter20Fields', () => {
    const target: Village['coordinates'] = { x: 50, y: 0 };

    const romans = getUnitsByTribe('romans');
    const [unit] = romans;

    const troops: TroopAmounts = { [unit.id]: 1 };
    const effects: Effect[] = [
      { ...unitSpeedHeroBonusEffectMock, tileId: originTileId },
      {
        ...unitSpeedAfter20FieldsHeroBonusEffectMock,
        tileId: originTileId,
      },
    ];

    const { unitSpeed } = getUnitDefinition(unit.id);
    const speedFirst20Fields = unitSpeed * unitSpeedHeroBonusEffectMock.value;
    const speedAfter20Fields =
      speedFirst20Fields * unitSpeedAfter20FieldsHeroBonusEffectMock.value;
    const expectedMs =
      (20 / speedFirst20Fields + 30 / speedAfter20Fields) * 3_600_000;

    const ms = calculateTravelDuration({
      originTileId,
      targetTileId: coordinatesToTileId(target, mapSize),
      mapSize,
      troops,
      effects,
      hero,
    });

    expect(ms).toBeCloseTo(expectedMs, 6);
  });

  test('matches local speed effects by origin tile id, not village id', () => {
    const target: Village['coordinates'] = { x: 20, y: 0 };
    const [unit] = getUnitsByTribe('romans');
    const effect: Effect = {
      ...unitSpeedHeroBonusEffectMock,
      tileId: originTileId,
    };

    const ms = calculateTravelDuration({
      originTileId,
      targetTileId: coordinatesToTileId(target, mapSize),
      mapSize,
      troops: { [unit.id]: 1 },
      effects: [effect],
      hero,
    });

    const { unitSpeed } = getUnitDefinition(unit.id);
    const expectedMs = (20 / (unitSpeed * effect.value)) * 3_600_000;

    expect(ms).toBeCloseTo(expectedMs, 6);
  });

  test('uses hero speed for hero movements', () => {
    const target: Village['coordinates'] = { x: 10, y: 0 };
    const expectedMs = (10 / 10) * 3_600_000;

    const ms = calculateTravelDuration({
      originTileId,
      targetTileId: coordinatesToTileId(target, mapSize),
      mapSize,
      troops: { HERO: 1 },
      effects: [],
      hero: { ...hero, speed: 10 },
    });

    expect(ms).toBeCloseTo(expectedMs, 6);
  });

  test('includes hero speed when selecting the slowest moving unit', () => {
    const target: Village['coordinates'] = { x: 10, y: 0 };
    const expectedMs = (10 / 4) * 3_600_000;

    const ms = calculateTravelDuration({
      originTileId,
      targetTileId: coordinatesToTileId(target, mapSize),
      mapSize,
      troops: { LEGIONNAIRE: 1, HERO: 1 },
      effects: [],
      hero: { ...hero, speed: 4 },
    });

    expect(ms).toBeCloseTo(expectedMs, 6);
  });

  describe('with equipment for travelling', () => {
    const calculateSpeed = (
      distance: number,
      args: Partial<Parameters<typeof calculateTravelDuration>[0]>,
    ) => {
      const duration = calculateTravelDuration({
        originTileId,
        targetTileId: coordinatesToTileId({ x: distance, y: 0 }, mapSize),
        mapSize,
        troops: { HERO: 1, LEGIONNAIRE: 5 },
        effects: [],
        hero,
        ...args,
      });

      return distance / (duration / 3_600_000);
    };
    const map = { hero: { ...hero, returnSpeedBonus: 50 } };
    const pennant = { hero: { ...hero, ownVillageSpeedBonus: 50 } };
    const troopsOnly = { troops: { LEGIONNAIRE: 5 } };

    test.each([
      ['maps on the way home', { ...map, isReturning: true }, 6 * 1.5],
      ['maps on the way there', map, 6],
      [
        'maps without the hero',
        { ...map, ...troopsOnly, isReturning: true },
        6,
      ],
      [
        'pennants between own villages',
        { ...pennant, isBetweenOwnVillages: true },
        6 * 1.5,
      ],
      ['pennants anywhere else', pennant, 6],
      [
        'pennants without the hero',
        { ...pennant, ...troopsOnly, isBetweenOwnVillages: true },
        6,
      ],
    ])('%s', (_name, args, speed) => {
      expect(calculateSpeed(10, args)).toBeCloseTo(speed, 6);
    });

    test('marching boots add up with the tournament square after 20 fields', () => {
      const boots = { hero: { ...hero, longDistanceSpeedBonus: 75 } };
      const tournamentSquare = {
        ...unitSpeedAfter20FieldsHeroBonusEffectMock,
        source: 'building',
        value: 2,
        tileId: originTileId,
      } satisfies Effect;

      expect(calculateSpeed(20, boots)).toBeCloseTo(6, 6);
      expect(calculateSpeed(30, boots)).toBeCloseTo(
        30 / (20 / 6 + 10 / (6 * 1.75)),
        6,
      );
      expect(
        calculateSpeed(30, { ...boots, effects: [tournamentSquare] }),
      ).toBeCloseTo(30 / (20 / 6 + 10 / (6 * 2.75)), 6);
      expect(calculateSpeed(30, { ...boots, ...troopsOnly })).toBeCloseTo(6, 6);
    });
  });

  describe('with a hero who makes mounted armies faster', () => {
    const calculateDuration = (troops: TroopAmounts) => {
      return calculateTravelDuration({
        originTileId,
        targetTileId: coordinatesToTileId({ x: 10, y: 0 }, mapSize),
        mapSize,
        troops,
        effects: [],
        hero: { ...hero, speed: 13, mountedArmySpeedBonus: 3 },
      });
    };

    test.each([
      ['a hero alone', { HERO: 1 }, 13 + 3],
      ['cavalry that is slower', { HERO: 1, PALADIN: 5 }, 10 + 3],
      ['cavalry that is faster', { HERO: 1, HUN_SCOUT: 5 }, 13 + 3],
      ['infantry', { HERO: 1, STEPPE_RIDER: 5, MERCENARY: 1 }, 6],
      ['siege engines', { HERO: 1, STEPPE_RIDER: 5, HUN_RAM: 1 }, 4],
      ['administrators', { HERO: 1, STEPPE_RIDER: 5, HUN_CHIEF: 1 }, 5],
      ['cavalry without the hero', { STEPPE_RIDER: 5 }, 16],
    ] satisfies [string, TroopAmounts, number][])(
      '%s',
      (_name, troops, speed) => {
        expect(calculateDuration(troops)).toBeCloseTo(
          (10 / speed) * 3_600_000,
          6,
        );
      },
    );
  });
});
