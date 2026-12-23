import { zodResolver } from '@hookform/resolvers/zod';
import { useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import type { Resource } from '@pillage-first/types/models/resource';
import type { NewTradeOffer } from '@pillage-first/types/models/trade-offer';
import { formatNumber } from '@pillage-first/utils/format';
import { Text } from 'app/components/text';
import { Button } from 'app/components/ui/button';
import { Form } from 'app/components/ui/form';
import {
  createTradeOfferFormSchema,
  getTradeRatio,
} from '../utils/trade-offers';
import { TradeTermsField } from './trade-terms-field';

type TradeOfferFormProps = {
  totalCapacity: number;
  isDisabled: boolean;
  onSubmit: (offer: NewTradeOffer) => void;
};

export const TradeOfferForm = ({
  totalCapacity,
  isDisabled,
  onSubmit,
}: TradeOfferFormProps) => {
  const { t } = useTranslation();
  const resolver = useMemo(() => {
    return zodResolver(createTradeOfferFormSchema(totalCapacity));
  }, [totalCapacity]);

  const form = useForm<NewTradeOffer>({
    resolver,
    mode: 'onChange',
    defaultValues: {
      offeredResource: 'wood',
      offeredAmount: 0,
      requestedResource: 'clay',
      requestedAmount: 0,
    },
  });
  const [offeredResource, offeredAmount, requestedResource, requestedAmount] =
    form.watch([
      'offeredResource',
      'offeredAmount',
      'requestedResource',
      'requestedAmount',
    ]);

  // Picking the resource of the other side swaps them, as nobody trades a
  // resource for itself.
  const setResources = (
    newOfferedResource: Resource,
    newRequestedResource: Resource,
  ) => {
    form.setValue('offeredResource', newOfferedResource);
    form.setValue('requestedResource', newRequestedResource, {
      shouldValidate: true,
    });
  };

  return (
    <Form {...form}>
      <form
        className="flex flex-col gap-4"
        onSubmit={form.handleSubmit((offer) => {
          onSubmit(offer);
          form.reset({ ...offer, offeredAmount: 0, requestedAmount: 0 });
        })}
      >
        <div className="flex flex-wrap gap-4">
          <TradeTermsField
            label={t('You offer')}
            resourceName="offeredResource"
            amountName="offeredAmount"
            maxAmount={totalCapacity}
            onResourceChange={(resource) =>
              setResources(
                resource,
                resource === requestedResource
                  ? offeredResource
                  : requestedResource,
              )
            }
          />
          <TradeTermsField
            label={t('You want')}
            resourceName="requestedResource"
            amountName="requestedAmount"
            onResourceChange={(resource) =>
              setResources(
                resource === offeredResource
                  ? requestedResource
                  : offeredResource,
                resource,
              )
            }
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <Text>
              {t('Trade ratio')}:{' '}
              {offeredAmount > 0 && requestedAmount > 0
                ? getTradeRatio({ offeredAmount, requestedAmount }).toFixed(2)
                : '/'}
            </Text>
            <Text className="text-sm text-muted-foreground">
              {t('Your merchants can carry {{amount}} resources', {
                amount: formatNumber(totalCapacity),
              })}
            </Text>
          </div>
          <Button
            type="submit"
            disabled={!form.formState.isValid || isDisabled}
          >
            {t('Post offer')}
          </Button>
        </div>
      </form>
    </Form>
  );
};
