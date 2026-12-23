import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';
import { TbPlusMinus } from 'react-icons/tb';
import { Input, type InputProps } from 'app/components/ui/input';

type CoordinateInputProps = Omit<
  InputProps,
  'max' | 'min' | 'onChange' | 'step' | 'type' | 'value'
> & {
  // Furthest coordinate from the center of the map
  limit: number;
  value: number | undefined;
  onValueChange: (value: number | undefined) => void;
};

export const CoordinateInput = ({
  className,
  disabled,
  id,
  limit,
  value,
  onValueChange,
  ...rest
}: CoordinateInputProps) => {
  const { t } = useTranslation();

  return (
    <div className="flex items-center gap-1">
      <Input
        id={id}
        type="number"
        className={clsx('min-w-16 max-w-20', className)}
        disabled={disabled}
        min={-limit}
        max={limit}
        step={1}
        value={value ?? ''}
        onChange={({ target: { valueAsNumber } }) => {
          onValueChange(
            Number.isInteger(valueAsNumber)
              ? Math.min(Math.max(valueAsNumber, -limit), limit)
              : undefined,
          );
        }}
        {...rest}
      />
      {/* Number keyboards of some phones have no minus sign */}
      <button
        type="button"
        aria-controls={id}
        aria-label={t('Change sign')}
        className="hidden pointer-coarse:inline-flex size-8 shrink-0 items-center justify-center rounded-md border border-border bg-background text-muted-foreground transition-colors active:bg-accent disabled:opacity-50"
        disabled={disabled || !value}
        // Keeps the keyboard open
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => {
          if (value) {
            onValueChange(-value);
          }
        }}
      >
        <TbPlusMinus aria-hidden="true" />
      </button>
    </div>
  );
};
