import { npcAggressionRules } from '@pillage-first/game-assets/npc';
import { gameplaySettingsSchema } from '@pillage-first/types/models/gameplay-settings';
import type { DbFacade } from '@pillage-first/utils/facades/database';
import { selectGameplaySettingsQuery } from '../queries/gameplay-settings-queries';

export const getGameplaySettings = (database: DbFacade) => {
  return database.selectObject({
    sql: selectGameplaySettingsQuery,
    schema: gameplaySettingsSchema,
  })!;
};

// NPC players can't attack anyone while the player is still protected.
export const getNpcAggressionRulesAt = (
  database: DbFacade,
  timestamp: number,
) => {
  const { npcAggression, protectionEndsAt } = getGameplaySettings(database);

  return npcAggressionRules[
    timestamp < protectionEndsAt ? 'peaceful' : npcAggression
  ];
};
