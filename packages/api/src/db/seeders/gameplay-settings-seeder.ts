import { BEGINNERS_PROTECTION_DURATION } from '@pillage-first/game-assets/npc';
import type { EditableGameplaySettings } from '@pillage-first/types/models/gameplay-settings';
import type { Server } from '@pillage-first/types/models/server';
import type { DbFacade } from '@pillage-first/utils/facades/database';
import { insertGameplaySettingsQuery } from '../../queries/gameplay-settings-queries';

export const gameplaySettingsSeeder = (
  database: DbFacade,
  {
    createdAt,
    configuration,
  }: Pick<Server, 'createdAt'> & {
    configuration: Pick<Server['configuration'], 'speed'>;
  },
  { npcAggression, areAttacksWhileAwayEnabled }: EditableGameplaySettings,
): void => {
  database.exec({
    sql: insertGameplaySettingsQuery,
    bind: {
      $npc_aggression: npcAggression,
      $are_attacks_while_away_enabled: Number(areAttacksWhileAwayEnabled),
      $protection_ends_at:
        createdAt + BEGINNERS_PROTECTION_DURATION / configuration.speed,
    },
  });
};
