import { gameplaySettingsSchema } from '@pillage-first/types/models/gameplay-settings';
import { coercedBooleanSchema } from './primitive-schemas';

export const gameplaySettingsRowSchema = gameplaySettingsSchema.extend({
  areAttacksWhileAwayEnabled: coercedBooleanSchema,
});
