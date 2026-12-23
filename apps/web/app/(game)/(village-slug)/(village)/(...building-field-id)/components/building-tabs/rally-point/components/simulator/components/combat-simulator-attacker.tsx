import { use } from 'react';
import { useTranslation } from 'react-i18next';
import { LuArrowDownUp, LuEraser } from 'react-icons/lu';
import type { CombatMode } from '@pillage-first/types/models/combat';
import { PLAYABLE_TRIBES } from '@pillage-first/types/models/tribe';
import { RadioGroup, RadioGroupOption } from 'app/components/ui/radio-group';
import { CombatSimulatorContext } from '../providers/combat-simulator-context';
import { isHeroIncluded } from '../utils/combat-simulator-form';
import { CombatSimulatorBreweryControls } from './combat-simulator-brewery-controls';
import { CombatSimulatorCatapultControls } from './combat-simulator-catapult-controls';
import { CombatSimulatorHero } from './combat-simulator-hero';
import { CombatSimulatorLoadTroopsButton } from './combat-simulator-load-troops-button';
import { CombatSimulatorParticipant } from './combat-simulator-participant';
import { CombatSimulatorUnits } from './combat-simulator-units';
import { SimulatorActionButton } from './simulator-action-button';

export const CombatSimulatorAttacker = () => {
  const { t } = useTranslation();
  const {
    state: { attacker, combatMode, defender, playerRole },
    clearAttackerData,
    setAttackerHeroStats,
    setAttackerSmithyImprovementLevel,
    setAttackerTribe,
    setAttackerTroopAmount,
    setCombatMode,
    swapPlayerRole,
  } = use(CombatSimulatorContext)!;
  const isPlayer = playerRole === 'attacker';

  return (
    <CombatSimulatorParticipant
      actions={
        <>
          {isPlayer && defender.tribe !== 'nature' && (
            <SimulatorActionButton
              icon={<LuArrowDownUp />}
              label={t('Swap roles')}
              onClick={swapPlayerRole}
            />
          )}
          {isPlayer && <CombatSimulatorLoadTroopsButton />}
          <SimulatorActionButton
            icon={<LuEraser />}
            label={t('Clear')}
            onClick={clearAttackerData}
          />
        </>
      }
      controls={
        <>
          <RadioGroup
            aria-label={t('Action')}
            className="mr-auto ml-2 flex gap-4"
            value={combatMode}
            onValueChange={(value) => setCombatMode(value as CombatMode)}
          >
            <RadioGroupOption value="attack">{t('Attack')}</RadioGroupOption>
            <RadioGroupOption value="raid">{t('Raid')}</RadioGroupOption>
          </RadioGroup>
          <CombatSimulatorCatapultControls />
          {attacker.tribe === 'teutons' && <CombatSimulatorBreweryControls />}
        </>
      }
      side="attacker"
      title={isPlayer ? t('You (Attacker)') : t('Attacker')}
      tribe={attacker.tribe}
      tribes={PLAYABLE_TRIBES}
      onTribeChange={setAttackerTribe}
    >
      <CombatSimulatorUnits
        id="attacker"
        tribe={attacker.tribe}
        troops={attacker.troops}
        onAmountChange={setAttackerTroopAmount}
        onSmithyImprovementLevelChange={setAttackerSmithyImprovementLevel}
      />
      {isPlayer && (
        <CombatSimulatorHero
          heroStats={attacker.heroStats}
          isIncluded={isHeroIncluded(attacker.troops)}
          side="attacker"
          tribe={attacker.tribe}
          onHeroStatsChange={setAttackerHeroStats}
          onIsIncludedChange={(isIncluded) => {
            setAttackerTroopAmount('HERO', isIncluded ? 1 : 0);
          }}
        />
      )}
    </CombatSimulatorParticipant>
  );
};
