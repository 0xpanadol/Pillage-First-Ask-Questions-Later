import { use } from 'react';
import { useTranslation } from 'react-i18next';
import { LuEraser, LuX } from 'react-icons/lu';
import { TRIBES } from '@pillage-first/types/models/tribe';
import { CombatSimulatorContext } from '../providers/combat-simulator-context';
import { CombatSimulatorParticipant } from './combat-simulator-participant';
import { CombatSimulatorUnits } from './combat-simulator-units';
import { SimulatorActionButton } from './simulator-action-button';

const reinforcementTribes = TRIBES.filter((tribe) => tribe !== 'nature');

export const CombatSimulatorReinforcements = () => {
  const { t } = useTranslation();
  const {
    state,
    clearDefenderReinforcementData,
    removeDefenderReinforcement,
    setDefenderReinforcementSmithyImprovementLevel,
    setDefenderReinforcementTribe,
    setDefenderReinforcementTroopAmount,
  } = use(CombatSimulatorContext)!;

  return state.defender.reinforcements.map(({ id, tribe, troops }) => (
    <CombatSimulatorParticipant
      key={id}
      actions={
        <>
          <SimulatorActionButton
            icon={<LuEraser />}
            label={t('Clear')}
            onClick={() => clearDefenderReinforcementData(id)}
          />
          <SimulatorActionButton
            icon={<LuX />}
            label={t('Remove reinforcement')}
            onClick={() => removeDefenderReinforcement(id)}
          />
        </>
      }
      side="defender"
      title={t('Reinforcements')}
      tribe={tribe}
      tribes={reinforcementTribes}
      onTribeChange={(newTribe) => setDefenderReinforcementTribe(id, newTribe)}
    >
      <CombatSimulatorUnits
        id={id}
        tribe={tribe}
        troops={troops}
        onAmountChange={(unitId, amount) => {
          setDefenderReinforcementTroopAmount(id, unitId, amount);
        }}
        onSmithyImprovementLevelChange={(unitId, level) => {
          setDefenderReinforcementSmithyImprovementLevel(id, unitId, level);
        }}
      />
    </CombatSimulatorParticipant>
  ));
};
