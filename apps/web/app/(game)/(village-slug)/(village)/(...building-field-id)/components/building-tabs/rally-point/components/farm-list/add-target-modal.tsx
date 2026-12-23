import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import type { FarmListTargetDto } from '@pillage-first/types/dtos/farm-list';
import type { Tile } from '@pillage-first/types/models/tile';
import type { TroopAmounts } from '@pillage-first/types/models/troop';
import { FarmListTroopsForm } from 'app/(game)/(village-slug)/components/farm-list/farm-list-troops-form';
import { AttackTargetDescription } from 'app/(game)/(village-slug)/components/send-troops/components/attack-target-description';
import { CoordinateSelector } from 'app/(game)/(village-slug)/components/send-troops/components/target-selectors';
import { useAttackTarget } from 'app/(game)/(village-slug)/components/send-troops/hooks/use-attack-target';
import { Text } from 'app/components/text';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from 'app/components/ui/dialog';
import { Form } from 'app/components/ui/form';

type AddTargetFormValues = {
  target: {
    tileId?: Tile['id'];
    x?: number;
    y?: number;
  };
};

type AddTargetModalProps = {
  targets: FarmListTargetDto[];
  onSubmit: (tileId: Tile['id'], troops: TroopAmounts) => void;
  onClose: () => void;
};

export const AddTargetModal = ({
  targets,
  onSubmit,
  onClose,
}: AddTargetModalProps) => {
  const { t } = useTranslation();
  const form = useForm<AddTargetFormValues>({ defaultValues: { target: {} } });
  const tileId = useWatch({ control: form.control, name: 'target.tileId' });
  const { attackTarget, isAttackTargetFetched } = useAttackTarget(tileId);

  const isOwnedByPlayer = attackTarget?.faction === 'player';
  const isListed = targets.some((target) => target.tileId === tileId);
  const canBeRaided = attackTarget !== null && !isOwnedByPlayer;

  return (
    <Dialog
      open
      onOpenChange={(open) => !open && onClose()}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('Add target')}</DialogTitle>
          <DialogDescription>
            {t('Villages and oases can also be added from the map.')}
          </DialogDescription>
        </DialogHeader>
        <FarmListTroopsForm
          defaultTroops={targets[0]?.troops}
          isSubmitDisabled={!canBeRaided || isListed}
          submitLabel={t('Add target')}
          onCancel={onClose}
          onSubmit={(troops) => {
            onSubmit(tileId!, troops);
            onClose();
          }}
        >
          <div className="flex flex-col gap-2">
            <Form {...form}>
              <CoordinateSelector />
            </Form>
            <AttackTargetDescription
              attackTarget={attackTarget}
              className="text-muted-foreground"
            />
            {isAttackTargetFetched && attackTarget === null && (
              <Text variant="orange">{t('There is nothing to raid here')}</Text>
            )}
            {isOwnedByPlayer && (
              <Text variant="orange">{t("You can't raid yourself")}</Text>
            )}
            {isListed && (
              <Text variant="orange">
                {t('This target is already on the list')}
              </Text>
            )}
          </div>
        </FarmListTroopsForm>
      </DialogContent>
    </Dialog>
  );
};
