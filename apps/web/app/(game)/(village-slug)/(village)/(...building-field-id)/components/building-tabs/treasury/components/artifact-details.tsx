import { clsx } from 'clsx';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { HeroItem } from '@pillage-first/types/models/hero-item';
import { formatNumber } from '@pillage-first/utils/format';
import { HeroItemIcon } from 'app/(game)/(village-slug)/(hero)/components/hero-item-icon';
import { itemRarityClassNames } from 'app/(game)/(village-slug)/(hero)/components/item-tooltip';
import { Text } from 'app/components/text';

type ArtifactDetailsProps = {
  item: HeroItem;
  amount?: number;
  children?: ReactNode;
  action?: ReactNode;
};

export const ArtifactDetails = ({
  item,
  amount = 1,
  children,
  action,
}: ArtifactDetailsProps) => {
  const { t } = useTranslation();

  return (
    <div className="flex items-center gap-3 rounded-md border border-border p-2">
      <HeroItemIcon
        item={item}
        className={clsx('size-8 shrink-0', itemRarityClassNames[item.rarity])}
      />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <Text className="font-medium">
          {amount > 1 && `${formatNumber(amount)}x `}
          {t(`ITEMS.${item.name}.NAME`, { count: amount })}
        </Text>
        <Text
          variant="muted"
          className="text-sm"
        >
          {t(`ITEMS.${item.name}.DESCRIPTION`)}
        </Text>
        {children}
      </div>
      {action}
    </div>
  );
};
