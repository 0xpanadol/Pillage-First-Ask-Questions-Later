import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { calculateArtifactActivationDuration } from '@pillage-first/game-assets/utils/artifacts';
import { getItemDefinition } from '@pillage-first/game-assets/utils/items';
import { ArtifactStatus } from 'app/(game)/(village-slug)/components/artifact-status';
import { useServer } from 'app/(game)/(village-slug)/hooks/use-server';
import { useTreasuryArtifacts } from 'app/(game)/(village-slug)/hooks/use-treasury-artifacts';
import { Text } from 'app/components/text';
import { Button } from 'app/components/ui/button';
import { ConfirmationDialog } from 'app/components/ui/confirmation-dialog';
import { formatTime } from 'app/utils/time';
import { useArtifactActions } from '../hooks/use-artifact-actions';
import { ArtifactDetails } from './artifact-details';

export const VillageArtifact = () => {
  const { t } = useTranslation();
  const { serverSpeed } = useServer();
  const { currentVillageArtifact } = useTreasuryArtifacts();
  const { removeArtifact, isPending } = useArtifactActions();
  const [isConfirming, setIsConfirming] = useState(false);

  if (!currentVillageArtifact) {
    return (
      <Text variant="muted">{t('There is no artifact in this village')}</Text>
    );
  }

  const { itemId, activatesAt } = currentVillageArtifact;

  return (
    <>
      <ArtifactDetails
        item={getItemDefinition(itemId)}
        action={
          <Button
            size="sm"
            variant="outline"
            disabled={isPending}
            onClick={() => setIsConfirming(true)}
          >
            {t('Remove')}
          </Button>
        }
      >
        <ArtifactStatus activatesAt={activatesAt} />
      </ArtifactDetails>
      <ConfirmationDialog
        open={isConfirming}
        title={t('Remove artifact?')}
        description={t(
          'Your hero takes the artifact back and its effect ends right away. Once you place it in a Treasury again, it takes {{duration}} to activate.',
          {
            duration: formatTime(
              calculateArtifactActivationDuration(serverSpeed),
            ),
          },
        )}
        confirmLabel={t('Remove')}
        onConfirm={removeArtifact}
        onClose={() => setIsConfirming(false)}
      />
    </>
  );
};
