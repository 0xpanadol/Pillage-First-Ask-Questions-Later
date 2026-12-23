import { useSyncExternalStore } from 'react';
import type { Brew } from '@pillage-first/types/models/celebration';
import { useBrewery } from 'app/(game)/(village-slug)/hooks/use-brewery';
import { getCurrentTime, subscribeToTimer } from 'app/(game)/utils/timer';
import type { BaseTroopFormValues } from '../utils/schema';
import { useTravelDuration } from './use-travel-duration';

// Only a celebration that is still going on at arrival affects a battle.
export const useBrewAtArrival = (
  formData: BaseTroopFormValues,
): Brew | null => {
  const { breweryCelebration } = useBrewery();
  const travelDuration = useTravelDuration(formData);

  return useSyncExternalStore(subscribeToTimer, () => {
    return breweryCelebration !== null &&
      breweryCelebration.endsAt > getCurrentTime() + travelDuration
      ? breweryCelebration.brew
      : null;
  });
};
