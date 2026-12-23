import { npcAggressionRules } from '@pillage-first/game-assets/npc';
import type { GameplaySettings } from '@pillage-first/types/models/gameplay-settings';
import type { DbFacade } from '@pillage-first/utils/facades/database';
import { isPlayerAwayAt } from '@pillage-first/utils/presence';
import { selectGameplaySettingsQuery } from '../queries/gameplay-settings-queries';
import { gameplaySettingsRowSchema } from './zod/gameplay-settings-schemas';

export const getGameplaySettings = (database: DbFacade): GameplaySettings => {
  return database.selectObject({
    sql: selectGameplaySettingsQuery,
    schema: gameplaySettingsRowSchema,
  })!;
};

const isLeftAloneAt = (
  { areAttacksWhileAwayEnabled }: GameplaySettings,
  timestamp: number,
): boolean => {
  return !areAttacksWhileAwayEnabled && isPlayerAwayAt(timestamp);
};

// Players may choose not to be attacked while they can't do anything about it.
export const isPlayerLeftAloneAt = (
  database: DbFacade,
  timestamp: number,
): boolean => {
  return isLeftAloneAt(getGameplaySettings(database), timestamp);
};

// NPC players can't set off to attack anyone while the player is still
// protected or left alone.
export const getNpcAggressionRulesAt = (
  database: DbFacade,
  timestamp: number,
) => {
  const settings = getGameplaySettings(database);
  const isSafe =
    timestamp < settings.protectionEndsAt || isLeftAloneAt(settings, timestamp);

  return npcAggressionRules[isSafe ? 'peaceful' : settings.npcAggression];
};
