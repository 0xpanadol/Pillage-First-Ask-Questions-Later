import { useTranslation } from 'react-i18next';
import type { useAttackOrRaidForm } from '../hooks/use-attack-or-raid-form';
import {
  AttackOrRaidCatapultTargetOptions,
  AttackOrRaidConfirmationOptions,
} from './attack-or-raid-confirmation-options';
import { AttackTargetDescription } from './attack-target-description';
import { BrewInformation } from './brew-information';
import { TroopMovementConfirmationContent } from './confirmation-modal';
import { ConquestInformation } from './conquest-information';
import { MovementDetailRow } from './movement-detail-row';
import { ReputationInformation } from './reputation-information';

type AttackOrRaidConfirmationContentProps = Pick<
  ReturnType<typeof useAttackOrRaidForm>,
  | 'attackTarget'
  | 'catapultTargetBuildingIds'
  | 'closeConfirmationStep'
  | 'confirmationOption'
  | 'form'
  | 'isConfirmDisabled'
  | 'onConfirm'
  | 'tribe'
> & {
  formData: NonNullable<ReturnType<typeof useAttackOrRaidForm>['formData']>;
};

export const AttackOrRaidConfirmationContent = ({
  attackTarget,
  catapultTargetBuildingIds,
  closeConfirmationStep,
  confirmationOption,
  form,
  formData,
  isConfirmDisabled,
  onConfirm,
  tribe,
}: AttackOrRaidConfirmationContentProps) => {
  const { t } = useTranslation();

  const isScouting = confirmationOption?.type === 'scoutingTarget';

  const title = (() => {
    if (isScouting) {
      return t('Scouting');
    }

    return formData.action === 'attack' ? t('Attack') : t('Raid');
  })();

  const unitTableDetails =
    confirmationOption?.type === 'catapultTargets' ? (
      <AttackOrRaidCatapultTargetOptions
        catapultTargetBuildingIds={catapultTargetBuildingIds}
        form={form}
        targetCount={confirmationOption.targetCount}
      />
    ) : confirmationOption ? (
      <AttackOrRaidConfirmationOptions
        confirmationOption={confirmationOption}
        form={form}
      />
    ) : undefined;

  const unitTableDetailsLabel =
    confirmationOption?.type === 'heroOasisAnimalAction'
      ? t('Action')
      : t('Target');

  return (
    <TroopMovementConfirmationContent
      onBack={closeConfirmationStep}
      onConfirm={onConfirm}
      formData={formData}
      title={title}
      tribe={tribe}
      backLabel={t('Back')}
      isConfirmDisabled={isConfirmDisabled}
      unitTableDetails={unitTableDetails}
      unitTableDetailsLabel={unitTableDetailsLabel}
      details={
        attackTarget && (
          <>
            <MovementDetailRow label={t('Defender')}>
              <AttackTargetDescription
                attackTarget={attackTarget}
                className="font-medium text-right"
              />
            </MovementDetailRow>
            <ReputationInformation
              attackTarget={attackTarget}
              act={isScouting ? 'scouting' : formData.action}
            />
            {!isScouting && (
              <BrewInformation
                formData={formData}
                areCatapultsAiming={
                  confirmationOption?.type === 'catapultTargets'
                }
              />
            )}
            <ConquestInformation
              attackTarget={attackTarget}
              formData={formData}
            />
          </>
        )
      }
    />
  );
};
