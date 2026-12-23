import type { UseFormReturn } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import type { z } from 'zod';
import type { Building } from '@pillage-first/types/models/building';
import type { ScoutingTarget } from '@pillage-first/types/models/game-event';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
} from 'app/components/ui/form';
import { RadioGroup, RadioGroupOption } from 'app/components/ui/radio-group';
import type { AttackOrRaidConfirmationOption } from '../hooks/use-attack-or-raid-form';
import type { attackOrRaidFormSchema } from '../utils/schema';
import { CatapultTargetSelect } from './catapult-target-select';

type AttackOrRaidFormValues = z.infer<typeof attackOrRaidFormSchema>;

type AttackOrRaidConfirmationOptionsProps = {
  confirmationOption: AttackOrRaidConfirmationOption | null;
  form: UseFormReturn<AttackOrRaidFormValues, unknown, AttackOrRaidFormValues>;
};

type ScoutingTargetSelectorProps = {
  scoutingTargets: ScoutingTarget[];
};

const ScoutingTargetSelector = ({
  scoutingTargets,
}: ScoutingTargetSelectorProps) => {
  const { t } = useTranslation();

  const labels = {
    defensiveStructures: t('Defensive buildings and troops'),
    resources: t('Resources and troops'),
  };

  return (
    <FormField
      name="scoutingTarget"
      render={({ field }) => (
        <FormItem>
          <FormControl>
            <RadioGroup
              onValueChange={field.onChange}
              value={field.value}
              className="flex flex-col gap-2"
            >
              {scoutingTargets.map((scoutingTarget) => (
                <RadioGroupOption
                  key={scoutingTarget}
                  value={scoutingTarget}
                >
                  {labels[scoutingTarget]}
                </RadioGroupOption>
              ))}
            </RadioGroup>
          </FormControl>
        </FormItem>
      )}
    />
  );
};

type CatapultTargetSelectorProps = {
  catapultTargetBuildingIds: Building['id'][];
  index: 0 | 1;
};

const CatapultTargetSelector = ({
  catapultTargetBuildingIds,
  index,
}: CatapultTargetSelectorProps) => {
  const { t } = useTranslation();

  return (
    <FormField
      name={`catapultTargets.${index}`}
      render={({ field }) => (
        <FormItem className="space-y-2">
          <FormLabel>
            {index === 0 ? t('Target building') : t('Second target building')}
          </FormLabel>
          <FormControl>
            <CatapultTargetSelect
              buildingIds={catapultTargetBuildingIds}
              onValueChange={field.onChange}
              value={field.value}
            />
          </FormControl>
        </FormItem>
      )}
    />
  );
};

type HeroOasisAnimalActionSelectorProps = {
  cageAmount: number;
};

const HeroOasisAnimalActionSelector = ({
  cageAmount,
}: HeroOasisAnimalActionSelectorProps) => {
  const { t } = useTranslation();

  return (
    <FormField
      name="heroOasisAnimalAction"
      render={({ field }) => (
        <FormItem>
          <FormControl>
            <RadioGroup
              onValueChange={field.onChange}
              value={field.value}
              className="flex flex-col gap-2"
            >
              <RadioGroupOption value="battle">
                {t('Fight the animals')}
              </RadioGroupOption>
              <RadioGroupOption value="capture">
                {t('Capture up to {{count}} animals with equipped cages', {
                  count: cageAmount,
                })}
              </RadioGroupOption>
            </RadioGroup>
          </FormControl>
        </FormItem>
      )}
    />
  );
};

export const AttackOrRaidConfirmationOptions = ({
  confirmationOption,
  form,
}: AttackOrRaidConfirmationOptionsProps) => {
  if (!confirmationOption || confirmationOption.type === 'catapultTargets') {
    return null;
  }

  return (
    <Form {...form}>
      <div className="space-y-4">
        {confirmationOption.type === 'scoutingTarget' && (
          <ScoutingTargetSelector
            scoutingTargets={confirmationOption.scoutingTargets}
          />
        )}

        {confirmationOption.type === 'heroOasisAnimalAction' && (
          <HeroOasisAnimalActionSelector
            cageAmount={confirmationOption.cageAmount}
          />
        )}
      </div>
    </Form>
  );
};

type AttackOrRaidCatapultTargetOptionsProps = {
  catapultTargetBuildingIds: Building['id'][];
  form: UseFormReturn<AttackOrRaidFormValues, unknown, AttackOrRaidFormValues>;
  targetCount: 1 | 2;
};

export const AttackOrRaidCatapultTargetOptions = ({
  catapultTargetBuildingIds,
  form,
  targetCount,
}: AttackOrRaidCatapultTargetOptionsProps) => {
  return (
    <Form {...form}>
      <div className="flex w-full flex-col gap-2 sm:flex-row">
        <div className="flex w-full">
          <CatapultTargetSelector
            catapultTargetBuildingIds={catapultTargetBuildingIds}
            index={0}
          />
        </div>
        {targetCount === 2 && (
          <div className="flex w-full">
            <CatapultTargetSelector
              catapultTargetBuildingIds={catapultTargetBuildingIds}
              index={1}
            />
          </div>
        )}
      </div>
    </Form>
  );
};
