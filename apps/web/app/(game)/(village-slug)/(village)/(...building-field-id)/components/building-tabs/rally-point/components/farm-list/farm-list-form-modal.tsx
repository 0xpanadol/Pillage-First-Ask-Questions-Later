import { useTranslation } from 'react-i18next';
import type { FarmListDto } from '@pillage-first/types/dtos/farm-list';
import { FarmListForm } from 'app/(game)/(village-slug)/components/farm-list/farm-list-form';
import { useFarmLists } from 'app/(game)/(village-slug)/hooks/use-farm-lists';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from 'app/components/ui/dialog';

export type FarmListFormAction =
  { mode: 'create' } | { mode: 'edit' | 'clone'; farmList: FarmListDto };

type FarmListFormModalProps = {
  action: FarmListFormAction;
  onClose: () => void;
};

export const FarmListFormModal = ({
  action,
  onClose,
}: FarmListFormModalProps) => {
  const { t } = useTranslation();
  const { createFarmList, updateFarmList, cloneFarmList } = useFarmLists();

  const titles: Record<FarmListFormAction['mode'], string> = {
    create: t('Create farm list'),
    edit: t('Edit farm list'),
    clone: t('Clone farm list'),
  };

  return (
    <Dialog
      open
      onOpenChange={(open) => !open && onClose()}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{titles[action.mode]}</DialogTitle>
          <DialogDescription>
            {t('Raids of a farm list are sent from the village it belongs to.')}
          </DialogDescription>
        </DialogHeader>
        <FarmListForm
          farmList={action.mode === 'create' ? undefined : action.farmList}
          submitLabel={t('Save')}
          onCancel={onClose}
          onSubmit={(values) => {
            if (action.mode === 'create') {
              createFarmList(values);
            } else if (action.mode === 'edit') {
              updateFarmList({ id: action.farmList.id, ...values });
            } else {
              cloneFarmList({ id: action.farmList.id, ...values });
            }

            onClose();
          }}
        />
      </DialogContent>
    </Dialog>
  );
};
