import {
  editableGameplaySettingsSchema,
  gameplaySettingsSchema,
} from '@pillage-first/types/models/gameplay-settings';
import { updateNpcAggressionQuery } from '../../queries/gameplay-settings-queries';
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
    requestBody: editableGameplaySettingsSchema,
  },
)(({ database, body: { npcAggression } }) => {
  database.exec({
    sql: updateNpcAggressionQuery,
    bind: { $npc_aggression: npcAggression },
  });
});
