# NPC behavior

## 1. Introduction

This document describes how the other players of a game world behave in **Pillage First, Ask Questions Later**: whom they
attack, whom they help and how they recover from losses.

All numbers live in [npc.ts](../../packages/game-assets/src/npc.ts),
[npc-garrisons.ts](../../packages/game-assets/src/npc-garrisons.ts) and
[reputation.ts](../../packages/game-assets/src/reputation.ts). All durations are divided by the speed of the game world.

## 2. Reputation

Every NPC player belongs to a faction, and each faction has its own opinion of the player. It's a number between 0 and
64,000 that decides if a faction helps, ignores or attacks the player.

| Reputation | Starts at | Behavior                               |
|------------|-----------|----------------------------------------|
| Ecstatic   | 63,000    | trades, sends reinforcements and gifts |
| Honored    | 57,000    | trades, sends reinforcements and gifts |
| Respected  | 48,000    | trades, sends reinforcements and gifts |
| Friendly   | 45,000    | trades, sends reinforcements and gifts |
| Neutral    | 42,000    | trades                                 |
| Unfriendly | 39,000    | raids                                  |
| Hostile    | 36,000    | raids and attacks                      |
| Hated      | 0         | raids and attacks                      |

What the player does to one village changes the opinion of its whole faction:

| Action                                  | Change              |
|-----------------------------------------|---------------------|
| Scouting a village                      | -10                 |
| Raiding a village                       | -25                 |
| Attacking a village                     | -50                 |
| Conquering or destroying a village      | -1,500              |
| Sending resources to a village          | +1 per 50 resources |

Scouts that nobody notices don't change anything, and neither do trades or anything that happens at an oasis.

All of this is shown in the Embassy, along with the size of each faction and its closest village. Gifts can be sent to
that village right away, since it doesn't matter which village of a faction receives them. Players are also told how an
attack affects their reputation before they send it.

## 3. Beginner's protection and aggression

New game worlds start with 72 hours of beginner's protection. Until it ends, nobody attacks the player. Gifts and
trades aren't affected by it.

After that, the aggression of other players decides how dangerous they are. It's picked when a game world is created and
can be changed in Preferences at any time. Attacks that are already on their way aren't called back.

| Aggression | Chance of an attack | Largest attacker, compared to its target |
|------------|---------------------|------------------------------------------|
| Peaceful   | 0%                  | -                                        |
| Normal     | 15%                 | 1.5 times the population                 |
| Aggressive | 35%                 | 3 times the population                   |

Game worlds that were created before this setting existed start with _Normal_ aggression and a fresh protection.

Players can also choose not to be attacked while they're away. See [WORLD_TIME.md](WORLD_TIME.md) for details.

## 4. Activity

NPC players act together, once every 1 to 3 hours. This is a single `npcActivity` event that schedules the next one, no
matter how many villages there are. If a game world was closed for a while, all missed events are resolved in order.

Each time they act:

1. Allies whose help is no longer needed go home.
2. One village of the player may receive a gift.
3. Trade offers of the player may be accepted.
4. Every village of the player may become the target of an attack, up to 5 at once.

Only villages within 30% of the size of the map take any notice of the player.

### Attacks

The chance of an attack is rolled for each village of the player. The attacker is then picked among all unfriendly,
hostile and hated villages nearby. Those that are closer and dislike the player more are picked more often. Villages with
less than a quarter of the population of their target never attack.

| Reputation | Weight | Normal attack instead of a raid | Siege weapons       |
|------------|--------|---------------------------------|---------------------|
| Unfriendly | 1      | never                           | -                   |
| Hostile    | 2      | 25%                             | rams                |
| Hated      | 4      | 50%                             | rams and catapults  |

- 15% of the time they send some of their scouts instead. The player doesn't see them coming.
- Only infantry and cavalry with more attack than defence are sent: 50 - 80% of those at home for a raid and 80 - 100%
  for a normal attack. With less than 5 of them, they stay at home.
- They never bring administrators or a hero, so villages of the player can be destroyed, but not conquered. The last
  village of the player can't be destroyed either.

### Retaliation

Factions that dislike the player may also strike back right after one of their villages was scouted, raided or attacked:
2% of the time if they're unfriendly, 5% if they're hostile and 10% if they hate the player. A different village of the
same faction attacks the village that the player attacked from. All rules above still apply.

### Reinforcements

As soon as a raid or an attack is on its way, up to 3 friendly villages nearby are asked for help.

| Reputation | Weight | Sends reinforcements | Sends a gift |
|------------|--------|----------------------|--------------|
| Friendly   | 1      | 5%                   | 1%           |
| Respected  | 2      | 10%                  | 2%           |
| Honored    | 3      | 20%                  | 4%           |
| Ecstatic   | 4      | 30%                  | 8%           |

They send 20 - 40% of their troops that are better at defending, but only if those arrive before the attack does. Allies
are fed by the village they protect, and return home the next time NPC players act after the last attack is over.

### Gifts

A gift is 10 - 25% of the resources of an ally, limited by what its free merchants can carry. Gifts that wouldn't even
fill a single merchant aren't sent.

### Trading

Everyone who has nothing against the player trades with them. The better the reputation, the better the prices. See
[MARKETPLACE.md](MARKETPLACE.md) for details.

## 5. Garrisons and recovery

The garrison of an NPC village depends on its tribe and its size, and is always the same for the same seed. Whenever a
battle or scouts cost a village anything, it starts to recover. Every 3 hours it gets back:

- 5% of each unit of its full garrison, counting everyone who's currently away from home
- 5% of the cages of its Trapper
- one level of its 3 most damaged buildings

This is an `npcRecovery` event, which is only scheduled for villages that are missing something. Villages that belong to
the player don't recover on their own.

## 6. Implementation

- [npc-activity-resolver.ts](../../packages/api/src/http/events/resolvers/npc-activity-resolver.ts) and
  [npc-recovery-resolver.ts](../../packages/api/src/http/events/resolvers/npc-recovery-resolver.ts) are the only two
  entry points.
- [npc-offensives.ts](../../packages/api/src/utils/npc-offensives.ts) plans attacks and retaliation,
  [npc-support.ts](../../packages/api/src/utils/npc-support.ts) reinforcements and gifts, and
  [npc-trade.ts](../../packages/api/src/utils/npc-trade.ts) trades.
- [reputation.ts](../../packages/api/src/utils/reputation.ts) changes reputations, and the
  [Embassy](<../../apps/web/app/(game)/(village-slug)/(village)/(...building-field-id)/components/building-tabs/embassy/embassy-relations.tsx>)
  explains them to the player.
- NPC troops travel, fight and carry loot through the same events and resolvers as troops of the player.
- An attack can be launched from _Developer tools_ at any time, even during beginner's protection.
