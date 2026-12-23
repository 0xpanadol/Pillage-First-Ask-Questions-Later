import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { isSmithyUpgradeableUnit } from '@pillage-first/game-assets/utils/units';
import type { Server } from '@pillage-first/types/models/server';
import type { Unit } from '@pillage-first/types/models/unit';
import { AnimalHabitats } from 'app/(public)/(wiki)/(troops)/(...unit-slug)/components/animal-habitats';
import { UnitAttributes } from 'app/(public)/(wiki)/(troops)/(...unit-slug)/components/unit-attributes';
import { UnitFacts } from 'app/(public)/(wiki)/(troops)/(...unit-slug)/components/unit-facts';
import { UnitTrainingTable } from 'app/(public)/(wiki)/(troops)/(...unit-slug)/components/unit-training-table';
import { UnitUpgradeTable } from 'app/(public)/(wiki)/(troops)/(...unit-slug)/components/unit-upgrade-table';
import { WikiServerSpeedSelect } from 'app/(public)/(wiki)/components/wiki-server-speed-select';
import { isTrainableUnit } from 'app/(public)/(wiki)/utils/unit-training';

type UnitDetailsProps = {
  unit: Unit;
};

export const UnitDetails = ({ unit }: UnitDetailsProps) => {
  const { t } = useTranslation('public');
  const [serverSpeed, setServerSpeed] =
    useState<Server['configuration']['speed']>(1);

  const isTrainable = isTrainableUnit(unit);

  return (
    <>
      <UnitAttributes unit={unit} />
      {isTrainable && (
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
          <WikiServerSpeedSelect
            serverSpeed={serverSpeed}
            onServerSpeedChange={setServerSpeed}
          />
          <span className="text-sm text-muted-foreground">
            {t('Applies to everything below')}
          </span>
        </div>
      )}
      <UnitFacts
        unit={unit}
        serverSpeed={serverSpeed}
      />
      {unit.tribe === 'nature' && <AnimalHabitats unitId={unit.id} />}
      {isTrainable && (
        <UnitTrainingTable
          unit={unit}
          serverSpeed={serverSpeed}
        />
      )}
      {isTrainable && isSmithyUpgradeableUnit(unit) && (
        <UnitUpgradeTable
          unit={unit}
          serverSpeed={serverSpeed}
        />
      )}
    </>
  );
};
