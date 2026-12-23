import { PLAYER_ID } from '@pillage-first/game-assets/player';
import { MAX_REPUTATION } from '@pillage-first/game-assets/reputation';
import type { DbFacade } from '@pillage-first/utils/facades/database';
import {
  selectVillageFactionReputationQuery,
  updateFactionReputationQuery,
} from '../queries/reputation-queries';
import { factionReputationRowSchema } from './zod/npc-schemas';

export const getVillageFactionReputation = (
  database: DbFacade,
  villageId: number,
) => {
  return database.selectObject({
    sql: selectVillageFactionReputationQuery,
    bind: { $player_id: PLAYER_ID, $village_id: villageId },
    schema: factionReputationRowSchema,
  });
};

// Everyone in a faction hears about what happened to one of its villages.
export const changeVillageFactionReputation = (
  database: DbFacade,
  villageId: number,
  difference: number,
) => {
  const relation = getVillageFactionReputation(database, villageId);

  if (!relation || difference === 0) {
    return relation;
  }

  const { factionId } = relation;
  const reputation = Math.min(
    MAX_REPUTATION,
    Math.max(0, relation.reputation + difference),
  );

  database.exec({
    sql: updateFactionReputationQuery,
    bind: {
      $player_id: PLAYER_ID,
      $faction_id: factionId,
      $reputation: reputation,
    },
  });

  return { factionId, reputation };
};
