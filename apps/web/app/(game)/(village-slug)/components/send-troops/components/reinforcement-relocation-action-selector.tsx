import { useTranslation } from 'react-i18next';
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
} from 'app/components/ui/form';
import { RadioGroup, RadioGroupOption } from 'app/components/ui/radio-group';

type ReinforcementRelocationActionSelectorProps = {
  isRelocationEnabled?: boolean;
};

export const ReinforcementRelocationActionSelector = ({
  isRelocationEnabled = true,
}: ReinforcementRelocationActionSelectorProps) => {
  const { t } = useTranslation();

  return (
    <FormField
      name="action"
      render={({ field }) => (
        <FormItem className="space-y-2 border-l dark:border-border pl-4">
          <FormLabel>{t('Action')}</FormLabel>
          <FormControl>
            <RadioGroup
              onValueChange={field.onChange}
              value={field.value}
              aria-label={t('Action')}
              className="flex flex-col space-y-2"
            >
              <RadioGroupOption value="reinforcement">
                {t('Reinforcement')}
              </RadioGroupOption>
              {isRelocationEnabled && (
                <RadioGroupOption value="relocation">
                  {t('Relocation')}
                </RadioGroupOption>
              )}
            </RadioGroup>
          </FormControl>
        </FormItem>
      )}
    />
  );
};
