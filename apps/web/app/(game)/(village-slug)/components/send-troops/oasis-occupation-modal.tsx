import { useTranslation } from 'react-i18next';
import type { Tile } from '@pillage-first/types/models/tile';
import { Dialog, DialogContent } from 'app/components/ui/dialog';
import { OasisOccupationConfirmationContent } from './components/oasis-occupation-confirmation-content';
import { SendTroopsModalContent } from './components/send-troops-modal';
import { useOasisOccupationTroopForm } from './hooks/use-oasis-occupation-troop-form';

type OasisOccupationModalProps = {
  isOpen: boolean;
  onClose: () => void;
  targetTileId: Tile['id'];
};

export const OasisOccupationModal = ({
  isOpen,
  onClose,
  targetTileId,
}: OasisOccupationModalProps) => {
  const { t } = useTranslation();
  const { formData, isConfirmationStepOpen, ...oasisOccupationForm } =
    useOasisOccupationTroopForm({ targetTileId, onSuccess: onClose });
  const { disabledUnitTiers, form, onFormSubmit } = oasisOccupationForm;

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => !open && onClose()}
    >
      <DialogContent>
        {isConfirmationStepOpen && formData ? (
          <OasisOccupationConfirmationContent
            {...oasisOccupationForm}
            formData={formData}
          />
        ) : (
          <SendTroopsModalContent
            onClose={onClose}
            onSubmit={onFormSubmit}
            title={t('Occupy oasis')}
            form={form}
            units={{
              disabledUnitTiers,
            }}
            target={{
              selector: 'coordinates',
              isDisabled: true,
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  );
};
