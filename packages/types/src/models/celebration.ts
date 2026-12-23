import { z } from 'zod';

export const culturePointsCelebrationTypeSchema = z.enum(['small', 'large']);

export type CulturePointsCelebrationType = z.infer<
  typeof culturePointsCelebrationTypeSchema
>;

export const celebrationSchema = z.strictObject({
  celebrationType: culturePointsCelebrationTypeSchema,
  endsAt: z.number(),
});

export const brewSchema = z.enum(['war', 'siege', 'conquest']);

export type Brew = z.infer<typeof brewSchema>;

export const breweryCelebrationSchema = z.strictObject({
  brew: brewSchema,
  endsAt: z.number(),
});

export type BreweryCelebration = z.infer<typeof breweryCelebrationSchema>;
