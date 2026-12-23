import { useTranslation } from 'react-i18next';
import { getItemDefinition } from '@pillage-first/game-assets/utils/items';
import { ArtifactStatus } from 'app/(game)/(village-slug)/components/artifact-status';
import { OverflowContainer } from 'app/(game)/(village-slug)/components/building-layout';
import { useTreasuryArtifacts } from 'app/(game)/(village-slug)/hooks/use-treasury-artifacts';
import {
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableHeaderCell,
  TableRow,
} from 'app/components/ui/table';

export const VillageArtifactTable = () => {
  const { t } = useTranslation();
  const { currentVillageArtifact } = useTreasuryArtifacts();

  const artifactName =
    currentVillageArtifact &&
    getItemDefinition(currentVillageArtifact.itemId).name;

  return (
    <OverflowContainer>
      <Table className="w-full! table-auto!">
        <TableHeader>
          <TableRow>
            <TableHeaderCell>{t('Artifact')}</TableHeaderCell>
            <TableHeaderCell>{t('Effect')}</TableHeaderCell>
            <TableHeaderCell>{t('Status')}</TableHeaderCell>
          </TableRow>
        </TableHeader>
        <TableBody>
          {currentVillageArtifact ? (
            <TableRow>
              <TableCell>{t(`ITEMS.${artifactName}.NAME`)}</TableCell>
              <TableCell>{t(`ITEMS.${artifactName}.DESCRIPTION`)}</TableCell>
              <TableCell>
                <ArtifactStatus
                  activatesAt={currentVillageArtifact.activatesAt}
                />
              </TableCell>
            </TableRow>
          ) : (
            <TableRow>
              <TableCell colSpan={3}>
                {t('There is no artifact in this village')}
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </OverflowContainer>
  );
};
