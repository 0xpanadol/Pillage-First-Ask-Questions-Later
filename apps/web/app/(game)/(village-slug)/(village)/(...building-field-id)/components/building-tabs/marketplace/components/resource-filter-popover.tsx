import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import type { IconType } from 'react-icons';
import { GiMetalBar, GiStoneBlock, GiWoodPile } from 'react-icons/gi';
import { LuListFilter, LuWheat } from 'react-icons/lu';
import type { Resource } from '@pillage-first/types/models/resource';
import { Badge } from 'app/components/ui/badge';
import { Button } from 'app/components/ui/button';
import { Checkbox } from 'app/components/ui/checkbox';
import { Label } from 'app/components/ui/label';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from 'app/components/ui/popover';
import { resourceTypes } from '../utils/resources';

// t('wood')
// t('clay')
// t('iron')
// t('wheat')

const resourceIcons: Record<Resource, IconType> = {
  wood: GiWoodPile,
  clay: GiStoneBlock,
  iron: GiMetalBar,
  wheat: LuWheat,
};

type ResourceFilterPopoverProps = {
  ariaLabel: string;
  filters: Resource[];
  onChange: (resources: Resource[]) => void;
};

export const ResourceFilterPopover = ({
  ariaLabel,
  filters,
  onChange,
}: ResourceFilterPopoverProps) => {
  const { t } = useTranslation();
  const id = useId();

  const updateFilter = (filter: Resource, isChecked: boolean) => {
    onChange(
      isChecked
        ? [...filters, filter]
        : filters.filter((value) => value !== filter),
    );
  };

  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button
            aria-label={ariaLabel}
            className="w-fit"
            size="sm"
            variant="outline"
          >
            <LuListFilter className="size-4" />
            {filters.length === 0 ? t('All resources') : t('Resources')}
            {filters.length > 0 && (
              <Badge variant="secondary">{filters.length}</Badge>
            )}
          </Button>
        }
      />
      <PopoverContent
        align="start"
        className="w-64 p-3"
      >
        <div className="grid gap-1">
          {resourceTypes.map((resource) => {
            const ResourceIcon = resourceIcons[resource];

            return (
              <div
                key={resource}
                className="flex items-center gap-2 rounded-sm px-1 py-1 text-sm hover:bg-accent"
              >
                <Checkbox
                  id={`${id}-${resource}`}
                  checked={filters.includes(resource)}
                  onCheckedChange={(isChecked) =>
                    updateFilter(resource, isChecked)
                  }
                />
                <Label
                  className="min-w-0 flex-1 cursor-pointer justify-between gap-3"
                  htmlFor={`${id}-${resource}`}
                >
                  <span className="truncate">{t(resource)}</span>
                  <span className="text-muted-foreground grayscale">
                    <ResourceIcon className="size-4" />
                  </span>
                </Label>
              </div>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
};
