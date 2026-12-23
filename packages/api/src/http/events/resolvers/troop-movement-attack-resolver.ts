import {
  createOffensiveMovementRules,
  resolveOffensiveMovement,
} from '../../../utils/offensive-movements';
import { defineEventResolver } from '../resolver';

export const attackMovementResolver =
  defineEventResolver<'troopMovementAttack'>(
    createOffensiveMovementRules,
    resolveOffensiveMovement,
  );
