import { useTranslation } from 'react-i18next';
import type { Tile } from '@pillage-first/types/models/tile';
import { AttackOrRaidActionSelector } from 'app/(game)/(village-slug)/components/send-troops/components/attack-or-raid-action-selector';
import { AttackOrRaidConfirmationContent } from 'app/(game)/(village-slug)/components/send-troops/components/attack-or-raid-confirmation-content';
import { SendTroopsModalContent } from 'app/(game)/(village-slug)/components/send-troops/components/send-troops-modal';
import { useAttackOrRaidForm } from 'app/(game)/(village-slug)/components/send-troops/hooks/use-attack-or-raid-form';
import { Dialog, DialogContent } from 'app/components/ui/dialog';

type AttackOrRaidModalProps = {
  action?: 'attack' | 'raid';
  isOpen: boolean;
  onClose: () => void;
  targetTileId: Tile['id'];
};

export const AttackOrRaidModal = ({
  action = 'attack',
  isOpen,
  onClose,
  targetTileId,
}: AttackOrRaidModalProps) => {
  const { t } = useTranslation();
  const { formData, isConfirmationStepOpen, ...attackOrRaidForm } =
    useAttackOrRaidForm({
      action,
      targetTileId,
      onSuccess: onClose,
    });
  const { disabledUnitTiers, form, onFormSubmit } = attackOrRaidForm;

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => !open && onClose()}
    >
      <DialogContent>
        {isConfirmationStepOpen && formData ? (
          <AttackOrRaidConfirmationContent
            {...attackOrRaidForm}
            formData={formData}
          />
        ) : (
          <SendTroopsModalContent
            onClose={onClose}
            onSubmit={onFormSubmit}
            title={t('Attack or raid')}
            form={form}
            units={{
              disabledUnitTiers,
            }}
            target={{
              selector: 'coordinates',
              isDisabled: true,
              extraContent: <AttackOrRaidActionSelector />,
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  );
};
