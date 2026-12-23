import { z } from 'zod';
import { playerSchema } from '../models/player';
import { troopSchema } from '../models/troop';
import { villageSchema } from '../models/village';

export const trappedTroopsDtoSchema = z.strictObject({
  tribe: playerSchema.shape.tribe,
  player: playerSchema.pick({ name: true, slug: true }),
  village: villageSchema.pick({ id: true, name: true, coordinates: true }),
  troops: z.array(troopSchema.pick({ unitId: true, amount: true })),
});

export const villageTrappedTroopsDtoSchema = z.strictObject({
  // Troops of other players held in this village, and where they came from
  prisoners: z.array(trappedTroopsDtoSchema),
  // Troops of this village held by other players, and where they are
  captives: z.array(trappedTroopsDtoSchema),
});

export type TrappedTroopsDto = z.infer<typeof trappedTroopsDtoSchema>;
