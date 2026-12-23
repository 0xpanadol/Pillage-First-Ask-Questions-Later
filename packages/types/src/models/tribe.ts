import { z } from 'zod';

export const PLAYABLE_TRIBES = [
  'gauls',
  'romans',
  'teutons',
  'egyptians',
  'huns',
  'spartans',
] as const;

export const NPC_ONLY_TRIBES = ['nature', 'natars'] as const;

export const TRIBES = [...PLAYABLE_TRIBES, ...NPC_ONLY_TRIBES] as const;

export const playableTribeSchema = z.enum(PLAYABLE_TRIBES);

export type PlayableTribe = z.infer<typeof playableTribeSchema>;

export const npcOnlyTribeSchema = z.enum(NPC_ONLY_TRIBES);

export const tribeSchema = z.enum(TRIBES);

export type Tribe = z.infer<typeof tribeSchema>;
