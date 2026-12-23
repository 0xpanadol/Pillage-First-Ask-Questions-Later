import { getUnitDefinition } from '@pillage-first/game-assets/utils/units';
import type { Effect } from '@pillage-first/types/models/effect';
import type { Hero } from '@pillage-first/types/models/hero';
import type { Tile } from '@pillage-first/types/models/tile';
import {
  type TroopAmounts,
  troopEntries,
} from '@pillage-first/types/models/troop';
import { tileIdToCoordinates } from '../map';
import { calculateDistanceBetweenPoints } from '../math';
import { calculateComputedEffect } from './calculate-computed-effect';

type TravellingHero = Pick<Hero['stats'], 'speed' | 'mountedArmySpeedBonus'>;

type CalculateTravelDurationArgs = {
  originTileId: Tile['id'];
  targetTileId: Tile['id'];
  mapSize: number;
  troops: TroopAmounts;
  effects: Effect[];
  hero: TravellingHero;
};

// Tiles/h
const calculateArmySpeed = (
  troops: TroopAmounts,
  hero: TravellingHero,
): number => {
  let speedOfSlowestUnit = Number.POSITIVE_INFINITY;
  let isHeroPresent = false;
  let isEveryoneMounted = true;

  for (const [unitId] of troopEntries(troops)) {
    if (unitId === 'HERO') {
      isHeroPresent = true;
      speedOfSlowestUnit = Math.min(speedOfSlowestUnit, hero.speed);
      continue;
    }

    const { unitSpeed, category } = getUnitDefinition(unitId);
    speedOfSlowestUnit = Math.min(speedOfSlowestUnit, unitSpeed);
    isEveryoneMounted &&= category === 'cavalry';
  }

  return isHeroPresent && isEveryoneMounted
    ? speedOfSlowestUnit + hero.mountedArmySpeedBonus
    : speedOfSlowestUnit;
};

export const calculateTravelDuration = (args: CalculateTravelDurationArgs) => {
  const { originTileId, targetTileId, mapSize, troops, effects, hero } = args;

  const distance = calculateDistanceBetweenPoints(
    tileIdToCoordinates(originTileId, mapSize),
    tileIdToCoordinates(targetTileId, mapSize),
  );

  const { total: unitSpeedBonus } = calculateComputedEffect(
    'unitSpeed',
    effects,
    originTileId,
  );

  const computedSpeed = calculateArmySpeed(troops, hero) * unitSpeedBonus;

  // There's a separate effect that applies for distances over 20 fields
  if (distance <= 20) {
    return (distance / computedSpeed) * 3_600_000;
  }

  const remainingDistanceAfter20Fields = distance - 20;
  const timeToCross20Fields = 20 / computedSpeed;

  const { total: unitSpeedAfter20FieldsBonus } = calculateComputedEffect(
    'unitSpeedAfter20Fields',
    effects,
    originTileId,
  );

  const timeToCrossRemainingFields =
    remainingDistanceAfter20Fields /
    (computedSpeed * unitSpeedAfter20FieldsBonus);

  return (timeToCross20Fields + timeToCrossRemainingFields) * 3_600_000;
};
