import {
  calculateCulturePointsCelebrationDuration,
  LARGE_CELEBRATION_TOWN_HALL_LEVEL,
} from '@pillage-first/game-assets/utils/culture-points';
import { calculateGatherersHutPartySize } from '@pillage-first/game-assets/utils/gatherers-hut';
import type { Building } from '@pillage-first/types/models/building';
import type { Server } from '@pillage-first/types/models/server';
import { formatNumber } from '@pillage-first/utils/format';
import { getBuildingDefence } from '@pillage-first/utils/game/combat';
import type { WikiTableColumn } from 'app/(public)/(wiki)/components/wiki-table';
import { formatTime } from 'app/utils/time';

type ServerSpeed = Server['configuration']['speed'];

const administrationBuildingDefenceColumn: WikiTableColumn<number> = {
  id: 'defence',
  header: 'Defence',
  renderCell: (level) =>
    formatNumber(getBuildingDefence('gauls', 0, level).flatDefence),
};

const columnsByBuildingId = new Map<
  Building['id'],
  (serverSpeed: ServerSpeed) => WikiTableColumn<number>[]
>([
  [
    'GATHERERS_HUT',
    () => [
      {
        id: 'party-size',
        header: 'Gatherers',
        renderCell: (level) =>
          formatNumber(calculateGatherersHutPartySize(level)),
      },
    ],
  ],
  ['RESIDENCE', () => [administrationBuildingDefenceColumn]],
  ['COMMAND_CENTER', () => [administrationBuildingDefenceColumn]],
  [
    'TOWN_HALL',
    (serverSpeed) => [
      {
        id: 'small-celebration',
        header: 'Small celebration',
        renderCell: (townHallLevel) =>
          formatTime(
            calculateCulturePointsCelebrationDuration({
              celebrationType: 'small',
              townHallLevel,
              serverSpeed,
            }),
          ),
      },
      {
        id: 'large-celebration',
        header: 'Large celebration',
        renderCell: (townHallLevel) =>
          townHallLevel < LARGE_CELEBRATION_TOWN_HALL_LEVEL
            ? '–'
            : formatTime(
                calculateCulturePointsCelebrationDuration({
                  celebrationType: 'large',
                  townHallLevel,
                  serverSpeed,
                }),
              ),
      },
    ],
  ],
]);

// Covers what buildings do for the village other than through their effects.
export const getBuildingSpecificColumns = (
  buildingId: Building['id'],
  serverSpeed: ServerSpeed,
): WikiTableColumn<number>[] => {
  return columnsByBuildingId.get(buildingId)?.(serverSpeed) ?? [];
};
