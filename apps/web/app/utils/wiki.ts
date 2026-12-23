import type { Building } from '@pillage-first/types/models/building';
import type { Unit } from '@pillage-first/types/models/unit';

export const toWikiSlug = (id: string): string => {
  return id.toLowerCase().replaceAll('_', '-');
};

export const getWikiBuildingPath = (buildingId: Building['id']): string => {
  return `/wiki/buildings/${toWikiSlug(buildingId)}`;
};

// There's a single hero, so they have a whole topic to themselves.
export const getWikiUnitPath = (unitId: Unit['id']): string => {
  return unitId === 'HERO'
    ? '/wiki/hero'
    : `/wiki/troops/${toWikiSlug(unitId)}`;
};
