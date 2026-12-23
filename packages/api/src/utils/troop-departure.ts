import type { TroopMovementEventType } from '@pillage-first/types/models/game-event';
import type { DbFacade } from '@pillage-first/utils/facades/database';
import type { EventCreationArgs } from '../http/events/resolver';
import { getVillageBuildingLevel } from './buildings';
import { getVillageTileId } from './village';

// Troops gather at the Rally Point before they leave, so nobody gets to go
// anywhere without it. Those who are already on their way aren't affected.
export const getTroopDepartureErrors = (
  database: DbFacade,
  {
    villageId,
    originTileId,
  }: Pick<
    EventCreationArgs<TroopMovementEventType>,
    'villageId' | 'originTileId'
  >,
): string[] => {
  const errors: string[] = [];

  if (getVillageTileId(database, villageId) !== originTileId) {
    errors.push('Troops can only be sent from their own village');
  }

  if (getVillageBuildingLevel(database, villageId, 'RALLY_POINT') === 0) {
    errors.push('A Rally Point is needed to send troops');
  }

  return errors;
};
