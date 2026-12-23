import { z } from 'zod';
import { trappedTroopsDtoSchema } from '@pillage-first/types/dtos/trapper';
import { coordinatesSchema } from '@pillage-first/types/models/coordinates';
import { troopAmountsSchema } from '@pillage-first/types/models/troop';
import { villageSchema } from '@pillage-first/types/models/village';

const parseJson = (value: string): unknown => JSON.parse(value);

export const prisonersRowSchema = z.strictObject({
  villageId: villageSchema.shape.id,
  tileId: villageSchema.shape.tileId,
  homeVillageId: villageSchema.shape.id,
  homeTileId: villageSchema.shape.tileId,
  homePlayerId: villageSchema.shape.playerId,
  troops: z.string().transform(parseJson).pipe(troopAmountsSchema),
});

export type Prisoners = z.infer<typeof prisonersRowSchema>;

export const villageTrappedTroopsRowSchema = z
  .strictObject({
    role: z.enum(['prisoners', 'captives']),
    tribe: trappedTroopsDtoSchema.shape.tribe,
    playerName: trappedTroopsDtoSchema.shape.player.shape.name,
    playerSlug: trappedTroopsDtoSchema.shape.player.shape.slug,
    villageId: trappedTroopsDtoSchema.shape.village.shape.id,
    villageName: trappedTroopsDtoSchema.shape.village.shape.name,
    ...coordinatesSchema.shape,
    troops: z
      .string()
      .transform(parseJson)
      .pipe(trappedTroopsDtoSchema.shape.troops),
  })
  .transform(
    ({
      role,
      tribe,
      playerName,
      playerSlug,
      villageId,
      villageName,
      x,
      y,
      troops,
    }) => ({
      role,
      trappedTroops: {
        tribe,
        player: { name: playerName, slug: playerSlug },
        village: { id: villageId, name: villageName, coordinates: { x, y } },
        troops,
      },
    }),
  );
