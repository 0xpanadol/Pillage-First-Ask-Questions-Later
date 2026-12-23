import { useTranslation } from 'react-i18next';
import { Text } from 'app/components/text';
import type { useOasisOccupationTroopForm } from '../hooks/use-oasis-occupation-troop-form';
import { AttackTargetDescription } from './attack-target-description';
import { BrewInformation } from './brew-information';
import { TroopMovementConfirmationContent } from './confirmation-modal';
import { MovementDetailRow } from './movement-detail-row';

type OasisOccupationForm = ReturnType<typeof useOasisOccupationTroopForm>;

type OasisOccupationConfirmationContentProps = Pick<
  OasisOccupationForm,
  'attackTarget' | 'closeConfirmationStep' | 'onConfirm' | 'tribe'
> & {
  formData: NonNullable<OasisOccupationForm['formData']>;
};

export const OasisOccupationConfirmationContent = ({
  attackTarget,
  closeConfirmationStep,
  formData,
  onConfirm,
  tribe,
}: OasisOccupationConfirmationContentProps) => {
  const { t } = useTranslation();

  return (
    <TroopMovementConfirmationContent
      onBack={closeConfirmationStep}
      onConfirm={onConfirm}
      formData={formData}
      title={t('Occupy oasis')}
      tribe={tribe}
      backLabel={t('Back')}
      details={
        attackTarget && (
          <>
            <MovementDetailRow label={t('Defender')}>
              <AttackTargetDescription
                attackTarget={attackTarget}
                className="font-medium text-right"
              />
            </MovementDetailRow>
            <BrewInformation formData={formData} />
            <Text className="text-muted-foreground">
              {attackTarget.villageName === null
                ? t(
                    'Your hero has to survive and defeat every animal to occupy this oasis.',
                  )
                : t(
                    'Every victory in which your hero survives lowers the loyalty of this oasis. It changes hands once its loyalty drops to 0%.',
                  )}
            </Text>
          </>
        )
      }
    />
  );
};
