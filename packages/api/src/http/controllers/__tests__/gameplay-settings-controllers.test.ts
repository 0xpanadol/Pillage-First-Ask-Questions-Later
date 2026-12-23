import { describe, expect, test } from 'vitest';
import { prepareTestDatabase } from '@pillage-first/api/testing';
import {
  getGameplaySettings,
  updateGameplaySettings,
} from '../gameplay-settings-controllers';
import { createControllerArgs } from './utils/controller-args';

describe('gameplay-settings-controllers', () => {
  test('updateGameplaySettings should only change how aggressive NPC players are', async () => {
    using database = await prepareTestDatabase();

    const args = createControllerArgs<'/gameplay-settings'>({});
    const { npcAggression, protectionEndsAt } = getGameplaySettings(
      database,
      args,
    );

    expect(npcAggression).toBe('normal');

    updateGameplaySettings(
      database,
      createControllerArgs<'/gameplay-settings', 'patch'>({
        body: { npcAggression: 'peaceful' },
      }),
    );

    expect(getGameplaySettings(database, args)).toStrictEqual({
      npcAggression: 'peaceful',
      protectionEndsAt,
    });
  });
});
