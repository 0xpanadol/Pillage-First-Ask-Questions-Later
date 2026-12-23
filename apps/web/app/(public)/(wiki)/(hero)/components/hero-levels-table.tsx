import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  calculateHeroAttributePoints,
  calculateHeroLevelExperience,
  calculateHeroRevivalCost,
  calculateHeroRevivalTime,
} from '@pillage-first/game-assets/utils/hero';
import type { Server } from '@pillage-first/types/models/server';
import {
  PLAYABLE_TRIBES,
  type PlayableTribe,
} from '@pillage-first/types/models/tribe';
import { formatNumber } from '@pillage-first/utils/format';
import { WikiResources } from 'app/(public)/(wiki)/components/wiki-resources';
import { WikiSelect } from 'app/(public)/(wiki)/components/wiki-select';
import { WikiServerSpeedSelect } from 'app/(public)/(wiki)/components/wiki-server-speed-select';
import { WikiTable } from 'app/(public)/(wiki)/components/wiki-table';
import { formatTime } from 'app/utils/time';

// Every level up to 20, and only a few of those that take ages to reach.
const levels = [
  ...Array.from({ length: 21 }, (_, index) => index),
  25,
  30,
  40,
  50,
  75,
  99,
];

export const HeroLevelsTable = () => {
  const { t } = useTranslation('public');
  const { t: tAssets } = useTranslation();
  const [tribe, setTribe] = useState<PlayableTribe>(PLAYABLE_TRIBES[0]);
  const [serverSpeed, setServerSpeed] =
    useState<Server['configuration']['speed']>(1);

  return (
    <>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <WikiSelect<PlayableTribe>
          label={t('Tribe')}
          value={tribe}
          options={PLAYABLE_TRIBES.map((tribe) => ({
            value: tribe,
            label: tAssets(`TRIBES.${tribe.toUpperCase()}`),
          }))}
          onValueChange={setTribe}
        />
        <WikiServerSpeedSelect
          serverSpeed={serverSpeed}
          onServerSpeedChange={setServerSpeed}
        />
      </div>
      <WikiTable
        caption={t('Experience and revival of heroes at every level')}
        columns={[
          { id: 'level', header: t('Level'), renderCell: (level) => level },
          {
            id: 'experience',
            header: t('Experience'),
            renderCell: (level) =>
              formatNumber(calculateHeroLevelExperience(level)),
          },
          {
            id: 'ability-points',
            header: t('Ability points'),
            renderCell: calculateHeroAttributePoints,
          },
          {
            id: 'revival-cost',
            header: t('Revival cost'),
            renderCell: (level) => (
              <WikiResources
                resources={calculateHeroRevivalCost(tribe, level)}
              />
            ),
          },
          {
            id: 'revival-duration',
            header: t('Revival duration'),
            renderCell: (level) =>
              formatTime(calculateHeroRevivalTime(level) / serverSpeed),
          },
        ]}
        rows={levels}
        getRowId={(level) => level}
      />
    </>
  );
};
