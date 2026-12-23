import { NPC_RECOVERY_INTERVAL } from '@pillage-first/game-assets/npc';
import { recoverNpcVillage } from '../../../utils/npc-recovery';
import { getServerSpeed } from '../../../utils/server';
import { defineEventResolver } from '../resolver';

export const npcRecoveryResolver = defineEventResolver<'npcRecovery'>(
  (database) => ({
    validate: () => [],
    duration: () => NPC_RECOVERY_INTERVAL / getServerSpeed(database),
  }),
  (database, { villageId, resolvesAt }, createEvents) => {
    const { isRecovered } = recoverNpcVillage(database, villageId, resolvesAt);

    if (!isRecovered) {
      createEvents<'npcRecovery'>(database, {
        type: 'npcRecovery',
        villageId,
        startsAt: resolvesAt,
      });
    }

    return { affectedVillageIds: [villageId], affectedTileIds: [] };
  },
);
