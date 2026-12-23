import { describe, expect, test } from 'vitest';
import { wikiBuildings } from 'app/(public)/(wiki)/utils/wiki-content';

describe('wikiBuildings', () => {
  test('covers buildings of every tribe, but not the ones of animals', () => {
    const buildingIds = wikiBuildings.map(({ id }) => id);

    expect(buildingIds).toContain('SPARTAN_WALL');
    expect(buildingIds).toContain('NATAR_WALL');
    expect(buildingIds).not.toContain('NATURE_WALL');
  });
});
