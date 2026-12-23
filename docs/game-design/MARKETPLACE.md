# Marketplace

## 1. Introduction

This document provides an overview of resource trading functionality in **Pillage First, Ask Questions Later**. It covers
implementation details, notes important files, and caveats.

## 2. Merchants

Every level of the Marketplace provides one merchant. How fast merchants are and how much they carry depends on the tribe
([merchants.ts](../../packages/game-assets/src/merchants.ts)), and buildings can raise their capacity.

Every transfer is a `resourceTransfer` event. Resources and merchants leave the village as soon as it's created. Once it
resolves, resources are unloaded and a second, empty `resourceTransfer` brings the merchants home. Merchants are only
free again after that.

## 3. Sending resources

Resources can be sent to any village of the player, either once, repeatedly or on a schedule (trade routes). They can
also be sent to a village of another player as a gift, which improves the reputation with its faction. See
[NPC_BEHAVIOR.md](NPC_BEHAVIOR.md) for details.

## 4. Trading with other players

A trade offer exchanges one resource for another. Its _trade ratio_ is the requested amount divided by the offered
amount: how much the buyer pays for every resource. Offers are stored in the `trade_offers` table, both those of NPC
players and those of the player.

Nothing is set aside for an offer. When it's accepted, both villages need to have the resources and enough free
merchants. If they do, merchants of both sides depart at the same time. These are 2 regular `resourceTransfer` events,
which remember whose offer they belong to (`tradeOfferVillageId`), so that they aren't mistaken for gifts.

Which NPC players trade, and what they consider a fair price, depends on their reputation:

| Reputation             | Trade ratio |
|------------------------|-------------|
| Ecstatic               | 0.8 - 1.1   |
| Honored                | 0.9 - 1.2   |
| Respected              | 1 - 1.4     |
| Friendly               | 1.1 - 1.6   |
| Neutral                | 1.2 - 2     |
| Unfriendly and below   | don't trade |

### Offers of NPC players

NPC players don't post anything until the player looks for offers. Only then is the market filled up to 40 offers
within 30% of the size of the map, which keeps thousands of villages from having to think about trading.

- Every village has at most one offer, and closer villages are picked more often.
- Villages need a Marketplace. They don't trade while their merchants are away or while they recover from an attack.
- They prefer to offer what they have the most of, up to half of it, limited by what their merchants can carry.
- They never ask for more than merchants of the village that looks for offers could carry.
- Offers expire after 2 to 24 hours, divided by the speed of the game world.

Offers disappear early if the reputation drops too low or if their village gets busy. An offer that can't be fulfilled
anymore is removed when the player tries to accept it.

### Offers of the player

A village can post one offer per level of its Marketplace. They stay up until they're accepted, withdrawn or until the
village is lost.

Each time NPC players act (see `npcActivity` in [NPC_BEHAVIOR.md](NPC_BEHAVIOR.md)), up to 3 of them consider each offer.
They all have a price in mind, picked at random from the table above, and accept the offer if it's at least as good. An
offer is skipped for as long as its village is missing resources or merchants. NPC players don't buy more than once at a
time.

## 5. Implementation

- [npc-trade.ts](../../packages/api/src/utils/npc-trade.ts) decides what NPC players offer and buy,
  [trade-offers.ts](../../packages/api/src/utils/trade-offers.ts) manages offers and carries out trades.
- [resource-transfer-resolver.ts](../../packages/api/src/http/events/resolvers/resource-transfer-resolver.ts) moves
  merchants, [trade-route-resolver.ts](../../packages/api/src/http/events/resolvers/trade-route-resolver.ts) starts
  scheduled transfers.
- All numbers that concern NPC players live in [npc.ts](../../packages/game-assets/src/npc.ts).
