import { use } from 'react';
import { useTranslation } from 'react-i18next';
import {
  calculateArtifactActivationDuration,
  getRequiredTreasuryLevel,
} from '@pillage-first/game-assets/utils/artifacts';
import { getItemDefinition } from '@pillage-first/game-assets/utils/items';
import type { HeroItem } from '@pillage-first/types/models/hero-item';
import { BuildingFieldContext } from 'app/(game)/(village-slug)/(village)/(...building-field-id)/providers/building-field-context';
import { useHeroInventory } from 'app/(game)/(village-slug)/hooks/use-hero-inventory';
import { useServer } from 'app/(game)/(village-slug)/hooks/use-server';
import { useTreasuryArtifacts } from 'app/(game)/(village-slug)/hooks/use-treasury-artifacts';
import { Text } from 'app/components/text';
import { Button } from 'app/components/ui/button';
import { formatTime } from 'app/utils/time';
import { useArtifactActions } from '../hooks/use-artifact-actions';
import { ArtifactDetails } from './artifact-details';

export const OwnedArtifacts = () => {
  const { t } = useTranslation();
  const { serverSpeed } = useServer();
  const { actualLevel } = use(BuildingFieldContext);
  const { heroInventory } = useHeroInventory();
  const { currentVillageArtifact } = useTreasuryArtifacts();
  const { activateArtifact, isPending } = useArtifactActions();

  const ownedArtifacts = heroInventory
    .map(({ id, amount }) => ({ item: getItemDefinition(id), amount }))
    .filter(({ item }) => item.category === 'artifact');

  const getObstacle = (item: HeroItem): string | null => {
    const requiredLevel = getRequiredTreasuryLevel(item);

    if (actualLevel < requiredLevel) {
      return t('Requires Treasury level {{level}}', { level: requiredLevel });
    }

    return currentVillageArtifact
      ? t('This Treasury already holds an artifact')
      : null;
  };

  if (ownedArtifacts.length === 0) {
    return (
      <Text variant="muted">
        {t(
          "Your hero doesn't carry any artifacts. Capture one from the list below, buy it at an auction or find it on an adventure.",
        )}
      </Text>
    );
  }

  return (
    <>
      <Text>
        {t('An artifact needs {{duration}} to activate.', {
          duration: formatTime(
            calculateArtifactActivationDuration(serverSpeed),
          ),
        })}
      </Text>
      <ul className="flex flex-col gap-2">
        {ownedArtifacts.map(({ item, amount }) => {
          const obstacle = getObstacle(item);

          return (
            <li key={item.id}>
              <ArtifactDetails
                item={item}
                amount={amount}
                action={
                  <div className="flex max-w-28 shrink-0 flex-col items-center gap-1 text-center">
                    <Button
                      size="sm"
                      disabled={isPending || obstacle !== null}
                      onClick={() => activateArtifact(item.id)}
                    >
                      {t('Activate')}
                    </Button>
                    {obstacle && (
                      <Text
                        variant="muted"
                        className="text-xs leading-4"
                      >
                        {obstacle}
                      </Text>
                    )}
                  </div>
                }
              />
            </li>
          );
        })}
      </ul>
    </>
  );
};
