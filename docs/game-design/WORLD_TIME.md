# World time

Game worlds run in real time, even while the game is closed. Whatever was missed is resolved in order as soon as the
game world is opened again. Since there's nobody else to wait for, players can also decide how time passes. All of this
is found in Preferences.

## 1. Vacation mode

A game world can be paused at any time, for any reason and for as long as the player likes. Until it's resumed:

- no event is resolved, and nobody can attack the player
- villages don't produce anything, and don't eat anything either
- every page is replaced by one that only offers to continue

Once resumed, everything continues from the moment the game world was paused. A building that needed 10 more minutes
still needs 10 more minutes.

## 2. Time skip

Between an hour and a day can be skipped at once. This has the same outcome as closing the game for that long, so other
players may attack in the meantime. Skipped time can't be brought back.

## 3. Attacks while the player is away

Other players also attack while the game is closed. Players who don't want this can turn it off when they create a game
world or later on. While they're away:

- nobody sets off to attack or scout them, not even to strike back
- troops that would arrive turn around without a fight

The player counts as away for every event that's resolved more than 10 seconds late. That's the case while the game
world is closed, while the device is asleep and when time is skipped.

## 4. Implementation

- Dates of a game world are only ever compared to each other and to the current time. Pausing and skipping therefore
  move all of them by the same amount: into the future once a paused game world is resumed, and into the past when time
  is skipped. The scheduler then catches up on its own.
- [world-time-queries.ts](../../packages/api/src/queries/world-time-queries.ts) lists every column that holds a date.
  New ones have to be added there, which is checked by a test. Dates shouldn't be stored inside of JSON.
- [world-time.ts](../../packages/api/src/utils/world-time.ts) pauses, resumes and skips. The scheduler doesn't find any
  events in a paused game world, and the [worker](../../packages/api/src/worker/api-worker.ts) refuses to change it.
- [presence.ts](../../packages/utils/src/presence.ts) decides whether the player was away when something happened.
- Events that were resolved while the player was away aren't announced one by one. The frontend reloads everything
  after a single `event:caught-up` notification instead.
