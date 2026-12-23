import { z } from 'zod';

export const npcAggressionSchema = z.enum(['peaceful', 'normal', 'aggressive']);

export type NpcAggression = z.infer<typeof npcAggressionSchema>;

export const gameplaySettingsSchema = z.strictObject({
  npcAggression: npcAggressionSchema,
  // NPC players leave the player alone until then.
  protectionEndsAt: z.int(),
});

export type GameplaySettings = z.infer<typeof gameplaySettingsSchema>;

// Only a part of the settings is up to the player.
export const editableGameplaySettingsSchema = gameplaySettingsSchema.pick({
  npcAggression: true,
});

export type EditableGameplaySettings = z.infer<
  typeof editableGameplaySettingsSchema
>;
