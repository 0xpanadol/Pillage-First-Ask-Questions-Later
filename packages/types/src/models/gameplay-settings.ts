import { z } from 'zod';

export const npcAggressionSchema = z.enum(['peaceful', 'normal', 'aggressive']);

export type NpcAggression = z.infer<typeof npcAggressionSchema>;

export const gameplaySettingsSchema = z.strictObject({
  npcAggression: npcAggressionSchema,
  // Otherwise, nobody attacks the player until they're back.
  areAttacksWhileAwayEnabled: z.boolean(),
  // NPC players leave the player alone until then.
  protectionEndsAt: z.int(),
  // Time stands still in the game world since then.
  pausedAt: z.int().nullable(),
});

export type GameplaySettings = z.infer<typeof gameplaySettingsSchema>;

// Only a part of the settings is up to the player.
export const editableGameplaySettingsSchema = gameplaySettingsSchema.pick({
  npcAggression: true,
  areAttacksWhileAwayEnabled: true,
});

export type EditableGameplaySettings = z.infer<
  typeof editableGameplaySettingsSchema
>;
