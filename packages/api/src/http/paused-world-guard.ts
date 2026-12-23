import type { DbFacade } from '@pillage-first/utils/facades/database';
import { getWorldPausedAt } from '../utils/world-time';
import type { Controller } from './controller';
import { resumeWorld } from './controllers/world-time-controllers';

// Time doesn't pass in a paused game world, so nothing in it may change either.
export const assertWorldAcceptsRequest = (
  database: DbFacade,
  { method, path }: Pick<Controller, 'method' | 'path'>,
): void => {
  const isReading = method === 'get' || method === 'query';

  if (isReading || path === resumeWorld.path) {
    return;
  }

  if (getWorldPausedAt(database) !== null) {
    throw new Error('Game world is paused');
  }
};
