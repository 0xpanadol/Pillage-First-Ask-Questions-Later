import { useTranslation } from 'react-i18next';
import { Text } from 'app/components/text';
import type { useAttackOrRaidForm } from '../hooks/use-attack-or-raid-form';
import {
  AttackOrRaidCatapultTargetOptions,
  AttackOrRaidConfirmationOptions,
} from './attack-or-raid-confirmation-options';
import { AttackTargetDescription } from './attack-target-description';
import { TroopMovementConfirmationContent } from './confirmation-modal';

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

  const title = (() => {
    if (confirmationOption?.type === 'scoutingTarget') {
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
          <div className="flex justify-between gap-4">
            <Text className="text-muted-foreground">{t('Defender')}:</Text>
            <AttackTargetDescription
              attackTarget={attackTarget}
              className="font-medium text-right"
            />
          </div>
        )
      }
    />
  );
};
