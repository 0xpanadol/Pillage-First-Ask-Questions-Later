import { z } from 'zod';
import { playerSchema } from '@pillage-first/types/models/player';
import { villageSchema } from '@pillage-first/types/models/village';

export const conqueredVillageRowSchema = z.strictObject({
  name: villageSchema.shape.name,
  playerId: playerSchema.shape.id,
  tribe: playerSchema.shape.tribe,
});
