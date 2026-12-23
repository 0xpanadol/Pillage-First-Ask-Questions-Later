import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { wikiTopics } from 'app/(public)/(wiki)/constants/wiki-topics';
import {
  wikiBuildings,
  wikiUnits,
} from 'app/(public)/(wiki)/utils/wiki-content';
import { getWikiBuildingPath, getWikiUnitPath } from 'app/utils/wiki';

type WikiSearchResult = {
  path: string;
  title: string;
  category: string;
};

export const useWikiSearch = (query: string): WikiSearchResult[] => {
  const { t } = useTranslation();

  const pages = useMemo(
    () => [
      ...wikiTopics.map(({ slug, title, summary }) => ({
        path: `/wiki/${slug}`,
        title,
        category: 'Topic',
        keywords: `${title} ${summary}`.toLowerCase(),
      })),
      ...wikiBuildings.map(({ id }) => {
        const title = t(`BUILDINGS.${id}.NAME`);

        return {
          path: getWikiBuildingPath(id),
          title,
          category: 'Building',
          keywords: title.toLowerCase(),
        };
      }),
      ...wikiUnits.map(({ id, tribe }) => {
        const title = t(`UNITS.${id}.NAME`);

        return {
          path: getWikiUnitPath(id),
          title,
          category: t(`TRIBES.${tribe.toUpperCase()}`),
          keywords: title.toLowerCase(),
        };
      }),
    ],
    [t],
  );

  const words = query.toLowerCase().split(/\s+/u).filter(Boolean);

  if (words.length === 0) {
    return [];
  }

  return pages.filter(({ keywords }) =>
    words.every((word) => keywords.includes(word)),
  );
};
