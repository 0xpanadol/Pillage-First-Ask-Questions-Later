import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
  calculateTotalUnitWheatConsumption,
  sortTroops,
} from '@pillage-first/game-assets/utils/troops';
import type { TrappedTroopsDto } from '@pillage-first/types/dtos/trapper';
import {
  Section,
  SectionContent,
} from 'app/(game)/(village-slug)/components/building-layout';
import { useHorseDrinkingTroughLevel } from 'app/(game)/(village-slug)/hooks/current-village/use-horse-drinking-trough-level';
import { useTrappedTroops } from 'app/(game)/(village-slug)/hooks/use-trapped-troops';
import { InformationPopover } from 'app/(game)/components/information-popover';
import {
  UnitTable,
  UnitTablePlayer,
  UnitTableRow,
  UnitTableTitle,
  UnitTableUnitIcons,
  UnitTableWheatConsumption,
} from 'app/(game)/components/unit-table';
import { Text } from 'app/components/text';
import { Button } from 'app/components/ui/button';
import { ConfirmationDialog } from 'app/components/ui/confirmation-dialog';
import { useDialog } from 'app/hooks/use-dialog';

type TrappedTroopsTableProps = {
  trappedTroops: TrappedTroopsDto;
  title: string;
  action: ReactNode;
  isUpkeepVisible?: boolean;
};

const TrappedTroopsTable = ({
  trappedTroops: { tribe, player, village, troops },
  title,
  action,
  isUpkeepVisible = false,
}: TrappedTroopsTableProps) => {
  const { t } = useTranslation();
  // Prisoners are fed from home.
  const horseDrinkingTroughLevel = useHorseDrinkingTroughLevel();
  const sortedTroops = sortTroops(tribe, troops);

  return (
    <UnitTable tribe={tribe}>
      <UnitTableTitle>
        <div className="flex items-center gap-2 lg:justify-between">
          <span>{title}</span>
          {action}
        </div>
      </UnitTableTitle>
      <UnitTablePlayer
        playerName={player.name}
        playerSlug={player.slug}
        tileName={village.name}
        coordinates={village.coordinates}
      />
      <UnitTableUnitIcons />
      <UnitTableRow
        label={t('Troops')}
        troops={sortedTroops}
      />
      {isUpkeepVisible && (
        <UnitTableWheatConsumption
          wheatConsumption={calculateTotalUnitWheatConsumption(
            sortedTroops,
            horseDrinkingTroughLevel,
          )}
        />
      )}
    </UnitTable>
  );
};

export const RallyPointPrisonersTab = () => {
  const { t } = useTranslation();
  const {
    prisoners,
    captives,
    releasePrisoners,
    isReleasingPrisoners,
    disbandCaptives,
    isDisbandingCaptives,
  } = useTrappedTroops();
  const releaseDialog = useDialog<TrappedTroopsDto['village']>();
  const disbandDialog = useDialog<TrappedTroopsDto['village']>();

  return (
    <Section>
      <SectionContent>
        <InformationPopover ariaLabel={t('Prisoners')}>
          <Text>
            {t(
              'Traps catch attackers before a battle begins. Prisoners are fed by their own village until they are released, freed by a successful attack or disbanded.',
            )}
          </Text>
        </InformationPopover>
        <Text as="h2">{t('Prisoners')}</Text>
        {prisoners.length === 0 && (
          <Text>{t('No troops are held prisoner in this village.')}</Text>
        )}
        {prisoners.map((trappedTroops) => (
          <TrappedTroopsTable
            key={trappedTroops.village.id}
            trappedTroops={trappedTroops}
            title={t('Prisoners')}
            action={
              <Button
                variant="outline"
                size="sm"
                disabled={isReleasingPrisoners}
                onClick={() => releaseDialog.openModal(trappedTroops.village)}
              >
                {t('Release')}
              </Button>
            }
          />
        ))}
      </SectionContent>
      <SectionContent>
        <Text as="h2">{t('Captured troops')}</Text>
        {captives.length === 0 && (
          <Text>
            {t('No troops of this village are held prisoner elsewhere.')}
          </Text>
        )}
        {captives.map((trappedTroops) => (
          <TrappedTroopsTable
            key={trappedTroops.village.id}
            trappedTroops={trappedTroops}
            title={t('Held prisoner by')}
            isUpkeepVisible
            action={
              <Button
                variant="outline"
                size="sm"
                disabled={isDisbandingCaptives}
                onClick={() => disbandDialog.openModal(trappedTroops.village)}
              >
                {t('Disband')}
              </Button>
            }
          />
        ))}
      </SectionContent>

      {releaseDialog.data && (
        <ConfirmationDialog
          open={releaseDialog.isOpen}
          title={t('Release prisoners from {{villageName}}?', {
            villageName: releaseDialog.data.name,
          })}
          description={t(
            'They will return home with their equipment. Your traps stay intact.',
          )}
          confirmLabel={t('Release')}
          confirmVariant="confirm"
          onConfirm={() => releasePrisoners(releaseDialog.data!.id)}
          onClose={releaseDialog.closeModal}
        />
      )}

      {disbandDialog.data && (
        <ConfirmationDialog
          open={disbandDialog.isOpen}
          title={t('Disband troops held in {{villageName}}?', {
            villageName: disbandDialog.data.name,
          })}
          description={t(
            'They are lost for good, and a hero among them dies. Your village stops feeding them.',
          )}
          confirmLabel={t('Disband')}
          onConfirm={() => disbandCaptives(disbandDialog.data!.id)}
          onClose={disbandDialog.closeModal}
        />
      )}
    </Section>
  );
};
