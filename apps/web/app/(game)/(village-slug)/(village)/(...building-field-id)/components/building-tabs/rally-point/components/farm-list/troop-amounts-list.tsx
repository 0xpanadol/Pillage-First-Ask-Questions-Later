import { clsx } from 'clsx';
import { getFarmListUnits } from '@pillage-first/game-assets/utils/farm-lists';
import type { TroopAmounts } from '@pillage-first/types/models/troop';
import { formatNumber } from '@pillage-first/utils/format';
import { useTribe } from 'app/(game)/(village-slug)/hooks/use-tribe';
import { Icon } from 'app/components/icon';
import { unitIdToUnitIconMapper } from 'app/components/icons/icons';

type TroopAmountsListProps = {
  troops: TroopAmounts;
  className?: string;
};

export const TroopAmountsList = ({
  troops,
  className,
}: TroopAmountsListProps) => {
  const tribe = useTribe();

  return (
    <span className={clsx('flex flex-wrap gap-x-3 gap-y-1', className)}>
      {getFarmListUnits(tribe).map(({ id }) => {
        const amount = troops[id];

        if (!amount) {
          return null;
        }

        return (
          <span
            key={id}
            className="flex items-center gap-1 tabular-nums"
          >
            <Icon
              type={unitIdToUnitIconMapper(id)}
              className="size-4"
            />
            {formatNumber(amount)}
          </span>
        );
      })}
    </span>
  );
};
