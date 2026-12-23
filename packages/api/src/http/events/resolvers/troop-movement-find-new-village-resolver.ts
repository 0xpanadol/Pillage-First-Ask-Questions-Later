import { PLAYER_ID } from '@pillage-first/game-assets/player';
import { getUnitDefinition } from '@pillage-first/game-assets/utils/units';
import { buildingFieldsFactory } from '@pillage-first/game-assets/village';
import type { GameEvent } from '@pillage-first/types/models/game-event';
import { troopEntries } from '@pillage-first/types/models/troop';
import { updateWheatProductionByTroopsAndTileIdEffectQuery } from '../../../queries/effect-queries';
import {
  selectFoundingTileIsUnoccupiedQuery,
  selectMovementTargetExistsQuery,
  selectPendingFoundingMovementQuery,
} from '../../../queries/troop-movement-queries';
import {
  calculatePlayerCulturePointsAt,
  getPlayerCulturePointsRequirementContext,
  updatePlayerCulturePointsAt,
} from '../../../utils/culture-points';
import { insertVillageFoundedReport } from '../../../utils/report';
import { updateResourceSiteResourcesAt } from '../../../utils/resource-site';
import { getTroopDepartureErrors } from '../../../utils/troop-departure';
import {
  getMovementDuration,
  getTravelDuration,
} from '../../../utils/troop-movements';
import { dispatchTroops } from '../../../utils/troops';
import { isUnitInVillageTribe } from '../../../utils/unit-event-validation';
import { getVillagePlayerId, getVillageTileId } from '../../../utils/village';
import {
  createVillage,
  getVillageFoundation,
  insertVillageQuests,
} from '../../../utils/village-creation';
import { coercedBooleanSchema } from '../../../utils/zod/primitive-schemas';
import { defineEventResolver, type Resolver } from '../resolver';

const resolveFindNewVillageMovement: Resolver<
  GameEvent<'troopMovementFindNewVillage'>
> = (database, args) => {
  const { originTileId, targetTileId, resolvesAt, villageId } = args;

  const foundation = getVillageFoundation(database, targetTileId, PLAYER_ID);
  const { tribe, resourceFieldComposition } = foundation;

  const buildingFields = buildingFieldsFactory(
    'player',
    tribe,
    resourceFieldComposition,
  ).map(({ field_id, building_id, level }) => ({
    fieldId: field_id,
    buildingId: building_id,
    level,
  }));

  updatePlayerCulturePointsAt(database, resolvesAt, PLAYER_ID);

  const newVillage = {
    ...foundation,
    playerId: PLAYER_ID,
    tileId: targetTileId,
    name: 'New village',
    buildingFields,
    timestamp: resolvesAt,
  };
  const newVillageId = createVillage(database, newVillage);

  insertVillageQuests(database, newVillageId, newVillage, {
    areFulfilledQuestsRewarded: true,
  });

  updateResourceSiteResourcesAt(
    database,
    getVillageTileId(database, villageId),
    resolvesAt,
  );

  // Reduce troop consumption in the source village by 3 (since 3 settlers are consumed)
  database.exec({
    sql: updateWheatProductionByTroopsAndTileIdEffectQuery,
    bind: {
      $increase_amount: -3,
      $tile_id: originTileId,
    },
  });

  insertVillageFoundedReport(database, {
    villageId,
    timestamp: resolvesAt,
    originTileId,
    targetTileId,
  });

  return {
    affectedVillageIds: [villageId, newVillageId],
    affectedTileIds: [originTileId, targetTileId],
  };
};

export const findNewVillageMovementResolver =
  defineEventResolver<'troopMovementFindNewVillage'>(
    (database, event) => ({
      validate: (now) => {
        const { targetTileId, troops, villageId } = event;

        const tileExists = database.selectValue({
          sql: selectMovementTargetExistsQuery,
          bind: { $target_tile_id: targetTileId },
          schema: coercedBooleanSchema,
        });

        const errors = getTroopDepartureErrors(database, event);

        if (!tileExists) {
          errors.push('Target tile does not exist');
        }

        const isUnoccupied = database.selectValue({
          sql: selectFoundingTileIsUnoccupiedQuery,
          bind: { $target_tile_id: targetTileId },
          schema: coercedBooleanSchema,
        });

        if (!isUnoccupied) {
          errors.push('Target tile must be unoccupied');
        }

        const isSettlersAlreadyOnTheWay = database.selectValue({
          sql: selectPendingFoundingMovementQuery,
          bind: { $target_tile_id: targetTileId },
          schema: coercedBooleanSchema,
        });

        if (isSettlersAlreadyOnTheWay) {
          errors.push('Settlers are already on the way to this tile');
        }

        const entries = troopEntries(troops);
        const settlers = entries.length === 1 ? entries[0] : undefined;
        const unit = settlers && getUnitDefinition(settlers[0]);

        if (
          settlers?.[1] !== 3 ||
          unit?.tier !== 'settler' ||
          !isUnitInVillageTribe(database, villageId, unit)
        ) {
          errors.push('Exactly 3 settlers must be selected');
        }

        const playerId = getVillagePlayerId(database, villageId);

        const culturePoints = calculatePlayerCulturePointsAt(
          database,
          now,
          playerId,
        )!;

        const { nextVillageCulturePointsRequirement } =
          getPlayerCulturePointsRequirementContext(database, playerId);

        if (culturePoints < nextVillageCulturePointsRequirement) {
          errors.push(
            `Not enough culture points. ${nextVillageCulturePointsRequirement} culture points are required to found the next village.`,
          );
        }

        return errors;
      },
      duration: () => {
        return getMovementDuration(database, () => {
          return getTravelDuration(database, event);
        });
      },
      afterInsert: () => {
        const { originTileId, troops } = event;

        dispatchTroops(database, originTileId, troops);
      },
    }),
    resolveFindNewVillageMovement,
  );
