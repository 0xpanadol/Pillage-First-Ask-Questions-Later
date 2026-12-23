import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, test } from 'vitest';
import { addPathsToRedirects, addPathsToSitemap } from '../public-paths';

const readPublicFile = (fileName: string): string => {
  return readFileSync(
    resolve(import.meta.dirname, '../../../public', fileName),
    'utf8',
  );
};

const paths = ['/wiki', '/wiki/troops/rat'];

describe(addPathsToRedirects, () => {
  test('adds a rule for every path before the catch-all rule', () => {
    const rules = addPathsToRedirects(readPublicFile('_redirects'), paths)
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith('#'));

    expect(rules.slice(-3, -1)).toStrictEqual([
      '/wiki /wiki/index.html 200',
      '/wiki/troops/rat /wiki/troops/rat/index.html 200',
    ]);
    expect(rules.at(-1)).toMatch(/^\/\*\s/u);
  });

  test('throws if there is no catch-all rule', () => {
    expect(() => addPathsToRedirects('/ /index.html 200', paths)).toThrow(
      'Could not find the catch-all rule',
    );
  });
});

describe(addPathsToSitemap, () => {
  test('adds a location for every path and keeps the existing ones', () => {
    const sitemap = readPublicFile('sitemap.xml');
    const updatedSitemap = addPathsToSitemap(sitemap, paths);

    const getLocations = (content: string): string[] => {
      return [...content.matchAll(/<loc>(.+?)<\/loc>/gu)].map(([, url]) => url);
    };

    expect(getLocations(updatedSitemap)).toStrictEqual([
      ...getLocations(sitemap),
      'https://pillagefirst.com/wiki',
      'https://pillagefirst.com/wiki/troops/rat',
    ]);
    expect(updatedSitemap.trimEnd().endsWith('</urlset>')).toBe(true);
  });

  test('throws if the sitemap is not complete', () => {
    expect(() => addPathsToSitemap('<urlset>', paths)).toThrow(
      'Could not find the closing tag',
    );
  });
});
