import { useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import type { Coordinates } from '@pillage-first/types/models/coordinates';
import { CoordinateInput } from 'app/(game)/(village-slug)/components/coordinate-input';
import { useServer } from 'app/(game)/(village-slug)/hooks/use-server';
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
} from 'app/components/ui/form';

type OriginFormValues = {
  // Fields without a value are null, because the form replaces undefined with the default value
  origin: Record<keyof Coordinates, number | null>;
};

// Tile a search starts from. Kept in the URL, so that searches can be bookmarked.
export const OriginFields = () => {
  const { t } = useTranslation();
  const { mapSize } = useServer();
  const { control } = useFormContext<OriginFormValues>();
  const [, setSearchParams] = useSearchParams();

  const labels = {
    x: t('Start position (x)'),
    y: t('Start position (y)'),
  };

  return (
    <div className="flex gap-4 items-end">
      {(['x', 'y'] as const).map((axis) => (
        <FormField
          key={axis}
          control={control}
          name={`origin.${axis}`}
          render={({ field: { onChange, value: coordinate, ...field } }) => (
            <FormItem className="flex flex-col gap-2">
              <FormLabel>{labels[axis]}</FormLabel>
              <FormControl>
                <CoordinateInput
                  {...field}
                  limit={Math.floor(mapSize / 2)}
                  value={coordinate ?? undefined}
                  onValueChange={(value) => {
                    onChange(value ?? null);
                    setSearchParams(
                      (previous) => {
                        previous.set(axis, value?.toString() ?? '');
                        return previous;
                      },
                      { replace: true },
                    );
                  }}
                />
              </FormControl>
            </FormItem>
          )}
        />
      ))}
    </div>
  );
};
