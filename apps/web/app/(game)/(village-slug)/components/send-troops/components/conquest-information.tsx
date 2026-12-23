import { useTranslation } from 'react-i18next';
import { getUnitDefinition } from '@pillage-first/game-assets/utils/units';
import type { AttackTargetDto } from '@pillage-first/types/dtos/map';
import type { AdministratorUnit } from '@pillage-first/types/models/unit';
import { isAdministrator } from '@pillage-first/utils/game/conquest';
import { useCulturePointsProgress } from 'app/(game)/(village-slug)/hooks/use-culture-points-progress';
import { Text } from 'app/components/text';
import { Alert } from 'app/components/ui/alert';
import type { UnitSelection } from '../utils/schema';
import { MovementDetailRow } from './movement-detail-row';

type VillageConquestInformationProps = {
  administrator: AdministratorUnit;
};

const VillageConquestInformation = ({
  administrator,
}: VillageConquestInformationProps) => {
  const { t } = useTranslation();
  const { availableVillageCount, culturePoints } = useCulturePointsProgress();

  const [min, max] = administrator.loyaltyReduction;

  return (
    <>
      <MovementDetailRow label={t('Loyalty reduction')}>
        <Text className="font-medium text-right">
          {t('{{min}}–{{max}}% per {{unit}}', {
            min,
            max,
            unit: t(`UNITS.${administrator.id}.NAME`, { count: 1 }),
          })}
        </Text>
      </MovementDetailRow>
      <Text className="text-muted-foreground">
        {t(
          'Loyalty only drops if every defender is defeated and the village has no Residence. The village is yours once its loyalty reaches 0%.',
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
  action: 'attack' | 'raid';
  attackTarget: AttackTargetDto;
  units: UnitSelection[];
};

export const ConquestInformation = ({
  action,
  attackTarget,
  units,
}: ConquestInformationProps) => {
  const { t } = useTranslation();

  const administrator = units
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

  if (action === 'raid') {
    return (
      <Alert variant="info">
        {t(
          "Administrators don't lower loyalty during a raid. Send an attack to conquer the village.",
        )}
      </Alert>
    );
  }

  return <VillageConquestInformation administrator={administrator} />;
};
