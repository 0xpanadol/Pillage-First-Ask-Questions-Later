import { clsx } from 'clsx';
import { Link } from 'react-router';
import type { VillageOverviewDto } from '@pillage-first/types/dtos/village';
import { useCurrentVillage } from 'app/(game)/(village-slug)/hooks/current-village/use-current-village';
import { useGameNavigation } from 'app/(game)/(village-slug)/hooks/routes/use-game-navigation';

type VillageLinkProps = {
  village: Pick<VillageOverviewDto, 'id' | 'slug' | 'name' | 'coordinates'>;
  to: string;
};

export const VillageLink = ({ village, to }: VillageLinkProps) => {
  const { getVillageBasePath } = useGameNavigation();
  const { currentVillage } = useCurrentVillage();
  const { id, slug, name, coordinates } = village;
  const isCurrentVillage = id === currentVillage.id;

  return (
    <span className="flex min-w-0 flex-col text-left leading-tight">
      <Link
        to={`${getVillageBasePath(slug)}/${to}`}
        aria-current={isCurrentVillage ? 'true' : undefined}
        className={clsx(
          'text-link wrap-break-word',
          isCurrentVillage && 'font-semibold',
        )}
      >
        {name}
      </Link>
      <span className="text-xs whitespace-nowrap text-muted-foreground">
        ({coordinates.x}|{coordinates.y})
      </span>
    </span>
  );
};
