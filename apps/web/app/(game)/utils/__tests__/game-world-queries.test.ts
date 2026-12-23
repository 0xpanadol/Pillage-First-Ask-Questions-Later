import { QueryClient } from '@tanstack/react-query';
import { expect, test } from 'vitest';
import { apiWorkerCacheKey } from 'app/(game)/constants/query-keys';
import { gameWorldQueryFilters } from 'app/(game)/utils/game-world-queries';

test('gameWorldQueryFilters match everything but the API worker', async () => {
  const queryClient = new QueryClient();
  const queryKeys = [[apiWorkerCacheKey, 's-1'], ['events', 1], ['server']];

  for (const queryKey of queryKeys) {
    queryClient.setQueryData(queryKey, {});
  }

  await queryClient.invalidateQueries(gameWorldQueryFilters);

  expect(
    queryKeys.map((queryKey) => {
      return queryClient.getQueryState(queryKey)?.isInvalidated;
    }),
  ).toStrictEqual([false, true, true]);
});
