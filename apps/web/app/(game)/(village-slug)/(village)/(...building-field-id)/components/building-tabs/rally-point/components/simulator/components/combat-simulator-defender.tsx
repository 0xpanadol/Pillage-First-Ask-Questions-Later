import { use } from 'react';
import { useTranslation } from 'react-i18next';
import {
  LuArrowDownUp,
  LuCastle,
  LuEraser,
  LuHouse,
  LuShieldPlus,
} from 'react-icons/lu';
import { TRIBES } from '@pillage-first/types/models/tribe';
import { Icon } from 'app/components/icon';
import { CombatSimulatorContext } from '../providers/combat-simulator-context';
import { isHeroIncluded } from '../utils/combat-simulator-form';
import { CombatSimulatorHero } from './combat-simulator-hero';
import { CombatSimulatorLoadTroopsButton } from './combat-simulator-load-troops-button';
import { CombatSimulatorParticipant } from './combat-simulator-participant';
import { CombatSimulatorUnits } from './combat-simulator-units';
import { SimulatorActionButton } from './simulator-action-button';
import { SimulatorLevelInput } from './simulator-level-input';

export const CombatSimulatorDefender = () => {
  const { t } = useTranslation();
  const {
    state: { defender, playerRole },
    addDefenderReinforcement,
    clearDefenderData,
    setDefenderHeroStats,
    setDefenderResidenceLevel,
    setDefenderSmithyImprovementLevel,
    setDefenderStonemasonLevel,
    setDefenderTrapCount,
    setDefenderTribe,
    setDefenderTroopAmount,
    setDefenderWallLevel,
    swapPlayerRole,
  } = use(CombatSimulatorContext)!;
  const { tribe, village } = defender;
  const isPlayer = playerRole === 'defender';
  const isOasis = tribe === 'nature';

  const getTitle = () => {
    if (isOasis) {
      return t('Oasis');
    }

    return isPlayer ? t('You (Defender)') : t('Defender');
  };

  return (
    <CombatSimulatorParticipant
      actions={
        <>
          {isPlayer && (
            <SimulatorActionButton
              icon={<LuArrowDownUp />}
              label={t('Swap roles')}
              onClick={swapPlayerRole}
            />
          )}
          <SimulatorActionButton
            icon={<LuShieldPlus />}
            label={t('Add defender')}
            onClick={() => addDefenderReinforcement()}
          />
          {isPlayer && <CombatSimulatorLoadTroopsButton />}
          <SimulatorActionButton
            icon={<LuEraser />}
            label={t('Clear')}
            onClick={clearDefenderData}
          />
        </>
      }
      controls={
        !isOasis && (
          <div className="flex flex-wrap items-center justify-end gap-2">
            <SimulatorLevelInput
              icon={<LuCastle className="size-4 md:size-5" />}
              id="combat-simulator-defender-wall-level"
              label={t('Wall level')}
              value={village.wallLevel}
              onValueChange={setDefenderWallLevel}
            />
            <SimulatorLevelInput
              icon={<LuHouse className="size-4 md:size-5" />}
              id="combat-simulator-defender-residence-level"
              label={
                tribe === 'huns'
                  ? t('Residence or Command Center level')
                  : t('Residence level')
              }
              value={village.residenceLevel}
              onValueChange={setDefenderResidenceLevel}
            />
            <SimulatorLevelInput
              icon={
                <Icon
                  className="size-4 md:size-5"
                  shouldShowTooltip={false}
                  type="buildingDurability"
                />
              }
              id="combat-simulator-defender-stonemason-level"
              label={t('Stonemason level')}
              value={village.stonemasonLevel ?? 0}
              onValueChange={setDefenderStonemasonLevel}
            />
            {tribe === 'gauls' && (
              <SimulatorLevelInput
                icon={
                  <Icon
                    className="size-4 md:size-5"
                    shouldShowTooltip={false}
                    type="trapperCapacity"
                  />
                }
                id="combat-simulator-defender-trap-count"
                inputSize="numericFiveDigit"
                label={t('Trap count')}
                max={10_000}
                value={village.trapCount}
                onValueChange={setDefenderTrapCount}
              />
            )}
          </div>
        )
      }
      side="defender"
      title={getTitle()}
      tribe={tribe}
      tribes={
        isPlayer ? TRIBES.filter((option) => option !== 'nature') : TRIBES
      }
      onTribeChange={setDefenderTribe}
    >
      <CombatSimulatorUnits
        id="defender"
        tribe={tribe}
        troops={defender.troops}
        onAmountChange={setDefenderTroopAmount}
        onSmithyImprovementLevelChange={setDefenderSmithyImprovementLevel}
      />
      {isPlayer && (
        <CombatSimulatorHero
          heroStats={defender.heroStats}
          isIncluded={isHeroIncluded(defender.troops)}
          side="defender"
          tribe={tribe}
          onHeroStatsChange={setDefenderHeroStats}
          onIsIncludedChange={(isIncluded) => {
            setDefenderTroopAmount('HERO', isIncluded ? 1 : 0);
          }}
        />
      )}
    </CombatSimulatorParticipant>
  );
};
