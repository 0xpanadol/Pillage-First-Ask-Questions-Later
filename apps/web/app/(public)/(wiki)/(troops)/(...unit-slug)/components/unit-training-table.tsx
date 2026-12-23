import { useTranslation } from 'react-i18next';
import { getTrainingBuildingIds } from '@pillage-first/game-assets/utils/units';
import type { Building } from '@pillage-first/types/models/building';
import type { Server } from '@pillage-first/types/models/server';
import type { Unit } from '@pillage-first/types/models/unit';
import { WikiBuildingLink } from 'app/(public)/(wiki)/components/wiki-building-link';
import { WikiHeading } from 'app/(public)/(wiki)/components/wiki-heading';
import {
  WikiTable,
  type WikiTableColumn,
} from 'app/(public)/(wiki)/components/wiki-table';
import {
  calculateTrainingDuration,
  getHealingBuildingId,
} from 'app/(public)/(wiki)/utils/unit-training';
import { formatTime } from 'app/utils/time';

const levels = Array.from({ length: 20 }, (_, index) => index + 1);

const HEALING_DURATION_MODIFIER = 0.5;

type UnitTrainingTableProps = {
  unit: Unit;
  serverSpeed: Server['configuration']['speed'];
};

export const UnitTrainingTable = ({
  unit,
  serverSpeed,
}: UnitTrainingTableProps) => {
  const { t } = useTranslation('public');
  const healingBuildingId = getHealingBuildingId(unit);

  const createColumn = (
    buildingId: Building['id'],
    durationModifier = 1,
  ): WikiTableColumn<number> => {
    const requirement = unit.recruitmentRequirements.find(
      (requirement) => requirement.buildingId === buildingId,
    );

    return {
      id: buildingId,
      header: <WikiBuildingLink buildingId={buildingId} />,
      renderCell: (level) =>
        level < (requirement?.level ?? 1)
          ? '–'
          : formatTime(
              (calculateTrainingDuration(unit, buildingId, level) *
                durationModifier) /
                serverSpeed,
            ),
    };
  };

  return (
    <>
      <WikiHeading>{t('Training duration')}</WikiHeading>
      <WikiTable
        caption={t('Training duration at every level')}
        columns={[
          { id: 'level', header: t('Level'), renderCell: (level) => level },
          ...getTrainingBuildingIds(unit).map((buildingId) =>
            createColumn(buildingId),
          ),
          ...(healingBuildingId
            ? [createColumn(healingBuildingId, HEALING_DURATION_MODIFIER)]
            : []),
        ]}
        rows={levels}
        getRowId={(level) => level}
      />
    </>
  );
};
