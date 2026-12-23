import { useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { CoordinateInput } from 'app/(game)/(village-slug)/components/coordinate-input';
import { useCurrentVillage } from 'app/(game)/(village-slug)/hooks/current-village/use-current-village';
import { usePlayerVillageListing } from 'app/(game)/(village-slug)/hooks/use-player-village-listing';
import { useServer } from 'app/(game)/(village-slug)/hooks/use-server';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from 'app/components/ui/select';
import { createTroopFormTargetFromCoordinates } from '../utils/troop-form';

type TargetFormValues = {
  target: {
    tileId?: number;
    x?: number;
    y?: number;
  };
};

type PlayerVillageSelectorProps = {
  disabled?: boolean;
  excludedVillageIds?: number[];
};

const emptyVillageIds: number[] = [];

export const PlayerVillageSelector = ({
  disabled = false,
  excludedVillageIds = emptyVillageIds,
}: PlayerVillageSelectorProps) => {
  const { t } = useTranslation();
  const { currentVillage } = useCurrentVillage();
  const { playerVillages } = usePlayerVillageListing();
  const { watch, setValue } = useFormContext<TargetFormValues>();
  const target = watch('target');

  const otherVillages = playerVillages.filter(
    (village) =>
      village.id !== currentVillage.id &&
      !excludedVillageIds.includes(village.id),
  );

  return (
    <div className="flex flex-col">
      <div className="flex items-center">
        <label
          htmlFor="village-selector"
          className="text-sm font-medium"
        >
          {t('Village:')}
        </label>
        <Select
          disabled={disabled}
          value={target.tileId?.toString() ?? ''}
          onValueChange={(value) => {
            const tileId = Number.parseInt(value, 10);
            const village = otherVillages.find(
              (candidate) => candidate.tileId === tileId,
            );

            if (!village) {
              return;
            }

            setValue('target', {
              tileId,
              x: village.coordinates.x,
              y: village.coordinates.y,
            });
          }}
        >
          <SelectTrigger
            id="village-selector"
            className="w-48 h-8 bg-emerald-50/50 dark:bg-emerald-950/20"
          >
            <SelectValue placeholder={t('Select village')} />
          </SelectTrigger>
          <SelectContent>
            {otherVillages.map((village) => (
              <SelectItem
                key={village.id}
                value={village.tileId.toString()}
              >
                {village.name} ({village.coordinates.x}|{village.coordinates.y})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
};

type CoordinateSelectorProps = {
  disabled?: boolean;
};

export const CoordinateSelector = ({
  disabled = false,
}: CoordinateSelectorProps) => {
  const { t } = useTranslation();
  const { watch, setValue } = useFormContext<TargetFormValues>();
  const { mapSize } = useServer();
  const target = watch('target');

  const labels = {
    x: t('x coordinate'),
    y: t('y coordinate'),
  };

  const updateTarget = (nextTarget: TargetFormValues['target']) => {
    const targetFromCoordinates = createTroopFormTargetFromCoordinates(
      nextTarget,
      mapSize,
    );

    setValue('target', {
      ...nextTarget,
      tileId: targetFromCoordinates.tileId,
    });
  };

  return (
    <div className="flex gap-4">
      {(['x', 'y'] as const).map((axis) => (
        <div
          key={axis}
          className="flex flex-col gap-1"
        >
          <label
            htmlFor={`target-${axis}`}
            className="text-xs font-medium text-muted-foreground"
          >
            {labels[axis]}
          </label>
          <CoordinateInput
            id={`target-${axis}`}
            className="bg-emerald-50/50 dark:bg-emerald-950/20"
            disabled={disabled}
            limit={Math.floor(mapSize / 2)}
            value={target[axis]}
            onValueChange={(value) =>
              updateTarget({ ...target, [axis]: value })
            }
          />
        </div>
      ))}
    </div>
  );
};
