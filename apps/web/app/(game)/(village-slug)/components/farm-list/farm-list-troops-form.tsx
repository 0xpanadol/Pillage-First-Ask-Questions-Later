import { type ReactNode, useId } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { getFarmListUnits } from '@pillage-first/game-assets/utils/farm-lists';
import { calculateTotalCarryCapacity } from '@pillage-first/game-assets/utils/troops';
import {
  type TroopAmounts,
  troopEntries,
} from '@pillage-first/types/models/troop';
import { formatNumber } from '@pillage-first/utils/format';
import { useTribe } from 'app/(game)/(village-slug)/hooks/use-tribe';
import { Icon } from 'app/components/icon';
import { unitIdToUnitIconMapper } from 'app/components/icons/icons';
import { Button } from 'app/components/ui/button';
import { DialogFooter } from 'app/components/ui/dialog';
import { Input } from 'app/components/ui/input';

type FarmListTroopsFormValues = {
  troops: TroopAmounts;
};

type FarmListTroopsFormProps = {
  children?: ReactNode;
  defaultTroops?: TroopAmounts;
  isSubmitDisabled?: boolean;
  submitLabel: string;
  onSubmit: (troops: TroopAmounts) => void;
  onCancel: () => void;
};

const getSelectedTroops = (troops: TroopAmounts): TroopAmounts => {
  return Object.fromEntries(
    troopEntries(troops).filter(([, amount]) => amount > 0),
  );
};

export const FarmListTroopsForm = ({
  children,
  defaultTroops = {},
  isSubmitDisabled = false,
  submitLabel,
  onSubmit,
  onCancel,
}: FarmListTroopsFormProps) => {
  const { t } = useTranslation();
  const formId = useId();
  const tribe = useTribe();
  const units = getFarmListUnits(tribe);

  const { control, handleSubmit, register } = useForm<FarmListTroopsFormValues>(
    {
      defaultValues: {
        troops: defaultTroops,
      },
    },
  );

  const troops = getSelectedTroops(useWatch({ control, name: 'troops' }));
  const carryCapacity = calculateTotalCarryCapacity(troops);

  return (
    <form
      onSubmit={handleSubmit(() => onSubmit(troops))}
      className="flex flex-col gap-4"
    >
      {children}
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-medium">
          {t('Troops for every raid')}
        </legend>
        <div className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-3">
          {units.map(({ id }) => {
            const inputId = `${formId}-${id}`;

            return (
              <div
                key={id}
                className="flex items-center gap-2"
              >
                <label htmlFor={inputId}>
                  <Icon
                    type={unitIdToUnitIconMapper(id)}
                    className="size-6 shrink-0"
                    shouldShowTooltip={false}
                    data-tooltip-id="general-tooltip"
                    data-tooltip-content={t(`UNITS.${id}.NAME`, { count: 1 })}
                  />
                  <span className="sr-only">
                    {t(`UNITS.${id}.NAME`, { count: 1 })}
                  </span>
                </label>
                <Input
                  id={inputId}
                  type="number"
                  min={0}
                  step={1}
                  placeholder="0"
                  className="h-8 px-2"
                  {...register(`troops.${id}`, {
                    setValueAs: (value) =>
                      Math.max(0, Math.trunc(Number(value))),
                  })}
                />
              </div>
            );
          })}
        </div>
        <span className="flex items-center gap-1 text-sm text-muted-foreground">
          <Icon
            type="unitCarryCapacity"
            className="size-4"
            shouldShowTooltip={false}
          />
          {t('Carry capacity')}: {formatNumber(carryCapacity)}
        </span>
      </fieldset>
      <DialogFooter>
        <Button
          variant="outline"
          onClick={onCancel}
        >
          {t('Cancel')}
        </Button>
        <Button
          type="submit"
          disabled={isSubmitDisabled || Object.keys(troops).length === 0}
        >
          {submitLabel}
        </Button>
      </DialogFooter>
    </form>
  );
};
