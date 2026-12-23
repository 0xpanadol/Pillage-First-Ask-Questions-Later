import { createContext } from 'react';
import type {
  CombatCatapultTarget,
  CombatMode,
  CombatTroop,
} from '@pillage-first/types/models/combat';
import type { PlayableTribe, Tribe } from '@pillage-first/types/models/tribe';
import type { UnitId } from '@pillage-first/types/models/unit';
import type {
  CombatSimulatorFormReinforcement,
  CombatSimulatorFormState,
  CombatSimulatorHeroFormValues,
} from '../utils/combat-simulator-form';

export type CombatSimulatorContextValue = {
  state: CombatSimulatorFormState;
  setCombatMode: (combatMode: CombatMode) => void;
  swapPlayerRole: () => void;
  setAttackerTribe: (tribe: PlayableTribe) => void;
  setDefenderTribe: (tribe: Tribe) => void;
  setAttackerTroops: (troops: CombatTroop[]) => void;
  setDefenderTroops: (troops: CombatTroop[]) => void;
  setAttackerTroopAmount: (unitId: UnitId, amount: number) => void;
  setDefenderTroopAmount: (unitId: UnitId, amount: number) => void;
  setAttackerSmithyImprovementLevel: (
    unitId: UnitId,
    smithyImprovementLevel: number,
  ) => void;
  setDefenderSmithyImprovementLevel: (
    unitId: UnitId,
    smithyImprovementLevel: number,
  ) => void;
  setAttackerHeroStats: (heroStats: CombatSimulatorHeroFormValues) => void;
  setDefenderHeroStats: (heroStats: CombatSimulatorHeroFormValues) => void;
  setAttackerBrewery: (
    brewery: CombatSimulatorFormState['attacker']['village']['brewery'],
  ) => void;
  setCatapultTarget: (
    ...target:
      | [index: 0, buildingId: CombatCatapultTarget['buildingId']]
      | [index: 1, buildingId: CombatCatapultTarget['buildingId'] | null]
  ) => void;
  setCatapultTargetLevel: (
    buildingId: CombatCatapultTarget['buildingId'],
    level: number,
  ) => void;
  setDefenderWallLevel: (wallLevel: number) => void;
  setDefenderResidenceLevel: (residenceLevel: number) => void;
  setDefenderStonemasonLevel: (stonemasonLevel: number) => void;
  setDefenderTrapCount: (trapCount: number) => void;
  clearAttackerData: () => void;
  clearDefenderData: () => void;
  addDefenderReinforcement: (tribe?: Tribe) => void;
  removeDefenderReinforcement: (
    reinforcementId: CombatSimulatorFormReinforcement['id'],
  ) => void;
  setDefenderReinforcementTribe: (
    reinforcementId: CombatSimulatorFormReinforcement['id'],
    tribe: Tribe,
  ) => void;
  setDefenderReinforcementTroopAmount: (
    reinforcementId: CombatSimulatorFormReinforcement['id'],
    unitId: UnitId,
    amount: number,
  ) => void;
  setDefenderReinforcementSmithyImprovementLevel: (
    reinforcementId: CombatSimulatorFormReinforcement['id'],
    unitId: UnitId,
    smithyImprovementLevel: number,
  ) => void;
  clearDefenderReinforcementData: (
    reinforcementId: CombatSimulatorFormReinforcement['id'],
  ) => void;
};

export const CombatSimulatorContext =
  createContext<CombatSimulatorContextValue | null>(null);
