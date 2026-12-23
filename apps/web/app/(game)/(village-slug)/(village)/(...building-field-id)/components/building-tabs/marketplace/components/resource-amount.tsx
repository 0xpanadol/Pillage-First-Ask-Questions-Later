import { clsx } from 'clsx';
import type { Resource } from '@pillage-first/types/models/resource';
import { formatNumber } from '@pillage-first/utils/format';
import { Icon } from 'app/components/icon';

type ResourceAmountProps = {
  resource: Resource;
  amount: number;
  className?: string;
};

export const ResourceAmount = ({
  resource,
  amount,
  className,
}: ResourceAmountProps) => {
  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1 whitespace-nowrap',
        className,
      )}
    >
      <Icon
        type={resource}
        className="size-5"
      />
      {formatNumber(amount)}
    </span>
  );
};
