import { reputationChanges } from '@pillage-first/game-assets/reputation';
import type { DbFacade } from '@pillage-first/utils/facades/database';
import { getReputationLevel } from '@pillage-first/utils/reputation';
import type { CreateEvents } from '../http/events/resolver';
import { retaliate } from './npc-offensives';
import { changeVillageFactionReputation } from './reputation';

type HostileAct = {
  act: keyof typeof reputationChanges;
  originVillageId: number;
  attackedVillageId: number;
  timestamp: number;
};

// Factions remember what the player does to their villages and may strike back.
export const reactToHostileAct = (
  database: DbFacade,
  createEvents: CreateEvents,
  { act, originVillageId, attackedVillageId, timestamp }: HostileAct,
): void => {
  const relation = changeVillageFactionReputation(
    database,
    attackedVillageId,
    reputationChanges[act],
  );

  if (!relation) {
    return;
  }

  retaliate(database, createEvents, {
    originVillageId,
    attackedVillageId,
    factionId: relation.factionId,
    reputationLevel: getReputationLevel(relation.reputation),
    timestamp,
  });
};
