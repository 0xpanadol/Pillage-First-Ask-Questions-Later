import {
  createOffensiveMovementRules,
  resolveOffensiveMovement,
} from '../../../utils/offensive-movements';
import { defineEventResolver } from '../resolver';

export const raidMovementResolver = defineEventResolver<'troopMovementRaid'>(
  createOffensiveMovementRules,
  resolveOffensiveMovement,
);
