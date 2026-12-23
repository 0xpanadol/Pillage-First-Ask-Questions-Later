import { useSyncExternalStore } from 'react';
import { getCurrentTime, subscribeToTimer } from 'app/(game)/utils/timer';

// Drops whatever has ended, without rendering again until that happens.
export const useOngoing = <T extends { endsAt: number }>(
  value: T | null,
): T | null => {
  return useSyncExternalStore(subscribeToTimer, () => {
    return value !== null && value.endsAt > getCurrentTime() ? value : null;
  });
};
