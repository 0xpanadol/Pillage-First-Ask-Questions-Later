import { describe, expect, test } from 'vitest';
import type { TroopAmounts } from '@pillage-first/types/models/troop';
import { getAffordableRaids, getFarmListUnits } from '../farm-lists';

describe(getFarmListUnits, () => {
  test('leaves out scouts, siege engines, chiefs and settlers', () => {
    expect(getFarmListUnits('gauls').map(({ id }) => id)).toStrictEqual([
      'PHALANX',
      'SWORDSMAN',
      'THEUTATES_THUNDER',
      'DRUIDRIDER',
      'HAEDUAN',
    ]);
  });

  test('every unit can carry loot', () => {
    const units = [
      ...getFarmListUnits('romans'),
      ...getFarmListUnits('teutons'),
      ...getFarmListUnits('huns'),
      ...getFarmListUnits('egyptians'),
    ];

    expect(units).toHaveLength(20);
    expect(units.every(({ unitCarryCapacity }) => unitCarryCapacity > 0)).toBe(
      true,
    );
  });
});

describe(getAffordableRaids, () => {
  const createTarget = (tileId: number, troops: TroopAmounts) => ({
    tileId,
    troops,
  });

  test('raids targets in order until there are no troops left', () => {
    const first = createTarget(1, { PHALANX: 10 });
    const second = createTarget(2, { PHALANX: 10 });
    const third = createTarget(3, { PHALANX: 10 });

    expect(
      getAffordableRaids([first, second, third], { PHALANX: 25 }),
    ).toStrictEqual([first, second]);
  });

  test('a target that needs too many troops does not hold back the next one', () => {
    const demanding = createTarget(1, { PHALANX: 50 });
    const modest = createTarget(2, { PHALANX: 5 });

    expect(
      getAffordableRaids([demanding, modest], { PHALANX: 10 }),
    ).toStrictEqual([modest]);
  });

  test('a raid needs all of its units', () => {
    const mixed = createTarget(1, { PHALANX: 5, SWORDSMAN: 5 });
    const single = createTarget(2, { PHALANX: 10 });

    expect(getAffordableRaids([mixed, single], { PHALANX: 10 })).toStrictEqual([
      single,
    ]);
  });

  test('leaves the available troops untouched', () => {
    const availableTroops: TroopAmounts = { PHALANX: 10 };

    getAffordableRaids([createTarget(1, { PHALANX: 10 })], availableTroops);

    expect(availableTroops).toStrictEqual({ PHALANX: 10 });
  });
});
