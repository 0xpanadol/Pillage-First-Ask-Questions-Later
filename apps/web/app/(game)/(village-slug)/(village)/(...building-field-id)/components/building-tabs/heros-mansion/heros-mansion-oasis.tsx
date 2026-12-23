import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { oasisSlotHerosMansionLevels } from '@pillage-first/utils/game/oasis';
import { Bookmark } from 'app/(game)/(village-slug)/(village)/(...building-field-id)/components/building-tabs/bookmark';
import {
  OverflowContainer,
  Section,
  SectionContent,
} from 'app/(game)/(village-slug)/components/building-layout';
import { OasisOccupationModal } from 'app/(game)/(village-slug)/components/send-troops/oasis-occupation-modal';
import { useRallyPoint } from 'app/(game)/(village-slug)/hooks/current-village/use-rally-point';
import { useTabParam } from 'app/(game)/(village-slug)/hooks/routes/use-tab-param';
import {
  type OasisOccupationObstacle,
  useOasisOccupation,
} from 'app/(game)/(village-slug)/hooks/use-oasis-occupation';
import { useOccupiableOasisInRange } from 'app/(game)/(village-slug)/hooks/use-occupiable-oasis-in-range';
import { InformationPopover } from 'app/(game)/components/information-popover';
import { Icon } from 'app/components/icon';
import {
  getOasisBonusIconType,
  getOasisBonusLabel,
} from 'app/components/icons/utils/icons';
import { Text } from 'app/components/text';
import { Button } from 'app/components/ui/button';
import { ConfirmationDialog } from 'app/components/ui/confirmation-dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableHeaderCell,
  TableRow,
} from 'app/components/ui/table';
import { Tab, TabList, TabPanel, Tabs } from 'app/components/ui/tabs';
import { useDialog } from 'app/hooks/use-dialog';

const tabs = ['occupied-oasis', 'oasis-within-reach'];

type UnoccupiedOasisSlotProps = {
  heroMansionLevel: number;
  heroMansionLevelRequirement: number;
};

const UnoccupiedOasisSlot = ({
  heroMansionLevel,
  heroMansionLevelRequirement,
}: UnoccupiedOasisSlotProps) => {
  const { t } = useTranslation();

  return (
    <TableRow>
      <TableCell
        className="text-left"
        colSpan={3}
      >
        <Text>
          {heroMansionLevel >= heroMansionLevelRequirement
            ? t('Free oasis slot')
            : t(
                "Next oasis slot available at Hero's mansion level {{heroMansionLevelRequirement}}",
                {
                  heroMansionLevelRequirement,
                },
              )}
        </Text>
      </TableCell>
    </TableRow>
  );
};

type OccupiableOasis = ReturnType<
  typeof useOccupiableOasisInRange
>['occupiableOasisInRange'][number];

type OasisBonusIconsProps = {
  oasis: OccupiableOasis['oasis'];
};

const OasisBonusIcons = ({ oasis }: OasisBonusIconsProps) => {
  if (oasis.bonusType === null) {
    return null;
  }

  return (
    <span className="inline-flex items-center gap-1">
      <Icon
        type={getOasisBonusIconType(oasis.resource, oasis.bonusType)}
        className="flex size-5"
      />
      <span>{getOasisBonusLabel(oasis.bonusType)}</span>
    </span>
  );
};

type OccupiedOasisSlotProps = {
  occupiedOasis: OccupiableOasis;
};

