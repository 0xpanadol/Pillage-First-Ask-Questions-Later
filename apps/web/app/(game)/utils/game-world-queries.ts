import type { QueryFilters } from '@tanstack/react-query';
import { apiWorkerCacheKey } from 'app/(game)/constants/query-keys';

// Everything that's read from the game world, but not the connection to it.
export const gameWorldQueryFilters: QueryFilters = {
  predicate: ({ queryKey: [key] }) => key !== apiWorkerCacheKey,
};
