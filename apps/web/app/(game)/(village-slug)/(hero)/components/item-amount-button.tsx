import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { formatNumber } from '@pillage-first/utils/format';
import { Button } from 'app/components/ui/button';
import { Input } from 'app/components/ui/input';
import {
  Popover,
  PopoverClose,
  PopoverContent,
  PopoverTrigger,
} from 'app/components/ui/popover';
import { Slider } from 'app/components/ui/slider';

type ItemAmountButtonProps = {
  label: string;
  maxAmount: number;
  disabled: boolean;
  onConfirm: (amount: number) => void;
};

// Asks for an amount only if there is something to choose from
export const ItemAmountButton = ({
  label,
  maxAmount,
  disabled,
  onConfirm,
}: ItemAmountButtonProps) => {
  const { t } = useTranslation();
  const [selectedAmount, setSelectedAmount] = useState(1);

  const amount = Math.min(selectedAmount, maxAmount);

  const selectAmount = (value: number) => {
    setSelectedAmount(Math.max(1, Math.min(maxAmount, Math.trunc(value) || 1)));
  };

  if (maxAmount <= 1) {
    return (
      <Button
        size="sm"
        disabled={disabled}
        onClick={() => onConfirm(1)}
      >
        {label}
      </Button>
    );
  }

  return (
    <Popover
      onOpenChange={() => {
        setSelectedAmount(1);
      }}
    >
      <PopoverTrigger
        render={
          <Button
            size="sm"
            disabled={disabled}
          >
            {label}
          </Button>
        }
      />
      <PopoverContent
        align="end"
        className="flex w-72 max-w-[calc(100vw-1rem)] flex-col gap-3 p-3"
      >
        <div className="flex items-center gap-2">
          <Slider
            aria-label={t('Amount')}
            min={1}
            max={maxAmount}
            value={[amount]}
            onValueChange={([value]) => selectAmount(value)}
          />
          <div className="w-16 shrink-0">
            <Input
              aria-label={t('Amount')}
              type="number"
              min={1}
              max={maxAmount}
              value={amount}
              hideSpinner
              onChange={(event) => {
                selectAmount(Number(event.currentTarget.value));
              }}
            />
          </div>
          <Button
            variant="outline"
            size="fit"
            className="px-1.5 py-1 h-full"
            onClick={() => selectAmount(maxAmount)}
          >
            ({formatNumber(maxAmount)})
          </Button>
        </div>
        <PopoverClose
          render={
            <Button
              disabled={disabled}
              onClick={() => onConfirm(amount)}
            >
              {label}
            </Button>
          }
        />
      </PopoverContent>
    </Popover>
  );
};
