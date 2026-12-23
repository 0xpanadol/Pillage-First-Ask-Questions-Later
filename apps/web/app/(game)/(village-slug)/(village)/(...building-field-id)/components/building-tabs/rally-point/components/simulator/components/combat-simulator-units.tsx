import { useTranslation } from 'react-i18next';
import { GiAnvil } from 'react-icons/gi';
import {
  getUnitsByTribe,
  isSmithyUpgradeableUnit,
} from '@pillage-first/game-assets/utils/units';
import type { CombatTroop } from '@pillage-first/types/models/combat';
import type { Tribe } from '@pillage-first/types/models/tribe';
import type { UnitId } from '@pillage-first/types/models/unit';
import { Icon } from 'app/components/icon';
import { unitIdToUnitIconMapper } from 'app/components/icons/icons';
import { LevelInputPopover } from './level-input-popover';
import { SimulatorNumberInput } from './simulator-number-input';

type CombatSimulatorUnitsProps = {
  id: string;
  tribe: Tribe;
  troops: CombatTroop[];
  onAmountChange: (unitId: UnitId, amount: number) => void;
  onSmithyImprovementLevelChange: (
    unitId: UnitId,
    smithyImprovementLevel: number,
  ) => void;
};

export const CombatSimulatorUnits = ({
  id,
  tribe,
  troops,
  onAmountChange,
  onSmithyImprovementLevelChange,
}: CombatSimulatorUnitsProps) => {
  const { t } = useTranslation();
  const troopByUnitId = new Map(troops.map((troop) => [troop.unitId, troop]));

  return (
    <ul className="grid grid-cols-5 gap-x-1 gap-y-3 p-2 @lg:grid-cols-10">
      {getUnitsByTribe(tribe).map((unit) => {
        const { amount = 0, smithyImprovementLevel = 0 } =
          troopByUnitId.get(unit.id) ?? {};
        const unitName = t(`UNITS.${unit.id}.NAME`);

        return (
          <li
            key={unit.id}
            className="flex min-w-0 flex-col items-center gap-1"
          >
            <Icon
              className="size-5"
              type={unitIdToUnitIconMapper(unit.id)}
            />
            <SimulatorNumberInput
              aria-label={t('{{unitName}} amount', { unitName })}
              className="text-center"
              size="numeric"
              value={amount}
              onValueChange={(value) => onAmountChange(unit.id, value)}
            />
            {tribe !== 'nature' && isSmithyUpgradeableUnit(unit) && (
              <div className="relative w-full">
                <GiAnvil
                  aria-hidden
                  className="pointer-events-none absolute top-1/2 left-1 size-3.5 -translate-y-1/2 text-muted-foreground"
                />
                <LevelInputPopover
                  className="pl-5 text-center"
                  id={`combat-simulator-${id}-${unit.id}-smithy-improvement-level`}
                  inputSize="numeric"
                  label={t('{{unitName}} Smithy level', { unitName })}
                  value={smithyImprovementLevel}
                  onValueChange={(value) => {
                    onSmithyImprovementLevelChange(unit.id, value);
                  }}
                />
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
};
