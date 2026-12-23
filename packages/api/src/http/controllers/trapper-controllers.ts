import { z } from 'zod';
import { villageTrappedTroopsDtoSchema } from '@pillage-first/types/dtos/trapper';
import { selectVillageTrappedTroopsQuery } from '../../queries/trapper-queries';
import { createEvents } from '../../utils/create-event';
import {
  disbandCaptives,
  getTrapperCageStats as getCageStats,
  releasePrisoners as releasePrisonersOfVillage,
} from '../../utils/trapper';
import { getVillagePlayerId } from '../../utils/village';
import { villageTrappedTroopsRowSchema } from '../../utils/zod/trapper-schemas';
import { createController } from '../controller';
import {
  trappedTroopsRequestSchema,
  trapperCageStatsDtoSchema,
} from './schemas/trapper-schemas';

const villagePathSchema = z.strictObject({
  villageId: z.coerce.number(),
});

export const getTrapperCageStats = createController(
  '/villages/:villageId/trapper-cages',
  {
    summary: 'Get Trapper cage stats',
    requestParams: {
      path: villagePathSchema,
    },
    response: trapperCageStatsDtoSchema,
  },
)(({ database, path: { villageId } }) => {
  return getCageStats(database, villageId);
});

export const getTrappedTroops = createController(
  '/villages/:villageId/trapped-troops',
  {
    summary: 'Get prisoners held by a village and its troops held elsewhere',
    requestParams: {
      path: villagePathSchema,
    },
    response: villageTrappedTroopsDtoSchema,
  },
)(({ database, path: { villageId } }) => {
  const rows = database.selectObjects({
    sql: selectVillageTrappedTroopsQuery,
    bind: { $village_id: villageId },
    schema: villageTrappedTroopsRowSchema,
  });

  const getTroopsByRole = (role: (typeof rows)[number]['role']) => {
    return rows
      .filter((row) => row.role === role)
      .map(({ trappedTroops }) => trappedTroops);
  };

  return {
    prisoners: getTroopsByRole('prisoners'),
    captives: getTroopsByRole('captives'),
  };
});

export const releasePrisoners = createController(
  '/villages/:villageId/trapped-troops/release',
  'post',
  {
    summary: 'Let prisoners from another village go',
    requestParams: {
      path: villagePathSchema,
    },
    requestBody: trappedTroopsRequestSchema,
  },
)(({ database, context: { playerId }, path: { villageId }, body }) => {
  database.transaction((tx) => {
    if (getVillagePlayerId(tx, villageId) !== playerId) {
      throw new Error('Village does not belong to player');
    }

    const { affectedVillageIds } = releasePrisonersOfVillage(
      tx,
      createEvents,
      villageId,
      Date.now(),
      body.villageId,
    );

    if (affectedVillageIds.length === 0) {
      throw new Error('There are no prisoners from this village');
    }
  });
});

export const disbandTrappedTroops = createController(
  '/villages/:villageId/trapped-troops/disband',
  'post',
  {
    summary: 'Disband troops held by another village',
    requestParams: {
      path: villagePathSchema,
    },
    requestBody: trappedTroopsRequestSchema,
  },
)(({ database, context: { playerId }, path: { villageId }, body }) => {
  database.transaction((tx) => {
    if (getVillagePlayerId(tx, villageId) !== playerId) {
      throw new Error('Village does not belong to player');
    }

    const { affectedVillageIds } = disbandCaptives(
      tx,
      villageId,
      body.villageId,
      Date.now(),
    );

    if (affectedVillageIds.length === 0) {
      throw new Error('No troops are held by this village');
    }
  });
});
