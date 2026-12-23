# Auctions

## 1. Introduction

This document provides an overview of hero item trading functionality in **Pillage First, Ask Questions Later**. It
covers implementation details, notes important files, and caveats.

**Please read the documentation on [**HERO](./HERO.md) before starting with this document.**

## 2. Overview

Player's hero unit may be equipped with items. These items may enable special effects, increase hero's
strength or speed, or restore its health. Items may be acquired by looting them from defeated villages,
finding them on adventures, completing quests
([quest-rewards.ts](../../packages/game-assets/src/quest-rewards.ts)), or by trading them on the auction house. In order
to buy an item, you require **Silver**, a currency used exclusively for trading in the auction house. Silver, similar to
other items, may be acquired by looting villages, finding it on adventures, or by selling existing items.

Items without a base price can't be traded. All prices below are multiplied by a random number between 0.9 and 1.1.

### Buying items

There are always 100 listings in the auction house. Each one expires at a random point within the next 24 hours, and is
replaced by a new one. The same happens as soon as a listing is bought.

`auctionHouseItemLootTable` decides on what's for sale:

| Items              | Chance |
|--------------------|--------|
| Consumables        | 70%    |
| Common items       | 15%    |
| Uncommon items     | 10%    |
| Rare items         | 5%     |

Consumables are sold in stacks of 2 to 20, everything else one by one. A listing costs the base price of the item for each
item in it. Items end up in the hero's inventory immediately.

### Selling items

Players choose between two ways to sell an item:

* **Instantly**, for 20% of its base price.
* **At an auction**, for 40% of its base price, which is paid out after 24 hours. There's no way to change your mind, and
  no way for it to fail.

The price is decided when the item is listed, and shown to the player from then on.

None of these durations depend on game world speed.

## 3. Implementation

The auction house works without events. `syncHeroAuctionState` runs at the start of every request instead. It replaces
listings that have expired, and pays out sales that were completed in the meantime.

* [hero-auctions.ts](../../packages/api/src/utils/hero-auctions.ts) buys, sells and synchronizes listings.
* [auctions.ts](../../packages/game-assets/src/utils/auctions.ts) calculates prices and creates listings.
* [auctions.ts](../../packages/game-assets/src/auctions.ts) contains the loot table of what's for sale.
