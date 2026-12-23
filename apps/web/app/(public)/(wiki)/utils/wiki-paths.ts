// React Router reads this file before path aliases are available.
import { getWikiBuildingPath, getWikiUnitPath } from '../../../utils/wiki';
import { wikiTopics } from '../constants/wiki-topics';
import { wikiBuildings, wikiUnits } from './wiki-content';

export const wikiPaths: string[] = [
  '/wiki',
  ...wikiTopics.map(({ slug }) => `/wiki/${slug}`),
  ...wikiBuildings.map(({ id }) => getWikiBuildingPath(id)),
  ...wikiUnits.map(({ id }) => getWikiUnitPath(id)),
];
