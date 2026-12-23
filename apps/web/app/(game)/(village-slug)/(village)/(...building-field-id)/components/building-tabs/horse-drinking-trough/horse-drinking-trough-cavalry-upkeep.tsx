import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';
import { HORSE_DRINKING_TROUGH_BENEFICIARIES } from '@pillage-first/game-assets/utils/horse-drinking-trough';
import {
  getUnitDefinition,
  getUnitWheatUpkeep,
} from '@pillage-first/game-assets/utils/units';
import { Bookmark } from 'app/(game)/(village-slug)/(village)/(...building-field-id)/components/building-tabs/bookmark';
import {
  OverflowContainer,
  Section,
  SectionContent,
} from 'app/(game)/(village-slug)/components/building-layout';
import { useHorseDrinkingTroughLevel } from 'app/(game)/(village-slug)/hooks/current-village/use-horse-drinking-trough-level';
import { InformationPopover } from 'app/(game)/components/information-popover';
import { Icon } from 'app/components/icon';
import { unitIdToUnitIconMapper } from 'app/components/icons/icons';
import { Text } from 'app/components/text';
import {
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableHeaderCell,
  TableRow,
} from 'app/components/ui/table';

export const HorseDrinkingTroughCavalryUpkeep = () => {
  const { t } = useTranslation();
  const horseDrinkingTroughLevel = useHorseDrinkingTroughLevel();

  return (
    <Section>
      <SectionContent>
        <Bookmark tab="cavalry-upkeep" />
        <InformationPopover ariaLabel={t('Cavalry upkeep')}>
          <Text>
            {t(
              'Well-watered horses need less wheat. This counts for all troops that are fed by this village, including reinforcements.',
            )}
          </Text>
        </InformationPopover>
        <Text as="h2">{t('Cavalry upkeep')}</Text>
      </SectionContent>
      <SectionContent>
        <OverflowContainer>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHeaderCell>{t('Unit')}</TableHeaderCell>
                <TableHeaderCell>{t('Wheat per hour')}</TableHeaderCell>
                <TableHeaderCell>{t('Required level')}</TableHeaderCell>
              </TableRow>
            </TableHeader>
            <TableBody>
              {HORSE_DRINKING_TROUGH_BENEFICIARIES.map(
                ({ unitId, requiredLevel }) => {
                  const unit = getUnitDefinition(unitId);
                  const isRequiredLevelReached =
                    horseDrinkingTroughLevel >= requiredLevel;

                  return (
                    <TableRow key={unitId}>
                      <TableCell>
                        <span className="inline-flex items-center gap-2 whitespace-nowrap">
                          <Icon
                            className="size-5"
                            type={unitIdToUnitIconMapper(unitId)}
                          />
                          {t(`UNITS.${unitId}.NAME`)}
                        </span>
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        <span
                          className={clsx(
                            isRequiredLevelReached &&
                              'text-muted-foreground line-through',
                          )}
                        >
                          {getUnitWheatUpkeep(unit)}
                        </span>
                        <span className="mx-0.5">&rarr;</span>
                        <span
                          className={clsx(
                            isRequiredLevelReached && 'text-green-600',
                          )}
                        >
                          {getUnitWheatUpkeep(unit, requiredLevel)}
                        </span>
                      </TableCell>
                      <TableCell
                        className={clsx(
                          !isRequiredLevelReached && 'text-destructive',
                        )}
                      >
                        {requiredLevel}
                      </TableCell>
                    </TableRow>
                  );
                },
              )}
            </TableBody>
          </Table>
        </OverflowContainer>
      </SectionContent>
    </Section>
  );
};
