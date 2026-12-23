import { useTranslation } from 'react-i18next';
import { BREWS } from '@pillage-first/game-assets/utils/brewery';
import { getUnitDefinition } from '@pillage-first/game-assets/utils/units';
import type { AttackTargetDto } from '@pillage-first/types/dtos/map';
import type { AdministratorUnit } from '@pillage-first/types/models/unit';
import { isAdministrator } from '@pillage-first/utils/game/conquest';
import { useCulturePointsProgress } from 'app/(game)/(village-slug)/hooks/use-culture-points-progress';
import { Text } from 'app/components/text';
import { Alert } from 'app/components/ui/alert';
import { useBrewAtArrival } from '../hooks/use-brew-at-arrival';
import type { AttackOrRaidFormValues } from '../utils/schema';
import { MovementDetailRow } from './movement-detail-row';

type VillageConquestInformationProps = {
  administrator: AdministratorUnit;
  formData: AttackOrRaidFormValues;
};

const VillageConquestInformation = ({
  administrator,
  formData,
}: VillageConquestInformationProps) => {
  const { t } = useTranslation();
  const { availableVillageCount, culturePoints } = useCulturePointsProgress();

  const brew = useBrewAtArrival(formData);

  const effectiveness =
    brew === null ? 1 : BREWS[brew].administratorEffectiveness;
  const [min, max] = administrator.loyaltyReduction;

  return (
    <>
      <MovementDetailRow label={t('Loyalty reduction')}>
        <Text className="font-medium text-right">
          {t('{{min}}–{{max}}% per {{unit}}', {
            min: min * effectiveness,
            max: max * effectiveness,
            unit: t(`UNITS.${administrator.id}.NAME`, { count: 1 }),
          })}
        </Text>
      </MovementDetailRow>
      {effectiveness < 1 && (
        <Alert variant="warning">
          {t(
            'Administrators are less persuasive during the Brewery celebration.',
          )}
        </Alert>
      )}
      <Text className="text-muted-foreground">
        {t(
          'Loyalty only drops if every defender is defeated and the village has neither a Residence nor a Command Center. The village is yours once its loyalty reaches 0%.',
        )}
      </Text>
      {culturePoints.villageCount >= availableVillageCount && (
        <Alert variant="warning">
          {t(
            "You don't have enough culture points for another village, so you can't lower the loyalty of this one yet.",
          )}
        </Alert>
      )}
    </>
  );
};

type ConquestInformationProps = {
  attackTarget: AttackTargetDto;
  formData: AttackOrRaidFormValues;
};

export const ConquestInformation = ({
  attackTarget,
  formData,
}: ConquestInformationProps) => {
  const { t } = useTranslation();

  const administrator = formData.units
    .filter(({ selected }) => selected > 0)
    .map(({ unitId }) => getUnitDefinition(unitId))
    .find(isAdministrator);

  if (!administrator) {
    return null;
  }

  if (attackTarget.isOasis) {
    return (
      <Alert variant="info">
        {t(
          "Administrators can't take over an oasis. Only a hero can occupy it.",
        )}
      </Alert>
    );
  }

  if (attackTarget.isLastVillage) {
    return (
      <Alert variant="warning">
        {t(
          "This is the last village of {{playerName}}, so it can't be conquered.",
          { playerName: attackTarget.playerName },
        )}
      </Alert>
    );
  }

  if (formData.action === 'raid') {
    return (
      <Alert variant="info">
        {t(
          "Administrators don't lower loyalty during a raid. Send an attack to conquer the village.",
        )}
      </Alert>
    );
  }

  return (
    <VillageConquestInformation
      administrator={administrator}
      formData={formData}
    />
  );
};