const OccupiedOasisSlot = ({ occupiedOasis }: OccupiedOasisSlotProps) => {
  const { t } = useTranslation();
  const { abandonOasis } = useOccupiableOasisInRange();
  const { isOpen, openModal, closeModal } = useDialog();

  const { x, y } = occupiedOasis.oasis.coordinates;

  return (
    <TableRow>
      <TableCell>
        <Text variant="link">
          <Link to={`../map?x=${x}&y=${y}`}>
            ({x} | {y})
          </Link>
        </Text>
      </TableCell>
      <TableCell className="whitespace-nowrap">
        <OasisBonusIcons oasis={occupiedOasis.oasis} />
      </TableCell>
      <TableCell>
        <Button
          size="fit"
          onClick={() => openModal()}
        >
          {t('Abandon oasis')}
        </Button>
        <ConfirmationDialog
          open={isOpen}
          title={t('Abandon oasis?')}
          description={t(
            'Abandoning the oasis at ({{x}} | {{y}}) will remove its resource production bonus.',
            { x, y },
          )}
          confirmLabel={t('Abandon oasis')}
          onClose={closeModal}
          onConfirm={() =>
            abandonOasis({ oasisTileId: occupiedOasis.oasis.id })
          }
        />
      </TableCell>
    </TableRow>
  );
};

type OccupiableOasisSlotActionsProps = {
  obstacle: OasisOccupationObstacle | null;
  onOccupy: () => void;
};

const OccupiableOasisSlotActions = ({
  obstacle,
  onOccupy,
}: OccupiableOasisSlotActionsProps) => {
  const { t } = useTranslation();
  const rallyPoint = useRallyPoint();

  if (obstacle === null && !rallyPoint) {
    return <Text>{t('No Rally Point')}</Text>;
  }

  if (obstacle === null) {
    return (
      <Button
        size="fit"
        onClick={onOccupy}
      >
        {t('Occupy')}
      </Button>
    );
  }

  const explanations: Record<OasisOccupationObstacle, string> = {
    'out-of-reach': t('Out of reach'),
    'own-oasis': t('Already yours'),
    'no-free-slot': t('No free slot'),
    'hero-away': t('Hero is away'),
  };

  return <Text>{explanations[obstacle]}</Text>;
};

type OccupiableOasisSlotProps = {
  occupiableOasis: OccupiableOasis;
} & OccupiableOasisSlotActionsProps;

const OccupiableOasisSlot = ({
  occupiableOasis,
  obstacle,
  onOccupy,
}: OccupiableOasisSlotProps) => {
  const { oasis, village, player } = occupiableOasis;

  return (
    <TableRow>
      <TableCell>
        {village === null && <Text>/</Text>}
        {village !== null && (
          <Text variant="link">
            <Link
              to={`../map?x=${village.coordinates.x}&y=${village.coordinates.y}`}
            >
              {village.name}
            </Link>
          </Text>
        )}
        {player !== null && (
          <Text variant="link">
            <Link to={`../profile/${player.slug}`}>{player.name}</Link>
          </Text>
        )}
      </TableCell>
      <TableCell>
        <Text variant="link">
          <Link to={`../map?x=${oasis.coordinates.x}&y=${oasis.coordinates.y}`}>
            ({oasis.coordinates.x} | {oasis.coordinates.y})
          </Link>
        </Text>
      </TableCell>
      <TableCell className="whitespace-nowrap">
        <OasisBonusIcons oasis={oasis} />
      </TableCell>
      <TableCell>
        <OccupiableOasisSlotActions
          obstacle={obstacle}
          onOccupy={onOccupy}
        />
      </TableCell>
    </TableRow>
  );
};

