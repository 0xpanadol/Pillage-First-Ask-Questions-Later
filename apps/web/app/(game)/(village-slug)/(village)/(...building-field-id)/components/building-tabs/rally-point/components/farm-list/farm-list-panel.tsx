import { clsx } from 'clsx';
import { Suspense, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FaPen } from 'react-icons/fa6';
import { LuChevronDown, LuCopy, LuTrash } from 'react-icons/lu';
import { FARM_LIST_TARGET_LIMIT } from '@pillage-first/game-assets/utils/farm-lists';
import type { FarmListDto } from '@pillage-first/types/dtos/farm-list';
import type { Village } from '@pillage-first/types/models/village';
import { Button } from 'app/components/ui/button';
import { Skeleton } from 'app/components/ui/skeleton';
import { FarmListTargets } from './farm-list-targets';

type FarmListPanelProps = {
  farmList: FarmListDto;
  village: Pick<Village, 'id' | 'tileId' | 'coordinates'>;
  isOpenInitially: boolean;
  onEdit: () => void;
  onClone: () => void;
  onDelete: () => void;
};

export const FarmListPanel = ({
  farmList,
  village,
  isOpenInitially,
  onEdit,
  onClone,
  onDelete,
}: FarmListPanelProps) => {
  const { t } = useTranslation();
  const contentId = useId();
  const [isOpen, setIsOpen] = useState<boolean>(isOpenInitially);

  const { id, name, tileIds } = farmList;

  return (
    <div className="rounded-xs border">
      <div className="flex items-center gap-1 p-2">
        <button
          type="button"
          aria-expanded={isOpen}
          aria-controls={contentId}
          className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left font-medium"
          onClick={() => setIsOpen(!isOpen)}
        >
          <LuChevronDown
            aria-hidden="true"
            className={clsx(
              'size-4 shrink-0 transition-transform',
              isOpen && 'rotate-180',
            )}
          />
          <span className="truncate">{name}</span>
          <span className="ml-auto text-sm font-normal text-muted-foreground tabular-nums">
            {tileIds.length}/{FARM_LIST_TARGET_LIMIT}
          </span>
        </button>
        <Button
          variant="ghost"
          size="icon"
          className="size-8"
          aria-label={t('Edit {{name}}', { name })}
          onClick={onEdit}
        >
          <FaPen />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="size-8"
          aria-label={t('Clone {{name}}', { name })}
          onClick={onClone}
        >
          <LuCopy />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="size-8 text-destructive hover:bg-destructive/10 hover:text-destructive"
          aria-label={t('Delete {{name}}', { name })}
          onClick={onDelete}
        >
          <LuTrash />
        </Button>
      </div>
      {isOpen && (
        <div
          id={contentId}
          className="border-t p-2"
        >
          <Suspense fallback={<Skeleton className="h-24 w-full" />}>
            <FarmListTargets
              farmListId={id}
              village={village}
            />
          </Suspense>
        </div>
      )}
    </div>
  );
};
