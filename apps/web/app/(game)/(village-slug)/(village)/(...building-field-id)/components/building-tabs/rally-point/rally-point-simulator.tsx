import { useTranslation } from 'react-i18next';
import { Bookmark } from 'app/(game)/(village-slug)/(village)/(...building-field-id)/components/building-tabs/bookmark';
import { CombatSimulatorAttacker } from 'app/(game)/(village-slug)/(village)/(...building-field-id)/components/building-tabs/rally-point/components/simulator/components/combat-simulator-attacker';
import { CombatSimulatorDefender } from 'app/(game)/(village-slug)/(village)/(...building-field-id)/components/building-tabs/rally-point/components/simulator/components/combat-simulator-defender';
import { CombatSimulatorReinforcements } from 'app/(game)/(village-slug)/(village)/(...building-field-id)/components/building-tabs/rally-point/components/simulator/components/combat-simulator-reinforcements';
import { CombatSimulatorReport } from 'app/(game)/(village-slug)/(village)/(...building-field-id)/components/building-tabs/rally-point/components/simulator/components/combat-simulator-report';
import { CombatSimulatorProvider } from 'app/(game)/(village-slug)/(village)/(...building-field-id)/components/building-tabs/rally-point/components/simulator/providers/combat-simulator-provider';
import {
  Section,
  SectionContent,
} from 'app/(game)/(village-slug)/components/building-layout';
import { InformationPopover } from 'app/(game)/components/information-popover';
import { Text } from 'app/components/text';

export const RallyPointSimulator = () => {
  const { t } = useTranslation();

  return (
    <CombatSimulatorProvider>
      <Section>
        <SectionContent>
          <Bookmark tab="simulator" />
          <InformationPopover ariaLabel={t('Simulator')}>
            <Text>
              {t(
                'Use the simulator to estimate battle outcomes before sending troops. Results depend on the units, defenses, bonuses, and wall levels you enter.',
              )}
            </Text>
            <Text className="mt-2">
              <strong>{t('Attack')}</strong> -{' '}
              {t(
                'The battle goes on until one side is gone. Only attacks damage buildings, free prisoners and lower the loyalty of a village.',
              )}
            </Text>
            <Text className="mt-2">
              <strong>{t('Raid')}</strong> -{' '}
              {t(
                "Both sides take losses, but nobody fights to the end. Raids are made for looting and don't damage buildings.",
              )}
            </Text>
          </InformationPopover>
          <Text as="h2">{t('Simulator')}</Text>
        </SectionContent>
        <SectionContent>
          <CombatSimulatorAttacker />
          <CombatSimulatorDefender />
          <CombatSimulatorReinforcements />
          <CombatSimulatorReport />
        </SectionContent>
      </Section>
    </CombatSimulatorProvider>
  );
};
