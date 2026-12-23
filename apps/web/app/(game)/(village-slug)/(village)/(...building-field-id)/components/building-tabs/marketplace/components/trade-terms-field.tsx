import { useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import type { Resource } from '@pillage-first/types/models/resource';
import type { NewTradeOffer } from '@pillage-first/types/models/trade-offer';
import { Icon } from 'app/components/icon';
import { FormControl, FormField, FormItem } from 'app/components/ui/form';
import { Input } from 'app/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from 'app/components/ui/select';
import { clampResourceAmount, resourceTypes } from '../utils/resources';

type TradeTermsFieldProps = {
  label: string;
  resourceName: 'offeredResource' | 'requestedResource';
  amountName: 'offeredAmount' | 'requestedAmount';
  maxAmount?: number;
  onResourceChange: (resource: Resource) => void;
};

export const TradeTermsField = ({
  label,
  resourceName,
  amountName,
  maxAmount = Number.MAX_SAFE_INTEGER,
  onResourceChange,
}: TradeTermsFieldProps) => {
  const { t } = useTranslation();
  const form = useFormContext<NewTradeOffer>();

  return (
    <fieldset className="flex flex-col gap-2 flex-1 min-w-60">
      <legend className="mb-2 text-sm font-medium">{label}</legend>
      <div className="flex gap-2">
        <FormField
          control={form.control}
          name={resourceName}
          render={({ field }) => (
            <FormItem className="w-32">
              <Select
                value={field.value}
                onValueChange={onResourceChange}
              >
                <FormControl>
                  <SelectTrigger
                    aria-label={t('Resource')}
                    className="w-full bg-emerald-50/50 dark:bg-emerald-950/20"
                  >
                    <SelectValue />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {resourceTypes.map((resource) => (
                    <SelectItem
                      key={resource}
                      value={resource}
                    >
                      <span className="flex items-center gap-1">
                        <Icon
                          type={resource}
                          className="size-5"
                        />
                        {t(resource)}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name={amountName}
          render={({ field }) => (
            <FormItem className="flex-1">
              <FormControl>
                <Input
                  aria-label={t('Amount')}
                  type="number"
                  min={0}
                  max={maxAmount}
                  value={field.value === 0 ? '' : field.value}
                  placeholder="0"
                  className="bg-emerald-50/50 dark:bg-emerald-950/20"
                  onChange={(event) => {
                    field.onChange(
                      clampResourceAmount(event.target.value, maxAmount),
                    );
                  }}
                />
              </FormControl>
            </FormItem>
          )}
        />
      </div>
    </fieldset>
  );
};
