import { z } from 'zod';
import { calculateTotalCarryCapacity } from '@pillage-first/game-assets/utils/troops';
import {
  type FarmListTargetDto,
  farmListDtoSchema,
  farmListTargetDtoSchema,
} from '@pillage-first/types/dtos/farm-list';
import { coordinatesSchema } from '@pillage-first/types/models/coordinates';
import { factionSchema } from '@pillage-first/types/models/faction';
import { battleResultIdSchema } from '@pillage-first/types/models/report';
import { villageSchema } from '@pillage-first/types/models/village';
import { nullableNumberSchema } from './primitive-schemas';
import { troopAmountsJsonSchema } from './troop-schemas';

export const farmListRowSchema = z.strictObject({
  id: farmListDtoSchema.shape.id,
  name: farmListDtoSchema.shape.name,
  villageId: farmListDtoSchema.shape.villageId,
  tileIds: z
    .string()
    .transform((value): unknown => JSON.parse(value))
    .pipe(farmListDtoSchema.shape.tileIds),
});

export const playerFarmListRowSchema = z.strictObject({
  id: farmListDtoSchema.shape.id,
  name: farmListDtoSchema.shape.name,
  villageId: farmListDtoSchema.shape.villageId,
  villageTileId: villageSchema.shape.tileId,
});

export type PlayerFarmList = z.infer<typeof playerFarmListRowSchema>;

export const farmListTargetRowSchema = z
  .strictObject({
    tile_id: farmListTargetDtoSchema.shape.tileId,
    ...coordinatesSchema.shape,
    village_name: farmListTargetDtoSchema.shape.villageName,
    population: farmListTargetDtoSchema.shape.population,
    player_name: z.string().nullable(),
    player_slug: z.string().nullable(),
    faction: factionSchema.nullable(),
    troops: troopAmountsJsonSchema,
    attacks_underway: farmListTargetDtoSchema.shape.attacksUnderway,
    next_arrival_at: farmListTargetDtoSchema.shape.nextArrivalAt,
    report_id: nullableNumberSchema,
    battle_timestamp: nullableNumberSchema,
    battle_outcome: battleResultIdSchema.nullable(),
    loot: nullableNumberSchema,
    survivors: troopAmountsJsonSchema.nullable(),
  })
  .transform(
    (row): FarmListTargetDto => ({
      tileId: row.tile_id,
      coordinates: { x: row.x, y: row.y },
      villageName: row.village_name,
      population: row.population,
      owner:
        row.player_name === null
          ? null
          : {
              name: row.player_name,
              slug: row.player_slug!,
              faction: row.faction!,
            },
      troops: row.troops,
      attacksUnderway: row.attacks_underway,
      nextArrivalAt: row.next_arrival_at,
      lastBattle:
        row.report_id === null
          ? null
          : {
              reportId: row.report_id,
              timestamp: row.battle_timestamp!,
              outcome: row.battle_outcome!,
              loot: row.loot!,
              carryCapacity: calculateTotalCarryCapacity(row.survivors ?? {}),
            },
    }),
  );
