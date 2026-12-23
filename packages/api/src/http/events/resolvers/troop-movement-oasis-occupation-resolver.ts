import { oasisOccupationRadius } from '@pillage-first/utils/game/oasis';
import { selectIsOasisInRangeQuery } from '../../../queries/oasis-queries';
import { hasFreeOasisSlot } from '../../../utils/oasis';
import {
  createOffensiveMovementRules,
  resolveOffensiveMovement,
} from '../../../utils/offensive-movements';
import { coercedBooleanSchema } from '../../../utils/zod/primitive-schemas';
import { defineEventResolver } from '../resolver';

export const oasisOccupationMovementResolver =
  defineEventResolver<'troopMovementOasisOccupation'>((database, event) => {
    const rules = createOffensiveMovementRules(database, event);

    return {
      ...rules,
      validate: () => {
        const { targetTileId, troops, villageId } = event;

        const isInRange = database.selectValue({
          sql: selectIsOasisInRangeQuery,
          bind: {
            $oasis_tile_id: targetTileId,
            $village_id: villageId,
            $radius: oasisOccupationRadius,
          },
          schema: coercedBooleanSchema,
        });

        const errors = rules.validate();

        if (isInRange === undefined) {
          return [...errors, 'Target must be an oasis'];
        }

        if (!isInRange) {
          errors.push('Oasis is too far away from the village');
        }

        if (!hasFreeOasisSlot(database, villageId)) {
          errors.push('No free oasis occupation slots available');
        }

        if (troops.HERO === undefined) {
          errors.push('Hero must be present in selected troops');
        }

        return errors;
      },
    };
  }, resolveOffensiveMovement);
