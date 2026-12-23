import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import {
  FARM_LIST_NAME_MAX_LENGTH,
  type FarmListDto,
} from '@pillage-first/types/dtos/farm-list';
import { useCurrentVillage } from 'app/(game)/(village-slug)/hooks/current-village/use-current-village';
import { usePlayerVillageListing } from 'app/(game)/(village-slug)/hooks/use-player-village-listing';
import { Button } from 'app/components/ui/button';
import { DialogFooter } from 'app/components/ui/dialog';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from 'app/components/ui/form';
import { Input } from 'app/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from 'app/components/ui/select';

const formSchema = z.strictObject({
  name: z
    .string()
    .trim()
    .min(1, { error: 'Name is required' })
    .max(FARM_LIST_NAME_MAX_LENGTH),
  villageId: z.number(),
});

export type FarmListFormValues = z.infer<typeof formSchema>;

type FarmListFormProps = {
  farmList?: Pick<FarmListDto, 'name' | 'villageId'>;
  submitLabel: string;
  onSubmit: (values: FarmListFormValues) => void;
  onCancel: () => void;
};

export const FarmListForm = ({
  farmList,
  submitLabel,
  onSubmit,
  onCancel,
}: FarmListFormProps) => {
  const { t } = useTranslation();
  const { playerVillages } = usePlayerVillageListing();
  const { currentVillage } = useCurrentVillage();

  const form = useForm<FarmListFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: farmList?.name ?? '',
      villageId: farmList?.villageId ?? currentVillage.id,
    },
  });

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(onSubmit)}
        className="flex flex-col gap-4"
      >
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem className="flex flex-col gap-2">
              <FormLabel>{t('Name')}</FormLabel>
              <FormControl>
                <Input
                  placeholder={t('Enter list name')}
                  maxLength={FARM_LIST_NAME_MAX_LENGTH}
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="villageId"
          render={({ field }) => (
            <FormItem className="flex flex-col gap-2">
              <FormLabel>{t('Village')}</FormLabel>
              <Select
                value={field.value}
                onValueChange={field.onChange}
              >
                <FormControl>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder={t('Select a village')} />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {playerVillages.map(({ id, name, coordinates }) => (
                    <SelectItem
                      key={id}
                      value={id}
                    >
                      {name} ({coordinates.x}|{coordinates.y})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />
        <DialogFooter>
          <Button
            variant="outline"
            onClick={onCancel}
          >
            {t('Cancel')}
          </Button>
          <Button type="submit">{submitLabel}</Button>
        </DialogFooter>
      </form>
    </Form>
  );
};
