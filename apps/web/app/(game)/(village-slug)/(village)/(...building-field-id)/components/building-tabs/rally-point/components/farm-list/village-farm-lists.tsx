import { useTranslation } from 'react-i18next';
import type { FarmListDto } from '@pillage-first/types/dtos/farm-list';
import type { Village } from '@pillage-first/types/models/village';
import { useCurrentVillage } from 'app/(game)/(village-slug)/hooks/current-village/use-current-village';
import { Text } from 'app/components/text';
import { Button } from 'app/components/ui/button';
import { useFarmListRaids } from '../../hooks/use-farm-list-raids';
import { FarmListPanel } from './farm-list-panel';

type VillageFarmListsProps = {
  village: Pick<Village, 'id' | 'tileId' | 'name' | 'coordinates'>;
  farmLists: FarmListDto[];
  onEdit: (farmList: FarmListDto) => void;
  onClone: (farmList: FarmListDto) => void;
  onDelete: (farmList: FarmListDto) => void;
};

export const VillageFarmLists = ({
  village,
  farmLists,
  onEdit,
  onClone,
  onDelete,
}: VillageFarmListsProps) => {
  const { t } = useTranslation();
  const { currentVillage } = useCurrentVillage();
  const { sendFarmListRaids, isSendingFarmListRaids } =
    useFarmListRaids(village);

  const farmListsWithTargets = farmLists.filter(
    ({ tileIds }) => tileIds.length > 0,
  );

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Text as="h3">
          {village.name} ({village.coordinates.x}|{village.coordinates.y})
        </Text>
        {farmListsWithTargets.length > 0 && (
          <Button
            variant="outline"
            size="sm"
            disabled={isSendingFarmListRaids}
            onClick={() =>
              sendFarmListRaids(
                farmListsWithTargets.map(({ id }) => ({ farmListId: id })),
              )
            }
          >
            {t('Raid all targets')}
          </Button>
        )}
      </div>
      {farmLists.map((farmList) => (
        <FarmListPanel
          key={farmList.id}
          farmList={farmList}
          village={village}
          isOpenInitially={village.id === currentVillage.id}
          onEdit={() => onEdit(farmList)}
          onClone={() => onClone(farmList)}
          onDelete={() => onDelete(farmList)}
        />
      ))}
    </div>
  );
};
