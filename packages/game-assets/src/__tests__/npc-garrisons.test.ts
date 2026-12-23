import { describe, expect, test } from 'vitest';
import { TRIBES } from '@pillage-first/types/models/tribe';
import { npcGarrisons } from '../npc-garrisons';
import { getUnitDefinition } from '../utils/units';

describe('npc garrisons', () => {
  test('exist for every tribe that owns villages', () => {
    expect(new Set(npcGarrisons.keys())).toStrictEqual(
      new Set(TRIBES.filter((tribe) => tribe !== 'nature')),
    );
  });

  test.each([...npcGarrisons])(
    'of %s consist of their own units and grow with the village',
    (tribe, garrisonsByVillageSize) => {
      let previousAmount = 0;

      expect([...garrisonsByVillageSize.keys()]).toStrictEqual([
        ...npcGarrisons.get('gauls')!.keys(),
      ]);

      for (const garrison of garrisonsByVillageSize.values()) {
        let amount = 0;

        for (const [unitId, min, max] of garrison) {
          expect(getUnitDefinition(unitId).tribe).toBe(tribe);
          expect(min).toBeLessThan(max);

          amount += min;
        }

        expect(amount).toBeGreaterThan(previousAmount);

        previousAmount = amount;
      }
    },
  );
});
