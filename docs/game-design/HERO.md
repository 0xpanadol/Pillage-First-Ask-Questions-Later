# Hero

## 1. Introduction

This document provides an overview of the hero unit in **Pillage First, Ask Questions Later**. It
covers implementation details, notes important files, and caveats.

## 2. Overview

Each player has a special **Hero** unit. This unit is unique, and only one per player is permitted. Hero is the
strongest unit in the game, and is also the only unit in the game that brings special bonuses to the village it's
currently in.

## 3. Items

Items are defined in `packages/game-assets/src/items.ts`. A hero owns items in its **inventory** and wears them in its
**equipment slots**.

### Equipment

Each item can only be equipped in the slot listed in its definition. Items without a slot (`non-equipable`) can't be
equipped.

* Wearable items take up the whole slot. Equipping another one returns the previous item to the inventory.
* The `consumable` slot holds a stack of a single item. Equipping more of the same item adds to the stack.
* Equipment can't be changed while a hero is travelling.

Bonuses of equipped items are recalculated by `updateHeroEquipmentBonuses` after every change.

Items below work for everyone who travels with the hero, and for nobody else. All of them come in three rarities.

| Item           | Slot      | Effect                                                                | Common | Uncommon | Rare |
|----------------|-----------|-----------------------------------------------------------------------|--------|----------|------|
| Map            | Left hand | Faster on the way home                                                | 30%    | 40%      | 50%  |
| Pennant        | Left hand | Faster between villages of the player                                 | 30%    | 40%      | 50%  |
| Thief's pouch  | Left hand | Crannies hide less, on top of the 20% that Teutonic heroes always get | 10%    | 15%      | 20%  |
| Marching boots | Boots     | Faster after the first 20 fields, on top of the Tournament Square     | 25%    | 50%      | 75%  |

These bonuses aren't stored. `calculateHeroEquipmentBonuses` reads them from the equipped items whenever troops leave.

### Usable items

Usable items are spent directly from the inventory. Only the amount that has an effect is spent.

| Item              | Effect                                                                   | Requirement                         |
|-------------------|--------------------------------------------------------------------------|-------------------------------------|
| Healing potion    | Restores 1 health per potion                                             | Hero is alive and not at full health |
| Revival potion    | Revives the hero immediately and cancels its revival, if one is underway | Hero is dead                        |
| Book of Wisdom    | Returns all spent ability points                                         | Hero has spent ability points       |
| Experience scroll | Grants 10 experience per scroll, increased by experience modifier        | None                                |
| Adventure map     | Grants 1 adventure point per map                                         | None                                |
| Loyalty seal      | Restores 1% loyalty per seal to the hero's home village                  | Village loyalty is below 100%       |

Items are equipped and used by `packages/api/src/utils/hero-items.ts`. To add a new usable item, add its effect to
`heroItemEffects`, its caches to `queryKeysByUsedItem` and its button to `actionByItemName`.
