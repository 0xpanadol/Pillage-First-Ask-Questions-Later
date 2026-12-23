import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FaPen } from 'react-icons/fa6';
import { LuPlus, LuTrash } from 'react-icons/lu';
import {
  FARM_LIST_TARGET_LIMIT,
  getAffordableRaids,
} from '@pillage-first/game-assets/utils/farm-lists';
import type {
  FarmListDto,
  FarmListTargetDto,
} from '@pillage-first/types/dtos/farm-list';
import type { Tile } from '@pillage-first/types/models/tile';
import type { TroopAmounts } from '@pillage-first/types/models/troop';
import type { Village } from '@pillage-first/types/models/village';
import { useFarmList } from 'app/(game)/(village-slug)/hooks/use-farm-list';
import { useStationedTroops } from 'app/(game)/(village-slug)/hooks/use-stationed-troops';
import { Text } from 'app/components/text';
import { Button } from 'app/components/ui/button';
import { Checkbox } from 'app/components/ui/checkbox';
import { ConfirmationDialog } from 'app/components/ui/confirmation-dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from 'app/components/ui/dropdown-menu';
import { Label } from 'app/components/ui/label';
import { useDialog } from 'app/hooks/use-dialog';
import { useFarmListRaids } from '../../hooks/use-farm-list-raids';
import {
  type FarmListTargetFilterId,
  farmListTargetFilterIds,
  filterFarmListTargets,
} from '../../utils/farm-list-targets';
import { AddTargetModal } from './add-target-modal';
import { ChangeTroopsModal } from './change-troops-modal';
import { FarmListTargetRow } from './farm-list-target-row';
import { TroopAmountsList } from './troop-amounts-list';

type FarmListTargetsProps = {
  farmListId: FarmListDto['id'];
  village: Pick<Village, 'id' | 'tileId' | 'coordinates'>;
};

