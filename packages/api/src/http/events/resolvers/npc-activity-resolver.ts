import {
  NPC_ACTIVITY_MAX_INTERVAL,
  NPC_ACTIVITY_MIN_INTERVAL,
} from '@pillage-first/game-assets/npc';
import { randomInt } from '@pillage-first/utils/math';
import { selectNpcActivityExistsQuery } from '../../../queries/npc-queries';
import { getPlayerVillages } from '../../../utils/npc-neighbours';
import { launchNpcOffensives } from '../../../utils/npc-offensives';
import {
  recallNpcReinforcements,
  sendNpcGift,
} from '../../../utils/npc-support';
import { buyFromPlayer } from '../../../utils/npc-trade';
import { getServerSpeed } from '../../../utils/server';
import { coercedBooleanSchema } from '../../../utils/zod/primitive-schemas';
import { defineEventResolver } from '../resolver';

export const npcActivityResolver = defineEventResolver<'npcActivity'>(
  (database) => ({
    validate: () => {
      const isAlreadyScheduled = database.selectValue({
        sql: selectNpcActivityExistsQuery,
        schema: coercedBooleanSchema,
      });

      return isAlreadyScheduled ? ['NPC players are already active'] : [];
    },
    duration: () => {
      return (
        randomInt(NPC_ACTIVITY_MIN_INTERVAL, NPC_ACTIVITY_MAX_INTERVAL) /
        getServerSpeed(database)
      );
    },
  }),
  (database, { resolvesAt }, createEvents) => {
    const playerVillages = getPlayerVillages(database);

    const recall = recallNpcReinforcements(database, createEvents, resolvesAt);
    const giftedVillage = sendNpcGift(
      database,
      createEvents,
      playerVillages,
      resolvesAt,
    );
    const sellers = buyFromPlayer(database, createEvents, resolvesAt);
    const targetedVillages = launchNpcOffensives(
      database,
      createEvents,
      playerVillages,
      resolvesAt,
    );

    createEvents<'npcActivity'>(database, {
      type: 'npcActivity',
      villageId: null,
      startsAt: resolvesAt,
    });

    const affectedVillages = [
      ...targetedVillages,
      ...sellers,
      ...(giftedVillage ? [giftedVillage] : []),
    ];

    return {
      affectedVillageIds: [
        ...new Set([
          ...recall.affectedVillageIds,
          ...affectedVillages.map(({ id }) => id),
        ]),
      ],
      affectedTileIds: [
        ...new Set([
          ...recall.affectedTileIds,
          ...affectedVillages.map(({ tileId }) => tileId),
        ]),
      ],
    };
  },
);
