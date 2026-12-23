import { useState } from 'react';
import { Input, type InputProps } from 'app/components/ui/input';

type SimulatorNumberInputProps = Omit<
  InputProps,
  'hideSpinner' | 'onChange' | 'type' | 'value'
> & {
  value: number;
  onValueChange: (value: number) => void;
};

export const SimulatorNumberInput = ({
  value,
  min = 0,
  onValueChange,
  onBlur,
  onFocus,
  ...props
}: SimulatorNumberInputProps) => {
  // Keeps the input empty while a new number is being typed, instead of filling it with the smallest one right away.
  const [isCleared, setIsCleared] = useState(false);

  return (
    <Input
      {...props}
      autoComplete="off"
      hideSpinner
      inputMode="numeric"
      min={min}
      placeholder={String(min)}
      // Triggers of popovers would announce it as a button otherwise.
      role="spinbutton"
      type="number"
      value={isCleared ? '' : value}
      onBlur={(event) => {
        setIsCleared(false);
        onBlur?.(event);
      }}
      onChange={({ currentTarget }) => {
        const { valueAsNumber } = currentTarget;
        const isEmpty = Number.isNaN(valueAsNumber);

        setIsCleared(isEmpty);
        onValueChange(isEmpty ? Number(min) : valueAsNumber);
      }}
      onFocus={(event) => {
        event.currentTarget.select();
        onFocus?.(event);
      }}
    />
  );
};
