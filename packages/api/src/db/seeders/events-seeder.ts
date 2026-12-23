import { NPC_ACTIVITY_MAX_INTERVAL } from '@pillage-first/game-assets/npc';
import type { GameEvent } from '@pillage-first/types/models/game-event';
import type { Server } from '@pillage-first/types/models/server';
import type { DbFacade } from '@pillage-first/utils/facades/database';
import { batchInsert } from '../utils/batch-insert';

export const eventsSeeder = (
  database: DbFacade,
  {
    createdAt,
    configuration,
  }: Pick<Server, 'createdAt'> & {
    configuration: Pick<Server['configuration'], 'speed'>;
  },
): void => {
  const eventsToInsert: [
    GameEvent['type'],
    GameEvent['startsAt'],
    GameEvent['duration'],
    GameEvent['villageId'] | null,
    string | null,
  ][] = [
    [
      'npcActivity',
      createdAt,
      NPC_ACTIVITY_MAX_INTERVAL / configuration.speed,
      null,
      null,
    ],
  ];

  batchInsert(
    database,
    'events',
    ['type', 'starts_at', 'duration', 'village_id', 'meta'],
    eventsToInsert,
  );
};