export const FarmListTargets = ({
  farmListId,
  village,
}: FarmListTargetsProps) => {
  const { t } = useTranslation();
  const selectionId = useId();
  const { farmList, setFarmListTargets, removeFarmListTargets } =
    useFarmList(farmListId);
  const { stationedTroops } = useStationedTroops(village.tileId);
  const { sendFarmListRaids, isSendingFarmListRaids } =
    useFarmListRaids(village);
  // New targets are selected until the player says otherwise.
  const [deselectedTileIds, setDeselectedTileIds] = useState<
    ReadonlySet<Tile['id']>
  >(new Set());
  const {
    isOpen: isAddTargetModalOpen,
    openModal: openAddTargetModal,
    closeModal: closeAddTargetModal,
  } = useDialog();
  const {
    data: targetsToChange,
    openModal: openChangeTroopsModal,
    closeModal: closeChangeTroopsModal,
  } = useDialog<FarmListTargetDto[]>();
  const {
    isOpen: isRemovalDialogOpen,
    openModal: openRemovalDialog,
    closeModal: closeRemovalDialog,
  } = useDialog();

  const { targets } = farmList;

  const troopsAtHome: TroopAmounts = Object.fromEntries(
    stationedTroops
      .filter(({ sourceTileId }) => sourceTileId === village.tileId)
      .map(({ unitId, amount }) => [unitId, amount]),
  );
  const selectedTargets = targets.filter(
    ({ tileId }) => !deselectedTileIds.has(tileId),
  );
  const selectedTileIds = selectedTargets.map(({ tileId }) => tileId);
  const raids = getAffordableRaids(selectedTargets, troopsAtHome);
  const raidedTileIds = new Set(raids.map(({ tileId }) => tileId));

  const hasSelection = selectedTargets.length > 0;
  const isEverythingSelected = selectedTargets.length === targets.length;

  const selectTargets = (targetsToSelect: FarmListTargetDto[]) => {
    const tileIdsToSelect = new Set(
      targetsToSelect.map(({ tileId }) => tileId),
    );

    setDeselectedTileIds(
      new Set(
        targets
          .map(({ tileId }) => tileId)
          .filter((tileId) => !tileIdsToSelect.has(tileId)),
      ),
    );
  };

  const toggleTarget = (toggledTileId: Tile['id']) => {
    selectTargets(
      targets.filter(({ tileId }) => {
        return (tileId === toggledTileId) === deselectedTileIds.has(tileId);
      }),
    );
  };

  const filterLabels: Record<FarmListTargetFilterId, string> = {
    'no-raids-underway': t('No raids underway'),
    'no-losses': t('No losses in the last raid'),
    'full-loot': t('Full loot in the last raid'),
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        <span className="font-medium">{t('Troops at home')}:</span>
        <TroopAmountsList troops={troopsAtHome} />
      </div>
      {targets.length === 0 ? (
        <Text variant="muted">
          {t(
            'No targets in this farm list. Add them here, or pick them on the map.',
          )}
        </Text>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2 border-y py-2">
            <Label
              htmlFor={selectionId}
              className="gap-3"
            >
              <Checkbox
                id={selectionId}
                checked={isEverythingSelected}
                indeterminate={hasSelection && !isEverythingSelected}
                onCheckedChange={(checked) =>
                  selectTargets(checked ? targets : [])
                }
              />
              {t('{{selected}} of {{total}} selected', {
                selected: selectedTargets.length,
                total: targets.length,
              })}
            </Label>
            <DropdownMenu>
              <DropdownMenuTrigger className="h-8">
                {t('Select by')}
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                {farmListTargetFilterIds.map((filterId) => (
                  <DropdownMenuItem
                    key={filterId}
                    onClick={() =>
                      selectTargets(filterFarmListTargets(targets, filterId))
                    }
                  >
                    {filterLabels[filterId]}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
            <div className="ml-auto flex flex-wrap gap-2">
              <Button
                variant="outline"
                size="icon"
                className="size-8"
                aria-label={t('Change troops of selected targets')}
                title={t('Change troops of selected targets')}
                disabled={!hasSelection}
                onClick={() => openChangeTroopsModal(selectedTargets)}
              >
                <FaPen />
              </Button>
              <Button
                variant="outline"
                size="icon"
                className="size-8"
                aria-label={t('Remove selected targets')}
                title={t('Remove selected targets')}
                disabled={!hasSelection}
                onClick={() => openRemovalDialog()}
              >
                <LuTrash />
              </Button>
              <Button
                size="sm"
                disabled={raids.length === 0 || isSendingFarmListRaids}
                onClick={() =>
                  sendFarmListRaids([{ farmListId, tileIds: selectedTileIds }])
                }
              >
                {t('Send {{count}} raids', { count: raids.length })}
              </Button>
            </div>
          </div>
          {raids.length < selectedTargets.length && (
            <Text
              variant="orange"
              className="text-sm"
            >
              {raids.length === 0
                ? t(
                    "There aren't enough troops at home to raid any of the selected targets.",
                  )
                : t(
                    'There are only enough troops at home for {{raids}} of the {{total}} selected targets. The closest ones are raided first.',
                    { raids: raids.length, total: selectedTargets.length },
                  )}
            </Text>
          )}
          <ul className="flex flex-col divide-y divide-border">
            {targets.map((target) => {
              const { tileId } = target;
              const isSelected = !deselectedTileIds.has(tileId);

              return (
                <FarmListTargetRow
                  key={tileId}
                  target={target}
                  villageCoordinates={village.coordinates}
                  isSelected={isSelected}
                  isMissingTroops={isSelected && !raidedTileIds.has(tileId)}
                  onToggle={() => toggleTarget(tileId)}
                  onChangeTroops={() => openChangeTroopsModal([target])}
                  onRemove={() => removeFarmListTargets([tileId])}
                />
              );
            })}
          </ul>
        </>
      )}
      <Button
        variant="outline"
        size="sm"
        className="self-end"
        disabled={targets.length >= FARM_LIST_TARGET_LIMIT}
        onClick={() => openAddTargetModal()}
      >
        <LuPlus />
        {t('Add target')}
      </Button>
      {isAddTargetModalOpen && (
        <AddTargetModal
          targets={targets}
          onClose={closeAddTargetModal}
          onSubmit={(tileId, troops) =>
            setFarmListTargets({ tileIds: [tileId], troops })
          }
        />
      )}
      {targetsToChange && (
        <ChangeTroopsModal
          targets={targetsToChange}
          onClose={closeChangeTroopsModal}
          onSubmit={(troops) =>
            setFarmListTargets({
              tileIds: targetsToChange.map(({ tileId }) => tileId),
              troops,
            })
          }
        />
      )}
      {isRemovalDialogOpen && (
        <ConfirmationDialog
          open
          title={t('Remove {{count}} targets?', {
            count: selectedTargets.length,
          })}
          description={t('You can add them to this farm list again later.')}
          confirmLabel={t('Remove')}
          onClose={closeRemovalDialog}
          onConfirm={() => removeFarmListTargets(selectedTileIds)}
        />
      )}
    </div>
  );
};
