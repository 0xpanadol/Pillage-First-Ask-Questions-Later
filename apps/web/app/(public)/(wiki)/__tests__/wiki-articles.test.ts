import { globSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { kebabCase } from 'moderndash';
import { matchRoutes, type RouteObject } from 'react-router';
import { describe, expect, test } from 'vitest';
import { wikiTopics } from 'app/(public)/(wiki)/constants/wiki-topics';
import { wikiPaths } from 'app/(public)/(wiki)/utils/wiki-paths';
import routes from 'app/routes';

const publicPagesPath = resolve(import.meta.dirname, '../..');

const articles = globSync('**/*.mdx', { cwd: publicPagesPath }).map((path) => {
  return {
    path,
    content: readFileSync(resolve(publicPagesPath, path), 'utf8'),
  };
});

const topicArticles = new Map(
  wikiTopics.map(({ slug }) => [
    `/wiki/${slug}`,
    articles.find(({ path }) =>
      path.replaceAll('\\', '/').endsWith(`(${slug})/mdx/${slug}.mdx`),
    ),
  ]),
);

const getSectionIds = (content: string): string[] => {
  return [...content.matchAll(/^## (.+)$/gmu)].map(([, title]) =>
    kebabCase(title),
  );
};

const getWikiLinks = (content: string): string[] => {
  return [...content.matchAll(/\]\((\/wiki[^)]*)\)/gu)].map(([, link]) => link);
};

describe('wiki articles', () => {
  test('exist for every topic', () => {
    const topicsWithoutArticle = [...topicArticles]
      .filter(([, article]) => !article)
      .map(([path]) => path);

    expect(topicsWithoutArticle).toStrictEqual([]);
  });

  test('have a route that leads to them', () => {
    const pathsWithoutRoute = wikiPaths.filter((path) => {
      const match = matchRoutes(routes as RouteObject[], path)?.at(-1);

      return !match || match.route.id === 'public-not-found-page';
    });

    expect(pathsWithoutRoute).toStrictEqual([]);
  });

  test('never have two sections with the same link', () => {
    for (const [path, article] of topicArticles) {
      const sectionIds = getSectionIds(article!.content);

      expect(new Set(sectionIds).size, path).toBe(sectionIds.length);
    }
  });

  test('only link to pages and sections that exist', () => {
    const brokenLinks = articles.flatMap(({ path, content }) =>
      getWikiLinks(content)
        .filter((link) => {
          const [targetPath, sectionId] = link.split('#');

          if (!wikiPaths.includes(targetPath)) {
            return true;
          }

          return (
            sectionId !== undefined &&
            !getSectionIds(
              topicArticles.get(targetPath)?.content ?? '',
            ).includes(sectionId)
          );
        })
        .map((link) => `${path}: ${link}`),
    );

    expect(brokenLinks).toStrictEqual([]);
  });
});
