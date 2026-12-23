import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { isPlayerAwayAt } from '../presence';

const now = 1_000_000;

describe(isPlayerAwayAt, () => {
  beforeEach(() => {
    vi.useFakeTimers({ now });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  test.each([
    { moment: 'right now', timestamp: now, isAway: false },
    { moment: 'in the future', timestamp: now + 60_000, isAway: false },
    { moment: 'slightly late', timestamp: now - 10_000, isAway: false },
    { moment: 'long ago', timestamp: now - 10_001, isAway: true },
  ])('returns $isAway for events $moment', ({ timestamp, isAway }) => {
    expect(isPlayerAwayAt(timestamp)).toBe(isAway);
  });
});
