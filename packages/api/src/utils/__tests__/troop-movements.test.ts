import { describe, expect, test } from 'vitest';
import {
  createTestVillage,
  getTestVillage,
  prepareTestDatabase,
  setTestPlayerTribe,
} from '@pillage-first/api/testing';
import { PLAYER_ID } from '@pillage-first/game-assets/player';
import { getItemByName } from '@pillage-first/game-assets/utils/items';
import type { HeroItem } from '@pillage-first/types/models/hero-item';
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

  test('equipment only helps where it is supposed to', async () => {
    using database = await prepareTestDatabase();
    const { id: villageId, tileId: homeTileId } = getTestVillage(database);
    const heroId = getHeroIdByPlayerId(database, PLAYER_ID);
    const ownVillage = createTestVillage(database, 'Second village', {
      playerId: PLAYER_ID,
    });
    const foreignVillage = createTestVillage(database, 'Foreign village', {
      playerId: 2,
    });

    const getDuration = (
      type: 'troopMovementReinforcements' | 'troopMovementReturn',
      tileId: number,
    ) => {
      const isReturning = type === 'troopMovementReturn';

      return getTravelDuration(database, {
        type,
        villageId,
        originTileId: isReturning ? tileId : homeTileId,
        targetTileId: isReturning ? homeTileId : tileId,
        troops: { HERO: 1 },
        originalMovementType: 'troopMovementReinforcements',
      } as Parameters<typeof getTravelDuration>[1]);
    };
    const getDurations = () => ({
      toOwn: getDuration('troopMovementReinforcements', ownVillage.tileId),
      fromOwn: getDuration('troopMovementReturn', ownVillage.tileId),
      toForeign: getDuration(
        'troopMovementReinforcements',
        foreignVillage.tileId,
      ),
      fromForeign: getDuration('troopMovementReturn', foreignVillage.tileId),
    });
    const equip = (name: HeroItem['name']) => {
      const { id: itemId } = getItemByName(name);

      addHeroInventoryItem(database, heroId, itemId, 1);
      equipItem(database, PLAYER_ID, itemId, 1);
    };

    const base = getDurations();

    equip('RARE_MAP');
    const withMap = getDurations();

    expect(base.toOwn / withMap.toOwn).toBeCloseTo(1);
    expect(base.fromOwn / withMap.fromOwn).toBeCloseTo(1.5);
    expect(base.toForeign / withMap.toForeign).toBeCloseTo(1);
    expect(base.fromForeign / withMap.fromForeign).toBeCloseTo(1.5);

    equip('COMMON_PENNANT');
    const withPennant = getDurations();

    expect(base.toOwn / withPennant.toOwn).toBeCloseTo(1.3);
    expect(base.fromOwn / withPennant.fromOwn).toBeCloseTo(1.3);
    expect(base.toForeign / withPennant.toForeign).toBeCloseTo(1);
    expect(base.fromForeign / withPennant.fromForeign).toBeCloseTo(1);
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
