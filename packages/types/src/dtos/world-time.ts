import { z } from 'zod';

export const MAX_TIME_SKIP_DURATION = 24 * 60 * 60 * 1000;

export const skipTimeDtoSchema = z.strictObject({
  duration: z.int().positive().max(MAX_TIME_SKIP_DURATION),
});
