// Events are resolved right on time while the game is open, give or take a few
// seconds a busy device may need.
const PRESENCE_TOLERANCE = 10_000;

// The game world only falls behind while it's closed, while the device is
// asleep and when time is skipped. The player can't react to anything that
// happens until it catches up.
export const isPlayerAwayAt = (timestamp: number): boolean => {
  return Date.now() - timestamp > PRESENCE_TOLERANCE;
};
