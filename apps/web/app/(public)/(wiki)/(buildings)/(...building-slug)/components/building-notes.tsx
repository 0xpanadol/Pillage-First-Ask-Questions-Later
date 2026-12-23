import type { ComponentType } from 'react';
import { useTranslation } from 'react-i18next';
import type { Building } from '@pillage-first/types/models/building';
import { WikiHeading } from 'app/(public)/(wiki)/components/wiki-heading';
import { WikiMdxProvider } from 'app/(public)/(wiki)/components/wiki-mdx-provider';
import AcademyMdx from '../mdx/academy.mdx';
import AsclepeionMdx from '../mdx/asclepeion.mdx';
import BreweryMdx from '../mdx/brewery.mdx';
import CommandCenterMdx from '../mdx/command-center.mdx';
import CrannyMdx from '../mdx/cranny.mdx';
import EmbassyMdx from '../mdx/embassy.mdx';
import GatherersHutMdx from '../mdx/gatherers-hut.mdx';
import GreatTroopTrainingMdx from '../mdx/great-troop-training.mdx';
import HerosMansionMdx from '../mdx/heros-mansion.mdx';
import HorseDrinkingTroughMdx from '../mdx/horse-drinking-trough.mdx';
import HospitalMdx from '../mdx/hospital.mdx';
import HuntersLodgeMdx from '../mdx/hunters-lodge.mdx';
import MainBuildingMdx from '../mdx/main-building.mdx';
import MarketplaceMdx from '../mdx/marketplace.mdx';
import RallyPointMdx from '../mdx/rally-point.mdx';
import ResidenceMdx from '../mdx/residence.mdx';
import ResourceBoostersMdx from '../mdx/resource-boosters.mdx';
import ResourceFieldsMdx from '../mdx/resource-fields.mdx';
import SmithyMdx from '../mdx/smithy.mdx';
import StonemasonMdx from '../mdx/stonemason.mdx';
import StorageMdx from '../mdx/storage.mdx';
import TournamentSquareMdx from '../mdx/tournament-square.mdx';
import TownHallMdx from '../mdx/town-hall.mdx';
import TradeOfficeMdx from '../mdx/trade-office.mdx';
import TrapperMdx from '../mdx/trapper.mdx';
import TreasuryMdx from '../mdx/treasury.mdx';
import TroopTrainingMdx from '../mdx/troop-training.mdx';
import WallMdx from '../mdx/wall.mdx';
import WaterworksMdx from '../mdx/waterworks.mdx';

const notesByBuildingId = new Map<Building['id'], ComponentType>([
  ['ACADEMY', AcademyMdx],
  ['ASCLEPEION', AsclepeionMdx],
  ['BAKERY', ResourceBoostersMdx],
  ['BARRACKS', TroopTrainingMdx],
  ['BREWERY', BreweryMdx],
  ['BRICKYARD', ResourceBoostersMdx],
  ['CLAY_PIT', ResourceFieldsMdx],
  ['COMMAND_CENTER', CommandCenterMdx],
  ['CRANNY', CrannyMdx],
  ['EGYPTIAN_WALL', WallMdx],
  ['EMBASSY', EmbassyMdx],
  ['GATHERERS_HUT', GatherersHutMdx],
  ['GAUL_WALL', WallMdx],
  ['GRAIN_MILL', ResourceBoostersMdx],
  ['GRANARY', StorageMdx],
  ['GREAT_BARRACKS', GreatTroopTrainingMdx],
  ['GREAT_GRANARY', StorageMdx],
  ['GREAT_STABLE', GreatTroopTrainingMdx],
  ['GREAT_WAREHOUSE', StorageMdx],
  ['HEROS_MANSION', HerosMansionMdx],
  ['HORSE_DRINKING_TROUGH', HorseDrinkingTroughMdx],
  ['HOSPITAL', HospitalMdx],
  ['HUN_WALL', WallMdx],
  ['HUNTERS_LODGE', HuntersLodgeMdx],
  ['IRON_FOUNDRY', ResourceBoostersMdx],
  ['IRON_MINE', ResourceFieldsMdx],
  ['MAIN_BUILDING', MainBuildingMdx],
  ['MARKETPLACE', MarketplaceMdx],
  ['NATAR_WALL', WallMdx],
  ['RALLY_POINT', RallyPointMdx],
  ['RESIDENCE', ResidenceMdx],
  ['ROMAN_WALL', WallMdx],
  ['SPARTAN_WALL', WallMdx],
  ['SAWMILL', ResourceBoostersMdx],
  ['SMITHY', SmithyMdx],
  ['STABLE', TroopTrainingMdx],
  ['STONEMASON', StonemasonMdx],
  ['TEUTONIC_WALL', WallMdx],
  ['TOURNAMENT_SQUARE', TournamentSquareMdx],
  ['TOWN_HALL', TownHallMdx],
  ['TRADE_OFFICE', TradeOfficeMdx],
  ['TRAPPER', TrapperMdx],
  ['TREASURY', TreasuryMdx],
  ['WAREHOUSE', StorageMdx],
  ['WATERWORKS', WaterworksMdx],
  ['WHEAT_FIELD', ResourceFieldsMdx],
  ['WOODCUTTER', ResourceFieldsMdx],
  ['WORKSHOP', TroopTrainingMdx],
]);

type BuildingNotesProps = {
  buildingId: Building['id'];
};

export const BuildingNotes = ({ buildingId }: BuildingNotesProps) => {
  const { t } = useTranslation('public');
  const Notes = notesByBuildingId.get(buildingId);

  if (!Notes) {
    return null;
  }

  return (
    <>
      <WikiHeading>{t('Good to know')}</WikiHeading>
      <WikiMdxProvider>
        <Notes />
      </WikiMdxProvider>
    </>
  );
};
