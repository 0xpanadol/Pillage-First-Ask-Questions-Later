import { Suspense, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FARM_LIST_TARGET_LIMIT } from '@pillage-first/game-assets/utils/farm-lists';
import type { FarmListDto } from '@pillage-first/types/dtos/farm-list';
import type { Tile } from '@pillage-first/types/models/tile';
import { FarmListForm } from 'app/(game)/(village-slug)/components/farm-list/farm-list-form';
import { FarmListTroopsForm } from 'app/(game)/(village-slug)/components/farm-list/farm-list-troops-form';
import { useCurrentVillage } from 'app/(game)/(village-slug)/hooks/current-village/use-current-village';
import { useFarmList } from 'app/(game)/(village-slug)/hooks/use-farm-list';
import { useFarmLists } from 'app/(game)/(village-slug)/hooks/use-farm-lists';
import { usePlayerVillageListing } from 'app/(game)/(village-slug)/hooks/use-player-village-listing';
import { useGameToast } from 'app/(game)/hooks/use-game-toast';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from 'app/components/ui/dialog';
import { Label } from 'app/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from 'app/components/ui/select';
import { Skeleton } from 'app/components/ui/skeleton';

type FarmListTileFormProps = {
  farmListId: FarmListDto['id'];
  tileId: Tile['id'];
  onClose: () => void;
};

const FarmListTileForm = ({
  farmListId,
  tileId,
  onClose,
}: FarmListTileFormProps) => {
  const { t } = useTranslation();
  const gameToast = useGameToast();
  const { farmList, setFarmListTargets, isSettingFarmListTargets } =
    useFarmList(farmListId);

  const { name, targets } = farmList;
  const listedTarget = targets.find((target) => target.tileId === tileId);

  return (
    <FarmListTroopsForm
      defaultTroops={(listedTarget ?? targets[0])?.troops}
      isSubmitDisabled={isSettingFarmListTargets}
      submitLabel={listedTarget ? t('Change troops') : t('Add target')}
      onCancel={onClose}
      onSubmit={(troops) => {
        setFarmListTargets(
          { tileIds: [tileId], troops },
          {
            onSuccess: () => {
              gameToast(
                'farm-list-target-saved',
                listedTarget
                  ? t('Troops changed on farm list {{name}}', { name })
                  : t('Target added to farm list {{name}}', { name }),
                { variant: 'success' },
              );
              onClose();
            },
          },
        );
      }}
    />
  );
};

type MapFarmListModalContentProps = {
  tileId: Tile['id'];
  preferredFarmListId: FarmListDto['id'] | null;
  onFarmListChange: (farmListId: FarmListDto['id']) => void;
  onClose: () => void;
};

const MapFarmListModalContent = ({
  tileId,
  preferredFarmListId,
  onFarmListChange,
  onClose,
}: MapFarmListModalContentProps) => {
  const { t } = useTranslation();
  const selectId = useId();
  const { farmLists, createFarmList } = useFarmLists();
  const { playerVillages } = usePlayerVillageListing();
  const { currentVillage } = useCurrentVillage();

  if (farmLists.length === 0) {
    return (
      <>
        <DialogDescription>
          {t("You don't have any farm lists yet. Start by creating one.")}
        </DialogDescription>
        <FarmListForm
          submitLabel={t('Create farm list')}
          onCancel={onClose}
          onSubmit={(values) => createFarmList(values)}
        />
      </>
    );
  }

  const farmListsWithRoom = farmLists.filter(({ tileIds }) => {
    return tileIds.includes(tileId) || tileIds.length < FARM_LIST_TARGET_LIMIT;
  });
  const farmList =
    farmListsWithRoom.find(({ id }) => id === preferredFarmListId) ??
    farmListsWithRoom.find(({ villageId }) => {
      return villageId === currentVillage.id;
    }) ??
    farmListsWithRoom.at(0);

  if (!farmList) {
    return (
      <DialogDescription>
        {t('All of your farm lists are full.')}
      </DialogDescription>
    );
  }

  const villageNames = new Map(
    playerVillages.map(({ id, name }) => [id, name]),
  );

  return (
    <>
      <div className="flex flex-col gap-2">
        <Label htmlFor={selectId}>{t('Farm list')}</Label>
        <Select
          value={farmList.id}
          onValueChange={onFarmListChange}
        >
          <SelectTrigger
            id={selectId}
            className="w-full"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {farmLists.map(({ id, name, villageId, tileIds }) => (
              <SelectItem
                key={id}
                value={id}
                disabled={!farmListsWithRoom.some((list) => list.id === id)}
              >
                {name} - {villageNames.get(villageId)} ({tileIds.length}/
                {FARM_LIST_TARGET_LIMIT})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <Suspense fallback={<Skeleton className="h-48 w-full" />}>
        <FarmListTileForm
          key={farmList.id}
          farmListId={farmList.id}
          tileId={tileId}
          onClose={onClose}
        />
      </Suspense>
    </>
  );
};

type MapFarmListModalProps = {
  tileId: Tile['id'] | null;
  isOpen: boolean;
  onClose: () => void;
};

export const MapFarmListModal = ({
  tileId,
  isOpen,
  onClose,
}: MapFarmListModalProps) => {
  const { t } = useTranslation();
  // Targets are often added one after another, so the last list is remembered.
  const [preferredFarmListId, setPreferredFarmListId] = useState<
    FarmListDto['id'] | null
  >(null);

  if (tileId === null) {
    return null;
  }

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => !open && onClose()}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('Add to farm list')}</DialogTitle>
        </DialogHeader>
        <Suspense fallback={<Skeleton className="h-64 w-full" />}>
          <MapFarmListModalContent
            tileId={tileId}
            preferredFarmListId={preferredFarmListId}
            onFarmListChange={setPreferredFarmListId}
            onClose={onClose}
          />
        </Suspense>
      </DialogContent>
    </Dialog>
  );
};
