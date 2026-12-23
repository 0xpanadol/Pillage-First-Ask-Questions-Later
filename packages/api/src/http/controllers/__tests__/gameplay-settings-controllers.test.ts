import { describe, expect, test } from 'vitest';
import { prepareTestDatabase } from '@pillage-first/api/testing';
import {
  getGameplaySettings,
  updateGameplaySettings,
} from '../gameplay-settings-controllers';
import { createControllerArgs } from './utils/controller-args';

describe('gameplay-settings-controllers', () => {
  test.each([
    { npcAggression: 'peaceful' },
    { areAttacksWhileAwayEnabled: false },
    { npcAggression: 'aggressive', areAttacksWhileAwayEnabled: false },
  ] as const)(
    'updateGameplaySettings should only change what it is asked to: %o',
    async (body) => {
      using database = await prepareTestDatabase();

      const args = createControllerArgs<'/gameplay-settings'>({});
      const settings = getGameplaySettings(database, args);

      expect(settings).toStrictEqual({
        npcAggression: 'normal',
        areAttacksWhileAwayEnabled: true,
        protectionEndsAt: expect.any(Number),
        pausedAt: null,
      });

      updateGameplaySettings(
        database,
        createControllerArgs<'/gameplay-settings', 'patch'>({ body }),
      );

      expect(getGameplaySettings(database, args)).toStrictEqual({
        ...settings,
        ...body,
      });
    },
  );
});
