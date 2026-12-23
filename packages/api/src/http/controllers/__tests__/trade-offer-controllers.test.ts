import { describe, expect, test } from 'vitest';
import {
  getTestVillage,
  prepareTestDatabase,
  setTestBuildingLevel,
  setTestVillageResources,
} from '@pillage-first/api/testing';
import { PLAYER_ID } from '@pillage-first/game-assets/player';
import type { NewTradeOffer } from '@pillage-first/types/models/trade-offer';
import { villageSchema } from '@pillage-first/types/models/village';
import type { DbFacade } from '@pillage-first/utils/facades/database';
import { getEvents } from '../../../utils/__tests__/npc-helpers';
import {
  acceptNearbyTradeOffer,
  deleteTradeOffer,
  listNearbyTradeOffers,
  listTradeOffers,
  postTradeOffer,
} from '../trade-offer-controllers';
import { createControllerArgs } from './utils/controller-args';

const body: NewTradeOffer = {
  offeredResource: 'wood',
  offeredAmount: 750,
  requestedResource: 'wheat',
  requestedAmount: 500,
};

const setupMarketplace = (database: DbFacade, level: number) => {
  const village = getTestVillage(database);

  setTestBuildingLevel(database, village.id, 'MARKETPLACE', level, 32);
  setTestVillageResources(
    database,
    village.tileId,
    { wood: 800, clay: 800, iron: 800, wheat: 800 },
    Date.now(),
  );

  return village.id;
};

const getNpcVillageId = (database: DbFacade) => {
  return database.selectValue({
    sql: 'SELECT id FROM villages WHERE player_id <> $player_id LIMIT 1;',
    bind: { $player_id: PLAYER_ID },
    schema: villageSchema.shape.id,
  })!;
};

const post = (database: DbFacade, villageId: number, offer = body) => {
  postTradeOffer(
    database,
    createControllerArgs<'/villages/:villageId/trade-offers', 'post'>({
      path: { villageId },
      body: offer,
    }),
  );
};

const list = (database: DbFacade, villageId: number) => {
  return listTradeOffers(
    database,
    createControllerArgs<'/villages/:villageId/trade-offers'>({
      path: { villageId },
    }),
  );
};

const withdraw = (database: DbFacade, offerId: number) => {
  deleteTradeOffer(
    database,
    createControllerArgs<'/trade-offers/:offerId', 'delete'>({
      path: { offerId },
    }),
  );
};

const listNearby = (database: DbFacade, villageId: number) => {
  return listNearbyTradeOffers(
    database,
    createControllerArgs<'/villages/:villageId/nearby-trade-offers'>({
      path: { villageId },
    }),
  );
};

const accept = (database: DbFacade, villageId: number, offerId: number) => {
  acceptNearbyTradeOffer(
    database,
    createControllerArgs<
      '/villages/:villageId/nearby-trade-offers/:offerId/accept',
      'post'
    >({ path: { villageId, offerId } }),
  );
};

describe('trade-offer-controllers', () => {
  test('offers can be posted and withdrawn', async () => {
    using database = await prepareTestDatabase();
    const villageId = setupMarketplace(database, 2);

    post(database, villageId);

    const [offer] = list(database, villageId);

    expect(offer).toStrictEqual({ id: expect.any(Number), ...body });

    withdraw(database, offer.id);

    expect(list(database, villageId)).toStrictEqual([]);
    expect(() => withdraw(database, offer.id)).toThrow(
      'Trade offer does not exist',
    );
  });

  test('offers have to fit on the merchants of the village', async () => {
    using database = await prepareTestDatabase();
    const villageId = setupMarketplace(database, 1);

    expect(() => {
      post(database, villageId, { ...body, offeredAmount: 751 });
    }).toThrow('Not enough merchants');
  });

  test('every level of the Marketplace makes room for another offer', async () => {
    using database = await prepareTestDatabase();
    const villageId = setupMarketplace(database, 2);

    post(database, villageId);
    post(database, villageId);

    expect(() => post(database, villageId)).toThrow(
      'Not enough room for another trade offer',
    );
  });

  test('only villages of the player can trade', async () => {
    using database = await prepareTestDatabase();
    const villageId = getNpcVillageId(database);

    for (const request of [
      () => post(database, villageId),
      () => list(database, villageId),
      () => listNearby(database, villageId),
      () => accept(database, villageId, 1),
    ]) {
      expect(request).toThrow('Village does not belong to player');
    }
  });

  test('offers of other players can be accepted, but not withdrawn', async () => {
    using database = await prepareTestDatabase();
    const villageId = setupMarketplace(database, 1);
    const [{ id }] = listNearby(database, villageId);

    expect(() => withdraw(database, id)).toThrow('Trade offer does not exist');

    accept(database, villageId, id);

    expect(getEvents(database, 'resourceTransfer')).toHaveLength(2);
    expect(
      listNearby(database, villageId).some((offer) => offer.id === id),
    ).toBe(false);
    expect(() => accept(database, villageId, id)).toThrow(
      'Trade offer is no longer available',
    );
  });
});
