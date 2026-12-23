# Artifacts

## 1. Introduction

This document provides an overview of artifacts and the Treasury in **Pillage First, Ask Questions Later**. It covers
implementation details, notes important files, and caveats.

**Please read the documentation on [**HERO](./HERO.md) before starting with this document.**

## 2. Overview

Artifacts are hero items that strengthen a whole village instead of the hero. They raise resource production, speed up
construction, training, upgrades or troops, let merchants carry more, hide more resources or reveal more about incoming
attacks. All of them are defined in [items.ts](../../packages/game-assets/src/items.ts).

The player gets them by defeating a village that holds one together with the hero, on adventures and at auctions. They
do nothing for as long as the hero carries them. They have to be placed in a Treasury first.

## 3. Treasury

A Treasury holds one artifact, and only the village it stands in benefits from it. The rarer the artifact, the larger the
Treasury has to be:

| Rarity              | Treasury level |
|---------------------|----------------|
| Common (Weathered)  | 10             |
| Uncommon (Honed)    | 15             |
| Rare (Natarian)     | 20             |

There's no limit to how many villages have an active artifact, or to how many of them have the same one.

### Activation

Placing an artifact takes it out of the hero's inventory and creates an `artifactActivation` event. It takes 24 hours,
divided by the speed of the game world. The effects of the artifact start once it resolves.

### Removal

The player can remove an artifact at any time, even during its activation. It returns to the hero's inventory, and its
effects end right away. The same happens as soon as the Treasury becomes too small for it, either because of demolition or
because of catapults. An artifact always has to be activated from scratch when it's placed again.

### Losing a village

An artifact isn't protected from other players. Whoever conquers the village gets it, but the hero can win it back by
defeating the village again. If the village is destroyed instead, the artifact ends up in a village nearby.

## 4. Implementation

- An artifact in a Treasury is a row of the `world_items` table on the tile of its village, just like items that NPC
  villages hold. This is why battles, conquests and destruction don't have to treat it any differently.
- An artifact is active if its effects exist in the `effects` table, with `artifact` as their source and the ID of the
  item as their source specifier. It's still being activated if the village has an `artifactActivation` event.
- [artifacts.ts](../../packages/api/src/utils/artifacts.ts) places, activates and returns artifacts,
  [artifact-activation-resolver.ts](../../packages/api/src/http/events/resolvers/artifact-activation-resolver.ts)
  validates and finishes their activation.
- Required levels and activation time live in
  [artifacts.ts](../../packages/game-assets/src/utils/artifacts.ts).
