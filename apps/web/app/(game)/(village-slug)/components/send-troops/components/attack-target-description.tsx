import { useTranslation } from 'react-i18next';
import type { AttackTargetDto } from '@pillage-first/types/dtos/map';
import { Text } from 'app/components/text';

type AttackTargetDescriptionProps = {
  attackTarget: AttackTargetDto | null;
  className?: string;
};

export const AttackTargetDescription = ({
  attackTarget,
  className,
}: AttackTargetDescriptionProps) => {
  const { t } = useTranslation();

  if (!attackTarget) {
    return null;
  }

  const { isOasis, villageName, playerName } = attackTarget;

  if (villageName === null) {
    return <Text className={className}>{t('Unoccupied oasis')}</Text>;
  }

  return (
    <Text className={className}>
      {isOasis
        ? t('Oasis occupied by {{villageName}} ({{playerName}})', {
            villageName,
            playerName,
          })
        : t('{{villageName}} ({{playerName}})', { villageName, playerName })}
    </Text>
  );
};
