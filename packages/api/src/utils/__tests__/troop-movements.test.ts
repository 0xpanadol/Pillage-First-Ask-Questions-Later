import { describe, expect, test } from 'vitest';
import {
  getTestVillage,
  prepareTestDatabase,
  setTestPlayerTribe,
} from '@pillage-first/api/testing';
import { PLAYER_ID } from '@pillage-first/game-assets/player';
import { getItemByName } from '@pillage-first/game-assets/utils/items';
import type { PlayableTribe } from '@pillage-first/types/models/tribe';
import type { TroopAmounts } from '@pillage-first/types/models/troop';
import { addHeroInventoryItem, getHeroIdByPlayerId } from '../hero';
import { equipItem } from '../hero-items';
import { getTravelDuration } from '../troop-movements';

const HERO_SPEED = 6;
const COMMON_HORSE_SPEED = 7;

describe(getTravelDuration, () => {
  const prepareMountedHero = async (tribe: PlayableTribe) => {
    const database = await prepareTestDatabase();
    const { id: itemId } = getItemByName('COMMON_HORSE');

    setTestPlayerTribe(database, tribe);
    addHeroInventoryItem(
      database,
      getHeroIdByPlayerId(database, PLAYER_ID),
      itemId,
      1,
    );
    equipItem(database, PLAYER_ID, itemId, 1);

    const { id: villageId, tileId: originTileId } = getTestVillage(database);
    const targetTileId = originTileId + 1;

    // The target is a field away, so the speed is all that's left.
    const getSpeed = (troops: TroopAmounts) => {
      return (
        3_600_000 /
        getTravelDuration(database, {
          type: 'troopMovementRaid',
          villageId,
          originTileId,
          targetTileId,
          troops,
        })
      );
    };

    return { database, getSpeed };
  };

  test.each([
    ['romans', HERO_SPEED + COMMON_HORSE_SPEED],
    ['gauls', HERO_SPEED + COMMON_HORSE_SPEED + 5],
    ['huns', HERO_SPEED + COMMON_HORSE_SPEED + 3],
  ] as const)('mounted heroes of %s', async (tribe, speed) => {
    const { database, getSpeed } = await prepareMountedHero(tribe);
    using _database = database;

    expect(getSpeed({ HERO: 1 })).toBeCloseTo(speed);
  });

  test('mounted heroes of Huns take their cavalry along', async () => {
    const { database, getSpeed } = await prepareMountedHero('huns');
    using _database = database;

    expect(getSpeed({ HERO: 1, STEPPE_RIDER: 5 })).toBeCloseTo(
      HERO_SPEED + COMMON_HORSE_SPEED + 3,
    );
    expect(getSpeed({ HERO: 1, MERCENARY: 5 })).toBeCloseTo(6);
    expect(getSpeed({ STEPPE_RIDER: 5 })).toBeCloseTo(16);
  });
});
