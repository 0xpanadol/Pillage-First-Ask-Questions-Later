import {
  type MouseEvent as ReactMouseEvent,
  type TouchEvent as ReactTouchEvent,
  use,
} from 'react';
import { useTranslation } from 'react-i18next';
import { MdUpgrade } from 'react-icons/md';
import type { BuildingField } from '@pillage-first/types/models/building-field';
import type { BuildingEvent } from '@pillage-first/types/models/game-event';
import {
  BorderIndicator,
  type BorderIndicatorBackgroundVariant,
  type BorderIndicatorBorderVariant,
} from 'app/(game)/(village-slug)/components/border-indicator';
import { BuildingUpgradeStatusContext } from 'app/(game)/(village-slug)/providers/building-upgrade-status-provider';
import { CurrentVillageBuildingQueueContext } from 'app/(game)/(village-slug)/providers/current-village-building-queue-context';

type StaticButtonProps = {
  buildingField: BuildingField;
  backgroundVariant: BorderIndicatorBackgroundVariant;
  variant: BorderIndicatorBorderVariant;
};

const StaticButton = ({
  buildingField,
  backgroundVariant,
  variant,
}: StaticButtonProps) => {
  const { level } = buildingField;
  return (
    <div className="rounded-full non-selectable transition-transform relative pointer-events-none">
      <BorderIndicator
        backgroundVariant={backgroundVariant}
        variant={variant}
      >
        {level}
      </BorderIndicator>
    </div>
  );
};

type UpgradeButtonProps = {
  buildingField: BuildingField;
  nextLevel: number;
  backgroundVariant: BorderIndicatorBackgroundVariant;
  onUpgrade: () => void;
  variant: BorderIndicatorBorderVariant;
};

const UpgradeButton = ({
  buildingField,
  nextLevel,
  backgroundVariant,
  onUpgrade,
  variant,
}: UpgradeButtonProps) => {
  const { t } = useTranslation();
  const { level, buildingId } = buildingField;

  const onUpgradeButtonClick = (event: ReactMouseEvent | ReactTouchEvent) => {
    event.stopPropagation();
    event.preventDefault();
    onUpgrade();
  };

  return (
    <button
      className="group/upgrade hover:scale-125 rounded-full non-selectable cursor-pointer pointer-events-auto transition-transform relative focus:outline-hidden focus:ring-2 focus:ring-black/80 dark:focus:ring-ring"
      type="button"
      aria-label={t('Upgrade {{building}} to level {{level}}', {
        building: t(`BUILDINGS.${buildingId}.NAME`),
        level: nextLevel,
      })}
      onClick={onUpgradeButtonClick}
    >
      <BorderIndicator
        backgroundVariant={backgroundVariant}
        variant={variant}
      >
        <span className="transition-[opacity,scale] motion-reduce:transition-none group-hover/upgrade:scale-50 group-hover/upgrade:opacity-0 group-focus-visible/upgrade:scale-50 group-focus-visible/upgrade:opacity-0">
          {level}
        </span>
        <MdUpgrade className="absolute size-3/4 scale-50 rounded-full text-muted-foreground opacity-0 transition-[opacity,scale] motion-reduce:transition-none group-hover/upgrade:scale-100 group-hover/upgrade:opacity-100 group-focus-visible/upgrade:scale-100 group-focus-visible/upgrade:opacity-100" />
      </BorderIndicator>
    </button>
  );
};

type BuildingUpgradeIndicatorProps = {
  isHovered: boolean;
  buildingField: BuildingField;
  nextLevel: number;
  buildingEvent: BuildingEvent | undefined;
  onUpgrade: () => void;
};

export const BuildingUpgradeIndicator = ({
  buildingField,
  nextLevel,
  isHovered,
  buildingEvent,
  onUpgrade,
}: BuildingUpgradeIndicatorProps) => {
  const { variant, canUpgrade } = use(BuildingUpgradeStatusContext);
  const { buildingUpgradeEventCountByFieldId } = use(
    CurrentVillageBuildingQueueContext,
  );
  const hasActiveOrScheduledUpgrade = buildingUpgradeEventCountByFieldId.has(
    buildingField.id,
  );

  const backgroundVariant = ((): BorderIndicatorBackgroundVariant => {
    if (buildingEvent || hasActiveOrScheduledUpgrade) {
      return 'orange';
    }

    return 'white';
  })();

  const ChildComponent = canUpgrade && isHovered ? UpgradeButton : StaticButton;

  return (
    <ChildComponent
      buildingField={buildingField}
      nextLevel={nextLevel}
      backgroundVariant={backgroundVariant}
      onUpgrade={onUpgrade}
      variant={variant}
    />
  );
};
