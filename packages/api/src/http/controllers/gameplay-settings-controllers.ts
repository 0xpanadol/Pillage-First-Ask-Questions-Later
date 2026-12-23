import {
  editableGameplaySettingsSchema,
  gameplaySettingsSchema,
} from '@pillage-first/types/models/gameplay-settings';
import { updateGameplaySettingsQuery } from '../../queries/gameplay-settings-queries';
import { getGameplaySettings as selectGameplaySettings } from '../../utils/gameplay-settings';
import { createController } from '../controller';

export const getGameplaySettings = createController('/gameplay-settings', {
  summary: 'Get gameplay settings',
  response: gameplaySettingsSchema,
})(({ database }) => selectGameplaySettings(database));

export const updateGameplaySettings = createController(
  '/gameplay-settings',
  'patch',
  {
    summary: 'Update gameplay settings',
    requestBody: editableGameplaySettingsSchema.partial(),
  },
)(({ database, body: { npcAggression, areAttacksWhileAwayEnabled } }) => {
  database.exec({
    sql: updateGameplaySettingsQuery,
    bind: {
      $npc_aggression: npcAggression ?? null,
      $are_attacks_while_away_enabled:
        areAttacksWhileAwayEnabled === undefined
          ? null
          : Number(areAttacksWhileAwayEnabled),
    },
  });
});
