import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  calculateBuildingCostForLevel,
  calculateBuildingDurationForLevel,
  calculateBuildingEffectValues,
  calculateTotalCulturePointsForLevel,
  calculateTotalPopulationForLevel,
  getBuildingDefinition,
} from '@pillage-first/game-assets/utils/buildings';
import type { Building } from '@pillage-first/types/models/building';
import type { Effect } from '@pillage-first/types/models/effect';
import type { Server } from '@pillage-first/types/models/server';
import { PLAYABLE_TRIBES, type Tribe } from '@pillage-first/types/models/tribe';
import { formatNumber } from '@pillage-first/utils/format';
import { buildingEffectUnits } from 'app/(game)/(village-slug)/(village)/(...building-field-id)/constants/building-benefits';
import { combineDefenceEffects } from 'app/(game)/(village-slug)/(village)/(...building-field-id)/utils/combine-defence-effects';
import { formatBuildingEffectValue } from 'app/(game)/(village-slug)/(village)/(...building-field-id)/utils/format-building-effect-value';
import { getBuildingSpecificColumns } from 'app/(public)/(wiki)/(buildings)/(...building-slug)/utils/building-specific-columns';
import { WikiHeading } from 'app/(public)/(wiki)/components/wiki-heading';
import { WikiIconLabel } from 'app/(public)/(wiki)/components/wiki-icon-label';
import { WikiSelect } from 'app/(public)/(wiki)/components/wiki-select';
import { WikiServerSpeedSelect } from 'app/(public)/(wiki)/components/wiki-server-speed-select';
import {
  WikiTable,
  type WikiTableColumn,
} from 'app/(public)/(wiki)/components/wiki-table';
import { getBuildingTribe } from 'app/(public)/(wiki)/utils/wiki-content';
import { formatTime } from 'app/utils/time';

const getLevels = (maxLevel: number): number[] => {
  return Array.from({ length: maxLevel }, (_, index) => index + 1);
};

const mainBuilding = getBuildingDefinition('MAIN_BUILDING');

const mainBuildingLevelOptions = getLevels(mainBuilding.maxLevel).map(
  (level) => ({ value: level, label: `${level}` }),
);

const resourceTypes = ['wood', 'clay', 'iron', 'wheat'] as const;

const effectsScaledByServerSpeed = new Set<Effect['id']>([
  'woodProduction',
  'clayProduction',
  'ironProduction',
  'wheatProduction',
]);

const areEffectsTribeSpecific = ({ effects }: Building): boolean => {
  const values = PLAYABLE_TRIBES.map((tribe) => JSON.stringify(effects(tribe)));

  return new Set(values).size > 1;
};

type BuildingLevelTableProps = {
  building: Building;
};

export const BuildingLevelTable = ({ building }: BuildingLevelTableProps) => {
  const { t } = useTranslation('public');
  const { t: tAssets } = useTranslation();
  const [serverSpeed, setServerSpeed] =
    useState<Server['configuration']['speed']>(1);
  const [mainBuildingLevel, setMainBuildingLevel] = useState<number>(1);
  const [tribe, setTribe] = useState<Tribe>(
    getBuildingTribe(building) ?? PLAYABLE_TRIBES[0],
  );

  const { id: buildingId, maxLevel } = building;

  const buildingDurationModifier =
    mainBuilding.effects(tribe)[0].valuesPerLevel[mainBuildingLevel] /
    serverSpeed;

  const getEffects = (level: number) => {
    return combineDefenceEffects(
      calculateBuildingEffectValues(building, level, tribe),
    );
  };

  const effectColumns = getEffects(1).map(
    ({ effectId, type }, index): WikiTableColumn<number> => ({
      id: `effect-${effectId}`,
      header: (
        <WikiIconLabel
          type={effectId}
          unit={type === 'base' ? buildingEffectUnits.get(effectId) : undefined}
        />
      ),
      renderCell: (level) => {
        const effect = getEffects(level)[index];

        return formatBuildingEffectValue(
          effect,
          effect.currentLevelValue,
          effectsScaledByServerSpeed.has(effectId) ? serverSpeed : 1,
        );
      },
    }),
  );

  const columns: [WikiTableColumn<number>, ...WikiTableColumn<number>[]] = [
    {
      id: 'level',
      header: t('Level'),
      renderCell: (level) => level,
    },
    ...resourceTypes.map(
      (type, index): WikiTableColumn<number> => ({
        id: type,
        header: <WikiIconLabel type={type} />,
        renderCell: (level) =>
          formatNumber(calculateBuildingCostForLevel(buildingId, level)[index]),
      }),
    ),
    {
      id: 'duration',
      header: <WikiIconLabel type="buildingDuration" />,
      renderCell: (level) =>
        formatTime(
          calculateBuildingDurationForLevel(buildingId, level) *
            buildingDurationModifier,
        ),
    },
    {
      id: 'population',
      header: <WikiIconLabel type="population" />,
      renderCell: (level) =>
        formatNumber(calculateTotalPopulationForLevel(buildingId, level)),
    },
    {
      id: 'culture-points',
      header: (
        <WikiIconLabel
          type="culturePoints"
          unit={t('/day')}
        />
      ),
      renderCell: (level) =>
        formatNumber(calculateTotalCulturePointsForLevel(buildingId, level)),
    },
    ...effectColumns,
    ...getBuildingSpecificColumns(buildingId, serverSpeed),
  ];

  return (
    <>
      <WikiHeading>{t('Levels')}</WikiHeading>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <WikiServerSpeedSelect
          serverSpeed={serverSpeed}
          onServerSpeedChange={setServerSpeed}
        />
        <WikiSelect
          label={t('Main Building level')}
          value={mainBuildingLevel}
          options={mainBuildingLevelOptions}
          onValueChange={setMainBuildingLevel}
        />
        {areEffectsTribeSpecific(building) && (
          <WikiSelect<Tribe>
            label={t('Tribe')}
            value={tribe}
            options={PLAYABLE_TRIBES.map((tribe) => ({
              value: tribe,
              label: tAssets(`TRIBES.${tribe.toUpperCase()}`),
            }))}
            onValueChange={setTribe}
          />
        )}
      </div>
      <WikiTable
        caption={t('Costs and benefits of every level')}
        columns={columns}
        rows={getLevels(maxLevel)}
        getRowId={(level) => level}
      />
    </>
  );
};