export const HerosMansionOasis = () => {
  const { t } = useTranslation();
  const {
    getOccupationObstacle,
    herosMansionLevel,
    occupiableOasisInRange,
    occupiedOases,
  } = useOasisOccupation();
  const {
    closeModal,
    data: targetTileId,
    isOpen,
    openModal,
  } = useDialog<number>();

  const { tabIndex, navigateToTab } = useTabParam(
    tabs,
    'heros-mansion-oasis-tab',
  );

  return (
    <Section>
      <SectionContent>
        <Bookmark tab="oasis" />
        <InformationPopover ariaLabel={t('Oasis management')}>
          <Text>
            {t(
              "A village can occupy an oasis if it attacks the oasis and subdues all the animals that are present. The attack must also include a hero, who must survive the attack. The oasis will only be captured if there is a level 10, 15 or 20 hero's mansion built in the attacking village, and can still have an empty oasis slot (1 on level 10, 2 on level 15 and 3 on level 20). Oases of other players lose loyalty with every such victory, and only change hands once it drops to 0%.",
            )}
          </Text>
        </InformationPopover>
        <Text as="h2">{t('Oasis management')}</Text>
      </SectionContent>
      <Tabs
        value={tabs[tabIndex] ?? tabs[0]}
        onValueChange={(value) => {
          navigateToTab(value);
        }}
      >
        <TabList>
          <Tab value="occupied-oasis">
            <Text>{t('Occupied oasis')}</Text>
          </Tab>
          <Tab value="oasis-within-reach">
            <Text>{t('Oasis within reach')}</Text>
          </Tab>
        </TabList>
        <TabPanel value="occupied-oasis">
          <SectionContent>
            <InformationPopover ariaLabel={t('Occupied oasis')}>
              <Text>
                {t(
                  'Occupied oasis provide a resource production bonus of either 25% or 50% to one or multiple resources. If you choose to abandon an oasis, the abandoned oasis will start to regenerate animals.',
                )}
              </Text>
            </InformationPopover>
            <Text as="h2">{t('Occupied oasis')}</Text>
            <OverflowContainer>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHeaderCell>
                      <Text>{t('Coordinates')}</Text>
                    </TableHeaderCell>
                    <TableHeaderCell>
                      <Text>{t('Resources')}</Text>
                    </TableHeaderCell>
                    <TableHeaderCell>
                      <Text>{t('Actions')}</Text>
                    </TableHeaderCell>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {oasisSlotHerosMansionLevels.map((level, index) => {
                    const occupiedOasis = occupiedOases.at(index);

                    return occupiedOasis ? (
                      <OccupiedOasisSlot
                        key={level}
                        occupiedOasis={occupiedOasis}
                      />
                    ) : (
                      <UnoccupiedOasisSlot
                        key={level}
                        heroMansionLevel={herosMansionLevel}
                        heroMansionLevelRequirement={level}
                      />
                    );
                  })}
                </TableBody>
              </Table>
            </OverflowContainer>
          </SectionContent>
        </TabPanel>
        <TabPanel value="oasis-within-reach">
          <SectionContent>
            <InformationPopover ariaLabel={t('Oasis within reach')}>
              <Text>
                {t(
                  'For an oasis to be occupiable, it has to be in a radius of 3 squares around your village. To successfully occupy an oasis, you have to have an empty oasis slot available.',
                )}
              </Text>
            </InformationPopover>
            <Text as="h2">{t('Oasis within reach')}</Text>
            <OverflowContainer>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHeaderCell>
                      <Text>{t('Owner')}</Text>
                    </TableHeaderCell>
                    <TableHeaderCell>
                      <Text>{t('Coordinates')}</Text>
                    </TableHeaderCell>
                    <TableHeaderCell>
                      <Text>{t('Resources')}</Text>
                    </TableHeaderCell>
                    <TableHeaderCell>
                      <Text>{t('Actions')}</Text>
                    </TableHeaderCell>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {occupiableOasisInRange.map((occupiableOasis) => (
                    <OccupiableOasisSlot
                      key={occupiableOasis.oasis.id}
                      occupiableOasis={occupiableOasis}
                      obstacle={getOccupationObstacle(occupiableOasis.oasis.id)}
                      onOccupy={() => openModal(occupiableOasis.oasis.id)}
                    />
                  ))}
                </TableBody>
              </Table>
            </OverflowContainer>
          </SectionContent>
        </TabPanel>
      </Tabs>
      {targetTileId !== null && (
        <OasisOccupationModal
          isOpen={isOpen}
          onClose={closeModal}
          targetTileId={targetTileId}
        />
      )}
    </Section>
  );
};
