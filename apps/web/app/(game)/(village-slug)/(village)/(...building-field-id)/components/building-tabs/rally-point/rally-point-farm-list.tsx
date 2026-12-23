import { useTranslation } from 'react-i18next';
import { FARM_LIST_TARGET_LIMIT } from '@pillage-first/game-assets/utils/farm-lists';
import type { FarmListDto } from '@pillage-first/types/dtos/farm-list';
import { partition } from '@pillage-first/utils/array';
import { Bookmark } from 'app/(game)/(village-slug)/(village)/(...building-field-id)/components/building-tabs/bookmark';
import {
  type FarmListFormAction,
  FarmListFormModal,
} from 'app/(game)/(village-slug)/(village)/(...building-field-id)/components/building-tabs/rally-point/components/farm-list/farm-list-form-modal';
import { VillageFarmLists } from 'app/(game)/(village-slug)/(village)/(...building-field-id)/components/building-tabs/rally-point/components/farm-list/village-farm-lists';
import {
  Section,
  SectionContent,
} from 'app/(game)/(village-slug)/components/building-layout';
import { useCurrentVillage } from 'app/(game)/(village-slug)/hooks/current-village/use-current-village';
import { useFarmLists } from 'app/(game)/(village-slug)/hooks/use-farm-lists';
import { usePlayerVillageListing } from 'app/(game)/(village-slug)/hooks/use-player-village-listing';
import { InformationPopover } from 'app/(game)/components/information-popover';
import { Text } from 'app/components/text';
import { Button } from 'app/components/ui/button';
import { ConfirmationDialog } from 'app/components/ui/confirmation-dialog';
import { useDialog } from 'app/hooks/use-dialog';

export const RallyPointFarmList = () => {
  const { t } = useTranslation();
  const { farmLists, deleteFarmList } = useFarmLists();
  const { playerVillages } = usePlayerVillageListing();
  const { currentVillage } = useCurrentVillage();
  const {
    data: formAction,
    openModal: openFormModal,
    closeModal: closeFormModal,
  } = useDialog<FarmListFormAction>();
  const {
    data: farmListToDelete,
    openModal: requestDeletion,
    closeModal: cancelDeletion,
  } = useDialog<FarmListDto>();

  const farmListsByVillageId = Map.groupBy(
    farmLists,
    ({ villageId }) => villageId,
  );
  // The village that the player is looking at comes first.
  const villages = partition(
    playerVillages,
    ({ id }) => id === currentVillage.id,
  ).flat();

  return (
    <Section>
      <SectionContent>
        <Bookmark tab="farm-list" />
        <InformationPopover ariaLabel={t('Farm lists')}>
          <Text>
            {t(
              'Farm lists remember which villages and oases you like to raid, and with which troops. Send raids to all of them at once instead of one by one. Every list belongs to a village and holds up to {{limit}} targets.',
              { limit: FARM_LIST_TARGET_LIMIT },
            )}
          </Text>
          <Text>
            {t(
              "The closest targets are raided first. Targets that you don't have enough troops for are skipped.",
            )}
          </Text>
        </InformationPopover>
        <Text as="h2">{t('Farm lists')}</Text>
        {farmLists.length === 0 && (
          <Text>
            {t(
              "You don't have any farm lists yet. Create one, then fill it with villages and oases that are worth raiding.",
            )}
          </Text>
        )}
      </SectionContent>
      {villages.map((village) => {
        const villageFarmLists = farmListsByVillageId.get(village.id);

        if (!villageFarmLists) {
          return null;
        }

        return (
          <VillageFarmLists
            key={village.id}
            village={village}
            farmLists={villageFarmLists}
            onEdit={(farmList) => openFormModal({ mode: 'edit', farmList })}
            onClone={(farmList) => openFormModal({ mode: 'clone', farmList })}
            onDelete={requestDeletion}
          />
        );
      })}
      <Button
        size="fit"
        className="self-end"
        onClick={() => openFormModal({ mode: 'create' })}
      >
        {t('Create farm list')}
      </Button>
      {formAction && (
        <FarmListFormModal
          action={formAction}
          onClose={closeFormModal}
        />
      )}
      {farmListToDelete && (
        <ConfirmationDialog
          open
          title={t('Delete farm list?')}
          description={t(
            'Deleting "{{name}}" will permanently remove the list and all its targets.',
            { name: farmListToDelete.name },
          )}
          confirmLabel={t('Delete farm list')}
          onClose={cancelDeletion}
          onConfirm={() => deleteFarmList(farmListToDelete.id)}
        />
      )}
    </Section>
  );
};
