import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { SendResourcesModal } from 'app/(game)/(village-slug)/(village)/(...building-field-id)/components/building-tabs/marketplace/components/send-resources-modal';
import { useSendResourcesObstacle } from 'app/(game)/(village-slug)/(village)/(...building-field-id)/components/building-tabs/marketplace/hooks/use-send-resources-obstacle';
import type { VillageOption } from 'app/(game)/(village-slug)/(village)/(...building-field-id)/components/building-tabs/marketplace/utils/villages';
import { ErrorBag } from 'app/(game)/(village-slug)/components/error-bag';
import { useReputations } from 'app/(game)/(village-slug)/hooks/use-reputations';
import { useDialog } from 'app/hooks/use-dialog';
import { useFactions } from '../hooks/use-factions';
import { FactionCard, type PopulatedFaction } from './faction-card';

export const FactionList = () => {
  const { t } = useTranslation();
  const { factions } = useFactions();
  const { getReputation } = useReputations();
  const sendResourcesObstacle = useSendResourcesObstacle();
  const {
    isOpen: isGiftModalOpen,
    data: giftRecipient,
    openModal: openGiftModal,
    closeModal: closeGiftModal,
  } = useDialog<VillageOption>();

  const populatedFactions = useMemo(() => {
    return factions
      .filter((faction): faction is PopulatedFaction => {
        return faction.closestVillage !== null;
      })
      .toSorted((a, b) => {
        return (
          getReputation(b.faction).reputation -
          getReputation(a.faction).reputation
        );
      });
  }, [factions, getReputation]);

  return (
    <>
      <ErrorBag errorBag={[sendResourcesObstacle]} />
      <div className="grid gap-2 md:grid-cols-2">
        {populatedFactions.map((faction) => (
          <FactionCard
            key={faction.faction}
            faction={faction}
            reputation={getReputation(faction.faction)}
            isGiftDisabled={sendResourcesObstacle !== null}
            onSendGift={openGiftModal}
          />
        ))}
      </div>
      {giftRecipient && (
        <SendResourcesModal
          key={giftRecipient.id}
          isOpen={isGiftModalOpen}
          onClose={closeGiftModal}
          title={t('Send a gift')}
          initialTargetVillage={giftRecipient}
          isTargetVillageSelectorDisabled
        />
      )}
    </>
  );
};
