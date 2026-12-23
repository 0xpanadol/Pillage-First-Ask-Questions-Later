import { useTranslation } from 'react-i18next';
import type { FarmListTargetDto } from '@pillage-first/types/dtos/farm-list';
import type { TroopAmounts } from '@pillage-first/types/models/troop';
import { FarmListTroopsForm } from 'app/(game)/(village-slug)/components/farm-list/farm-list-troops-form';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from 'app/components/ui/dialog';

type ChangeTroopsModalProps = {
  targets: FarmListTargetDto[];
  onSubmit: (troops: TroopAmounts) => void;
  onClose: () => void;
};

export const ChangeTroopsModal = ({
  targets,
  onSubmit,
  onClose,
}: ChangeTroopsModalProps) => {
  const { t } = useTranslation();

  return (
    <Dialog
      open
      onOpenChange={(open) => !open && onClose()}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('Change troops')}</DialogTitle>
          <DialogDescription>
            {t('These troops will be used for {{count}} targets.', {
              count: targets.length,
            })}
          </DialogDescription>
        </DialogHeader>
        <FarmListTroopsForm
          defaultTroops={targets[0]?.troops}
          submitLabel={t('Save')}
          onCancel={onClose}
          onSubmit={(troops) => {
            onSubmit(troops);
            onClose();
          }}
        />
      </DialogContent>
    </Dialog>
  );
};
