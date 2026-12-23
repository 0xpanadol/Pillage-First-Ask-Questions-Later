import { describe, expect, test } from 'vitest';
import {
  createTestVillage,
  getTestVillage,
  prepareTestDatabase,
  setTestBuildingLevel,
} from '@pillage-first/api/testing';
import {
  createTroopMovementAdventureEventMock,
  createTroopMovementAttackEventMock,
  createTroopMovementFindNewVillageEventMock,
  createTroopMovementOasisOccupationEventMock,
  createTroopMovementRaidEventMock,
  createTroopMovementReinforcementsEventMock,
  createTroopMovementRelocationEventMock,
} from '@pillage-first/mocks/event';
import { getTroopDepartureErrors } from '../troop-departure';
import { getCreationRules } from './event-resolver-helpers';

const rallyPointError = 'A Rally Point is needed to send troops';
const originError = 'Troops can only be sent from their own village';

describe(getTroopDepartureErrors, () => {
  test.each([
    createTroopMovementAttackEventMock,
    createTroopMovementRaidEventMock,
    createTroopMovementOasisOccupationEventMock,
    createTroopMovementReinforcementsEventMock,
    createTroopMovementRelocationEventMock,
    createTroopMovementFindNewVillageEventMock,
    createTroopMovementAdventureEventMock,
  ])('applies to $name', async (createEventMock) => {
    using database = await prepareTestDatabase();
    const { id: villageId, tileId } = getTestVillage(database);
    const { tileId: otherTileId } = createTestVillage(database, 'Outpost');

    const getErrors = (originTileId: number) => {
      return getCreationRules(
        database,
        createEventMock({ villageId, originTileId, targetTileId: otherTileId }),
      ).validate(Date.now());
    };

    expect(getErrors(tileId)).not.toContain(rallyPointError);
    expect(getErrors(tileId)).not.toContain(originError);
    expect(getErrors(otherTileId)).toContain(originError);

    setTestBuildingLevel(database, villageId, 'RALLY_POINT', 0, 39);

    expect(getErrors(tileId)).toContain(rallyPointError);
  });
});
