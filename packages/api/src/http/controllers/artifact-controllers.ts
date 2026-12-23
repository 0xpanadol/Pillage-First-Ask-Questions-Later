import { z } from 'zod';
import {
  capturableArtifactDtoSchema,
  treasuryArtifactDtoSchema,
} from '@pillage-first/types/dtos/artifact';
import { selectArtifactsAroundVillageQuery } from '../../queries/artifact-queries';
import {
  getTreasuryArtifacts,
  returnArtifactToHero,
} from '../../utils/artifacts';
import { getVillagePlayerId } from '../../utils/village';
import { createController } from '../controller';
import { triggerKick } from '../events/scheduler/scheduler-signal';
import { mapCapturableArtifactRowToDto } from './mappers/artifact-mapper';
import { getArtifactsAroundVillageRowSchema } from './schemas/artifact-schemas';

export const getArtifactsAroundVillage = createController(
  '/villages/:villageId/artifacts',
  {
    summary: 'Get artifacts kept by other players, closest ones first',
    requestParams: {
      path: z.strictObject({
        villageId: z.coerce.number(),
      }),
    },
    response: z.array(capturableArtifactDtoSchema),
  },
)(({ database, path: { villageId } }) => {
  const rows = database.selectObjects({
    sql: selectArtifactsAroundVillageQuery,
    bind: { $village_id: villageId },
    schema: getArtifactsAroundVillageRowSchema,
  });

  return rows.map(mapCapturableArtifactRowToDto);
});

export const getPlayerTreasuryArtifacts = createController(
  '/me/treasury-artifacts',
  {
    summary: 'Get artifacts kept in the Treasuries of the player',
    response: z.array(treasuryArtifactDtoSchema),
  },
)(({ database, context: { playerId } }) => {
  return getTreasuryArtifacts(database, playerId);
});

export const removeTreasuryArtifact = createController(
  '/villages/:villageId/treasury-artifact',
  'delete',
  {
    summary: 'Return the artifact of a village to the inventory of the hero',
    requestParams: {
      path: z.strictObject({
        villageId: z.coerce.number(),
      }),
    },
  },
)(({ database, context: { playerId }, path: { villageId } }) => {
  database.transaction((tx) => {
    if (getVillagePlayerId(tx, villageId) !== playerId) {
      throw new Error('Village does not belong to player');
    }

    returnArtifactToHero(tx, villageId, Date.now());
  });

  triggerKick();
});
