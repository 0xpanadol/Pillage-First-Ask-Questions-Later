import { useTranslation } from 'react-i18next';
import { Bookmark } from 'app/(game)/(village-slug)/(village)/(...building-field-id)/components/building-tabs/bookmark';
import {
  Section,
  SectionContent,
} from 'app/(game)/(village-slug)/components/building-layout';
import { InformationPopover } from 'app/(game)/components/information-popover';
import { Text } from 'app/components/text';
import { ArtifactsInOtherVillages } from './components/artifacts-in-other-villages';
import { CapturableArtifacts } from './components/capturable-artifacts';
import { OwnedArtifacts } from './components/owned-artifacts';
import { VillageArtifact } from './components/village-artifact';

export const TreasuryArtifacts = () => {
  const { t } = useTranslation();

  return (
    <Section>
      <SectionContent>
        <Bookmark tab="artifacts" />
        <InformationPopover ariaLabel={t('Artifacts')}>
          <Text>
            {t(
              'Artifacts are powerful items created by the ancient Natars. A Treasury holds one of them at a time and only the village it stands in benefits from it. The rarer the artifact, the larger the Treasury has to be.',
            )}
          </Text>
          <Text>
            {t(
              'If the Treasury becomes too small for its artifact, your hero takes the artifact back. If somebody conquers the village, they get the artifact as well.',
            )}
          </Text>
        </InformationPopover>
        <Text as="h2">{t('Artifact in this village')}</Text>
        <VillageArtifact />
      </SectionContent>
      <SectionContent>
        <Text as="h2">{t('Artifacts your hero carries')}</Text>
        <OwnedArtifacts />
      </SectionContent>
      <ArtifactsInOtherVillages />
      <SectionContent>
        <InformationPopover ariaLabel={t('Artifacts of other players')}>
          <Text>
            {t(
              'Attack or raid the village together with your hero. If your hero survives and no defenders are left, the artifact is yours.',
            )}
          </Text>
        </InformationPopover>
        <Text as="h2">{t('Artifacts of other players')}</Text>
        <CapturableArtifacts />
      </SectionContent>
    </Section>
  );
};
