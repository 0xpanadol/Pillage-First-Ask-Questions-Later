import { PLAYER_ID } from '@pillage-first/game-assets/player';
import { getRequiredTreasuryLevel } from '@pillage-first/game-assets/utils/artifacts';
import { getItemDefinition } from '@pillage-first/game-assets/utils/items';
import {
  type TreasuryArtifactDto,
  treasuryArtifactDtoSchema,
} from '@pillage-first/types/dtos/artifact';
import type { HeroItem } from '@pillage-first/types/models/hero-item';
import type { DbFacade } from '@pillage-first/utils/facades/database';
import {
  deleteArtifactActivationQuery,
  selectTreasuryArtifactsQuery,
} from '../queries/artifact-queries';
import {
  deleteArtifactEffectsQuery,
  insertEffectByEffectNameQuery,
} from '../queries/effect-queries';
import { insertWorldItemQuery } from '../queries/world-item-queries';
import {
  getHeroIdByPlayerId,
  getHeroInventoryAmount,
  removeHeroInventoryItem,
} from './hero';
import { updateResourceSiteResourcesAt } from './resource-site';
import { getVillageTileId } from './village';
import { moveWorldItemsToHero } from './world-items';

export const getTreasuryArtifacts = (
  database: DbFacade,
  playerId: number,
): TreasuryArtifactDto[] => {
  return database.selectObjects({
    sql: selectTreasuryArtifactsQuery,
    bind: { $player_id: playerId },
    schema: treasuryArtifactDtoSchema,
  });
};

const getVillageArtifact = (
  database: DbFacade,
  villageId: number,
): TreasuryArtifactDto | undefined => {
  return getTreasuryArtifacts(database, PLAYER_ID).find((artifact) => {
    return artifact.villageId === villageId;
  });
};

export const getArtifactPlacementErrors = (
  database: DbFacade,
  villageId: number,
  treasuryLevel: number,
  itemId: HeroItem['id'],
): string[] => {
  const heroId = getHeroIdByPlayerId(database, PLAYER_ID);

  // Only existing items can be owned, so the definition exists afterwards.
  if (getHeroInventoryAmount(database, heroId, itemId) === 0) {
    return ['Not enough items in inventory'];
  }

  const item = getItemDefinition(itemId);

  if (item.category !== 'artifact') {
    return ['Only artifacts can be placed in a Treasury'];
  }

  const requiredLevel = getRequiredTreasuryLevel(item);

  if (treasuryLevel < requiredLevel) {
    return [`Treasury level ${requiredLevel} is required`];
  }

  return getVillageArtifact(database, villageId)
    ? ['Treasury already holds an artifact']
    : [];
};

export const placeArtifactInTreasury = (
  database: DbFacade,
  villageId: number,
  itemId: HeroItem['id'],
): void => {
  removeHeroInventoryItem(
    database,
    getHeroIdByPlayerId(database, PLAYER_ID),
    itemId,
    1,
  );

  database.exec({
    sql: insertWorldItemQuery,
    bind: {
      $item_id: itemId,
      $amount: 1,
      $tile_id: getVillageTileId(database, villageId),
    },
  });
};

export const activateArtifact = (
  database: DbFacade,
  tileId: number,
  itemId: HeroItem['id'],
  timestamp: number,
): void => {
  const { effects = [] } = getItemDefinition(itemId);

  updateResourceSiteResourcesAt(database, tileId, timestamp);

  for (const { id, value, type, scope, source } of effects) {
    database.exec({
      sql: insertEffectByEffectNameQuery,
      bind: {
        $effect_name: id,
        $value: value,
        $type: type,
        $scope: scope,
        $source: source,
        $tile_id: tileId,
        $source_specifier: itemId,
      },
    });
  }
};

export const returnArtifactToHero = (
  database: DbFacade,
  villageId: number,
  timestamp: number,
): void => {
  const tileId = getVillageTileId(database, villageId);

  updateResourceSiteResourcesAt(database, tileId, timestamp);

  database.exec({
    sql: deleteArtifactEffectsQuery,
    bind: { $tile_id: tileId },
  });
  database.exec({
    sql: deleteArtifactActivationQuery,
    bind: { $village_id: villageId },
  });

  moveWorldItemsToHero(
    database,
    tileId,
    getHeroIdByPlayerId(database, PLAYER_ID),
  );
};

// A Treasury that is too small can't hold on to its artifact.
export const returnArtifactOfDamagedTreasury = (
  database: DbFacade,
  villageId: number,
  treasuryLevel: number,
  timestamp: number,
): void => {
  const artifact = getVillageArtifact(database, villageId);

  if (
    artifact &&
    treasuryLevel < getRequiredTreasuryLevel(getItemDefinition(artifact.itemId))
  ) {
    returnArtifactToHero(database, villageId, timestamp);
  }
};
