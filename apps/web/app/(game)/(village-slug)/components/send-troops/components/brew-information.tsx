import { useTranslation } from 'react-i18next';
import {
  BREWS,
  calculateBrewAttackBonus,
} from '@pillage-first/game-assets/utils/brewery';
import { useBrewery } from 'app/(game)/(village-slug)/hooks/use-brewery';
import { Text } from 'app/components/text';
import { Alert } from 'app/components/ui/alert';
import { useBrewAtArrival } from '../hooks/use-brew-at-arrival';
import type { BaseTroopFormValues } from '../utils/schema';
import { MovementDetailRow } from './movement-detail-row';

type BrewInformationProps = {
  formData: BaseTroopFormValues;
  areCatapultsAiming?: boolean;
};

export const BrewInformation = ({
  formData,
  areCatapultsAiming = false,
}: BrewInformationProps) => {
  const { t } = useTranslation();
  const { breweryLevel, breweryCelebration } = useBrewery();
  const brew = useBrewAtArrival(formData);

  if (breweryCelebration === null || breweryLevel === 0) {
    return null;
  }

  if (brew === null) {
    return (
      <Alert variant="info">
        {t(
          "The Brewery celebration ends before your troops arrive, so it won't affect this battle.",
        )}
      </Alert>
    );
  }

  return (
    <>
      <MovementDetailRow label={t(`BREWS.${brew}.NAME`)}>
        <Text className="font-medium text-right">
          {t('+{{bonus}}% attack strength', {
            bonus: calculateBrewAttackBonus(brew, breweryLevel),
          })}
        </Text>
      </MovementDetailRow>
      {areCatapultsAiming && !BREWS[brew].canCatapultsAim && (
        <Alert variant="warning">
          {t(
            "Your catapults can't aim during the Brewery celebration, so they'll hit random buildings.",
          )}
        </Alert>
      )}
    </>
  );
};
