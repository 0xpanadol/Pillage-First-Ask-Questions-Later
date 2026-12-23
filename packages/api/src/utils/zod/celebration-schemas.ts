import { z } from 'zod';
import { speedSchema } from '@pillage-first/types/models/server';
import { coercedBooleanSchema } from './primitive-schemas';

export const celebrationSettingsRowSchema = z.strictObject({
  speed: speedSchema,
  isFree: coercedBooleanSchema,
  isInstant: coercedBooleanSchema,
});
