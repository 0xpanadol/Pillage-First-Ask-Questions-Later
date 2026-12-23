import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { getItemDefinition } from '@pillage-first/game-assets/utils/items';
import { ArtifactStatus } from 'app/(game)/(village-slug)/components/artifact-status';
import { SectionContent } from 'app/(game)/(village-slug)/components/building-layout';
import { useCurrentVillage } from 'app/(game)/(village-slug)/hooks/current-village/use-current-village';
import { useGameNavigation } from 'app/(game)/(village-slug)/hooks/routes/use-game-navigation';
import { usePlayerVillageListing } from 'app/(game)/(village-slug)/hooks/use-player-village-listing';
import { useTreasuryArtifacts } from 'app/(game)/(village-slug)/hooks/use-treasury-artifacts';
import { Text } from 'app/components/text';
import { ArtifactDetails } from './artifact-details';

export const ArtifactsInOtherVillages = () => {
  const { t } = useTranslation();
  const { currentVillage } = useCurrentVillage();
  const { playerVillages } = usePlayerVillageListing();
  const { getVillageBasePath } = useGameNavigation();
  const { treasuryArtifacts } = useTreasuryArtifacts();

  const artifactsByVillageId = new Map(
    treasuryArtifacts.map((artifact) => [artifact.villageId, artifact]),
  );
  const otherVillages = playerVillages.filter(({ id }) => {
    return id !== currentVillage.id && artifactsByVillageId.has(id);
  });

  if (otherVillages.length === 0) {
    return null;
  }

  return (
    <SectionContent>
      <Text as="h2">{t('Artifacts in your other villages')}</Text>
      <ul className="flex flex-col gap-2">
        {otherVillages.map(({ id, name, slug }) => {
          const { itemId, activatesAt } = artifactsByVillageId.get(id)!;

          return (
            <li key={id}>
              <ArtifactDetails item={getItemDefinition(itemId)}>
                <div className="flex flex-wrap items-center gap-2">
                  <ArtifactStatus activatesAt={activatesAt} />
                  <Text
                    as="span"
                    variant="link"
                    className="text-sm"
                  >
                    <Link to={`${getVillageBasePath(slug)}/village`}>
                      {name}
                    </Link>
                  </Text>
                </div>
              </ArtifactDetails>
            </li>
          );
        })}
      </ul>
    </SectionContent>
  );
};
