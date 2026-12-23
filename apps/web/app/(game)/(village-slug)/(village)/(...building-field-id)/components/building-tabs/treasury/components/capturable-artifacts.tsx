import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { getRequiredTreasuryLevel } from '@pillage-first/game-assets/utils/artifacts';
import { getItemDefinition } from '@pillage-first/game-assets/utils/items';
import { usePagination } from 'app/(game)/(village-slug)/hooks/use-pagination';
import { Text } from 'app/components/text';
import { Pagination } from 'app/components/ui/pagination';
import { useArtifactsAroundCurrentVillage } from '../hooks/use-artifacts-around-current-village';
import { type ArtifactFilters, selectArtifacts } from '../utils/artifacts';
import { ArtifactDetails } from './artifact-details';
import { ArtifactFilterSelects } from './artifact-filter-selects';

const ARTIFACTS_PER_PAGE = 10;

export const CapturableArtifacts = () => {
  const { t } = useTranslation();
  const { artifactsAroundCurrentVillage } = useArtifactsAroundCurrentVillage();
  const [filters, setFilters] = useState<ArtifactFilters>({
    purpose: 'any',
    rarity: 'any',
  });

  const artifacts = useMemo(() => {
    return selectArtifacts(artifactsAroundCurrentVillage, filters);
  }, [artifactsAroundCurrentVillage, filters]);

  const pagination = usePagination(artifacts, ARTIFACTS_PER_PAGE);

  return (
    <>
      <ArtifactFilterSelects
        filters={filters}
        onChange={(updatedFilters) => {
          setFilters(updatedFilters);
          pagination.setPage(1);
        }}
      />
      {artifacts.length === 0 && (
        <Text variant="muted">
          {artifactsAroundCurrentVillage.length === 0
            ? t('There are no more artifacts to capture')
            : t('No artifacts match your filters')}
        </Text>
      )}
      <ul className="flex flex-col gap-2">
        {pagination.currentPageItems.map(
          ({ itemId, distance, village, player }) => {
            const item = getItemDefinition(itemId);
            const { x, y } = village.coordinates;

            return (
              <li key={`${itemId}-${x}-${y}`}>
                <ArtifactDetails
                  item={item}
                  action={
                    <Text
                      variant="muted"
                      className="max-w-28 shrink-0 text-center text-xs leading-4"
                    >
                      {t('Requires Treasury level {{level}}', {
                        level: getRequiredTreasuryLevel(item),
                      })}
                    </Text>
                  }
                >
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                    <Text
                      as="span"
                      variant="link"
                    >
                      <Link to={`../map?x=${x}&y=${y}`}>
                        {village.name} ({x}|{y})
                      </Link>
                    </Text>
                    <Text
                      as="span"
                      variant="link"
                    >
                      <Link to={`../players/${player.slug}`}>
                        {player.name}
                      </Link>
                    </Text>
                    <span>
                      {t('Distance')}: {distance}
                    </span>
                  </div>
                </ArtifactDetails>
              </li>
            );
          },
        )}
      </ul>
      <div className="flex w-full justify-end">
        <Pagination {...pagination} />
      </div>
    </>
  );
};
