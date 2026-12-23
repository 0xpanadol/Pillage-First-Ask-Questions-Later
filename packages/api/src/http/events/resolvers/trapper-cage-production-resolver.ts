import {
  calculateTrapperCapacity,
  TRAPPER_CAGE_BASE_DURATION,
  TRAPPER_CAGE_COST,
} from '@pillage-first/game-assets/utils/trapper';
import { baseEventDtoSchema } from '@pillage-first/types/dtos/event';
import type { GameEvent } from '@pillage-first/types/models/game-event';
import { mapResourceBundle } from '@pillage-first/types/models/resource';
import { speedSchema } from '@pillage-first/types/models/server';
import { selectQueuedTrapperCageAmountQuery } from '../../../queries/trapper-queries';
import { getVillageBuildingLevel } from '../../../utils/buildings';
import {
  changeTrapperCageAmount,
  getTrapperCageStats,
  removeExcessTrapperCages,
} from '../../../utils/trapper';
import {
  coercedBooleanSchema,
  numberSchema,
} from '../../../utils/zod/primitive-schemas';
import { defineEventResolver, type Resolver } from '../resolver';

const resolveTrapperCageProduction: Resolver<
  GameEvent<'trapperCageProduction'>
> = (database, args) => {
  const { villageId } = args;

  changeTrapperCageAmount(database, villageId, 1);
  // The Trapper could've been torn down in the meantime.
  removeExcessTrapperCages(database, villageId);

  return {
    affectedVillageIds: [villageId],
    affectedTileIds: [],
  };
};

export const trapperCageProductionResolver =
  defineEventResolver<'trapperCageProduction'>(
    (database, event) => ({
      validate: () => {
        const { villageId, amount } = event;

        const trapperLevel = getVillageBuildingLevel(
          database,
          villageId,
          'TRAPPER',
        );

        if (trapperLevel < 1) {
          return ['Trapper does not exist'];
        }

        const { total } = getTrapperCageStats(database, villageId);

        const queuedCageAmount = database.selectValue({
          sql: selectQueuedTrapperCageAmountQuery,
          bind: { $village_id: villageId },
          schema: numberSchema,
        })!;

        const capacity = calculateTrapperCapacity(trapperLevel);

        if (total + queuedCageAmount + amount > capacity) {
          return ['Trapper cage capacity exceeded'];
        }

        return [];
      },
      cost: () => {
        const isFreeUnitTrainingEnabled = database.selectValue({
          sql: 'SELECT is_free_unit_training_enabled FROM developer_settings',
          schema: coercedBooleanSchema,
        });

        if (isFreeUnitTrainingEnabled) {
          return [0, 0, 0, 0];
        }

        return mapResourceBundle(
          TRAPPER_CAGE_COST,
          (cost) => cost * event.amount,
        );
      },
      duration: () => {
        const isInstantUnitTrainingEnabled = database.selectValue({
          sql: 'SELECT is_instant_unit_training_enabled FROM developer_settings',
          schema: coercedBooleanSchema,
        });

        if (isInstantUnitTrainingEnabled) {
          return 0;
        }

        const speed = database.selectValue({
          sql: 'SELECT speed FROM servers LIMIT 1;',
          schema: speedSchema,
        })!;

        return TRAPPER_CAGE_BASE_DURATION / speed;
      },
      startTime: () => {
        const { villageId } = event;
        const now = Date.now();

        return database.selectValue({
          sql: `
            SELECT COALESCE(MAX(resolves_at), $now)
            FROM
              events
            WHERE
              village_id = $village_id
              AND type = 'trapperCageProduction';
          `,
          bind: {
            $village_id: villageId,
            $now: now,
          },
          schema: baseEventDtoSchema.shape.resolvesAt,
        })!;
      },
    }),
    resolveTrapperCageProduction,
  );
