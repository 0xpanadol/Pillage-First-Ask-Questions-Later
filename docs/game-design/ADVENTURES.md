# Adventures

## 1. Introduction

This document provides an overview of hero adventures functionality in **Pillage First, Ask Questions Later**. It covers
implementation details, notes important files, and caveats.

**Please read the documentation on [**HERO](./HERO.md) before starting with this document.**

## 2. Overview

Adventures are special events which only a hero may complete. Heroes may embark on adventures and if they survive, they
receive experience and treasure. There's always something to be found, either **silver** or **items**.

### Requirements

Heroes may only start adventures if the following conditions are met:

* Hero is alive
* Hero is in their home village (adventures can't be started if hero is currently on an adventure, attacking or
  reinforcing other villages)
* Player has at least 1 adventure point available

Player starts with 3 adventure points. They gain a new one every 8 hours during the first week, every 16 hours during the
first month and every 24 hours after that, all of it divided by game world speed. Adventure maps grant additional ones.

Points aren't granted by events. `calculateAdventurePointsEarnedBetween` calculates how many of them were earned since
the last time that somebody asked, which keeps them cheap no matter how long a player was away.

### Duration

Adventure duration is calculated based on amount of completed adventures and game world seed, and divided by game world
speed. It takes between 8 and 12 minutes to get there, and just as long to return.

Duration does not depend on hero's equipped gear (horse, boots with speed bonus,...).

`calculateAdventureDuration` is used both to start an adventure and to tell the player how long it's going to take.

### Health

Each adventure costs 5 health. Damage reduction of equipped items lowers this, all the way down to nothing. If hero's
health drops to 0, they die and return empty-handed.

### Rewards

#### Experience

Experience goes up with the amount of completed adventures. The first one grants 10 experience, and each one after that
grants 10 more than the one before. Experience modifier of equipped items increases it further.

```ts
const experience = Math.round((completedAdventures + 1) * 10 * (1 + experienceModifier / 100));
```

#### Loot

Loot is decided by a roll of `adventureLootTable` when a hero arrives at their destination:

| Loot               | Chance |
|--------------------|--------|
| Consumables        | 45%    |
| Silver             | 30%    |
| Common equipment   | 15%    |
| Uncommon equipment | 4%     |
| Rare equipment     | 3%     |
| Artifact           | 3%     |

Each of these is a loot table of its own, which decides on the exact item and its amount. Percentages of a loot table can't
add up to more than 100, which is what `defineLootTable` checks for. If they add up to less, there's a chance to find
nothing at all.

Loot is added to the hero's inventory right away, and mentioned in the adventure report.

## 3. Implementation

* [troop-movement-adventure-resolver.ts](../../packages/api/src/http/events/resolvers/troop-movement-adventure-resolver.ts)
  validates, starts and resolves adventures.
* [adventures.ts](../../packages/api/src/utils/adventures.ts) reads and updates adventure points of a hero.
* [adventures.ts](../../packages/game-assets/src/utils/adventures.ts) contains durations and the schedule of adventure
  points.
* [loot-tables.ts](../../packages/game-assets/src/loot-tables.ts) contains loot tables. The
  [wiki](<../../apps/web/app/(public)/(wiki)/(items)/components/adventure-loot-table.tsx>) shows them to players, so
  there's nothing else to update when you change them.
