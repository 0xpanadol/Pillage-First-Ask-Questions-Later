import { prngMulberry32 } from 'ts-seedrandom';
import { npcGarrisons } from '@pillage-first/game-assets/npc-garrisons';
import type { Tribe } from '@pillage-first/types/models/tribe';
import type { TroopAmounts } from '@pillage-first/types/models/troop';
import type { VillageSize } from '@pillage-first/types/models/village';
import { seededRandomIntFromInterval } from '@pillage-first/utils/random';

const GARRISON_MULTIPLIER = 1.2;

// Seeded by its tile, so a village can always tell how many troops it's missing.
export const getNpcGarrison = (
  seed: string,
  tileId: number,
  tribe: Tribe,
  villageSize: VillageSize,
): TroopAmounts => {
  const prng = prngMulberry32(`${seed}-garrison-${tileId}`);
  const garrison: TroopAmounts = {};

  for (const [unitId, min, max] of npcGarrisons.get(tribe)!.get(villageSize)!) {
    garrison[unitId] = seededRandomIntFromInterval(
      prng,
      Math.floor(min * GARRISON_MULTIPLIER),
      Math.floor(max * GARRISON_MULTIPLIER),
    );
  }

  return garrison;
};
