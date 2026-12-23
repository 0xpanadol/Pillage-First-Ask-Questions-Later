// @vitest-environment happy-dom

import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';
import { useWikiSearch } from 'app/(public)/(wiki)/hooks/use-wiki-search';

const search = (query: string): string[] => {
  const { result } = renderHook(() => useWikiSearch(query));

  return result.current.map(({ path }) => path);
};

afterEach(() => {
  cleanup();
});

describe(useWikiSearch, () => {
  test('finds nothing without a query', () => {
    expect(search('')).toStrictEqual([]);
    expect(search('   ')).toStrictEqual([]);
  });

  test('finds topics, buildings and units', () => {
    expect(search('conquest')).toContain('/wiki/conquest');
    expect(search('barracks')).toStrictEqual([
      '/wiki/buildings/barracks',
      '/wiki/buildings/great-barracks',
    ]);
    expect(search('phalanx')).toStrictEqual(['/wiki/troops/phalanx']);
  });

  test('finds topics by what they are about', () => {
    expect(search('oases')).toContain('/wiki/map');
  });

  test('ignores case, additional spaces and the order of words', () => {
    expect(search('  BARRACKS   great ')).toStrictEqual([
      '/wiki/buildings/great-barracks',
    ]);
  });

  test('only finds pages that contain all of the words', () => {
    expect(search('barracks phalanx')).toStrictEqual([]);
  });
});
