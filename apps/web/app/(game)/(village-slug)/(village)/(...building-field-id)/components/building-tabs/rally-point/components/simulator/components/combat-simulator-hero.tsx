import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { FaHeart } from 'react-icons/fa';
import { GiFist, GiHorseHead } from 'react-icons/gi';
import type { HeroItem } from '@pillage-first/types/models/hero-item';
import type { Tribe } from '@pillage-first/types/models/tribe';
import { formatNumber } from '@pillage-first/utils/format';
import { Icon } from 'app/components/icon';
import { Checkbox } from 'app/components/ui/checkbox';
import { Label } from 'app/components/ui/label';
import {
  type CombatSimulatorHeroFormValues,
  type CombatSimulatorHeroItemSlot,
  calculateSimulatorHeroStats,
  combatSimulatorHeroItemSlots,
} from '../utils/combat-simulator-form';
import { CombatSimulatorHeroItemSelect } from './combat-simulator-hero-item-select';
import { SimulatorLevelInput } from './simulator-level-input';

type HeroStatField = {
  key: 'hp' | 'strength' | 'attackBonus' | 'defenceBonus';
  label: string;
  description?: string;
  min: number;
  icon: ReactNode;
};

type CombatSimulatorHeroProps = {
  side: 'attacker' | 'defender';
  tribe: Tribe;
  isIncluded: boolean;
  onIsIncludedChange: (isIncluded: boolean) => void;
  heroStats: CombatSimulatorHeroFormValues;
  onHeroStatsChange: (heroStats: CombatSimulatorHeroFormValues) => void;
};

export const CombatSimulatorHero = ({
  side,
  tribe,
  isIncluded,
  onIsIncludedChange,
  heroStats,
  onHeroStatsChange,
}: CombatSimulatorHeroProps) => {
  const { t } = useTranslation();
  const idPrefix = `combat-simulator-${side}-hero`;
  const { attackPower, attackBonus, defenceBonus } =
    calculateSimulatorHeroStats(tribe, heroStats);

  const statFields: HeroStatField[] = [
    {
      key: 'hp',
      label: t('Health'),
      min: 1,
      icon: <FaHeart className="size-4 md:size-5" />,
    },
    {
      key: 'strength',
      label: t('Strength points'),
      description: t(
        'Including equipment, your hero has {{amount}} attack and defence.',
        { amount: formatNumber(attackPower) },
      ),
      min: 0,
      icon: <GiFist className="size-4 md:size-5" />,
    },
    side === 'attacker'
      ? {
          key: 'attackBonus',
          label: t('Troop attack bonus points'),
          description: t(
            'Your hero and everyone who attacks together with them are {{percentage}}% stronger.',
            { percentage: attackBonus / 10 },
          ),
          min: 0,
          icon: (
            <Icon
              className="size-4 md:size-5"
              shouldShowTooltip={false}
              type="attack"
            />
          ),
        }
      : {
          key: 'defenceBonus',
          label: t('Troop defence bonus points'),
          description: t(
            'Your hero and everyone who defends together with them are {{percentage}}% stronger.',
            { percentage: defenceBonus / 10 },
          ),
          min: 0,
          icon: (
            <Icon
              className="size-4 md:size-5"
              shouldShowTooltip={false}
              type="defenceBonus"
            />
          ),
        },
  ];

  const handleItemChange = (
    slot: CombatSimulatorHeroItemSlot,
    itemId?: HeroItem['id'],
  ) => {
    onHeroStatsChange({
      ...heroStats,
      itemIdsBySlot: { ...heroStats.itemIdsBySlot, [slot]: itemId },
    });
  };

  return (
    <div className="flex flex-col gap-3 border-t p-2 dark:border-border">
      <div className="flex items-center gap-2">
        <Checkbox
          checked={isIncluded}
          id={`${idPrefix}-included`}
          onCheckedChange={onIsIncludedChange}
        />
        <Label
          className="cursor-pointer"
          htmlFor={`${idPrefix}-included`}
        >
          <Icon
            className="size-5"
            shouldShowTooltip={false}
            type="hero"
          />
          {t('Include hero')}
        </Label>
      </div>
      {isIncluded && (
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
          <div className="flex flex-wrap items-center gap-3">
            {statFields.map(({ key, ...field }) => (
              <SimulatorLevelInput
                key={key}
                id={`${idPrefix}-${key}`}
                inputSize="numericTripleDigit"
                max={100}
                value={heroStats[key]}
                onValueChange={(value) => {
                  onHeroStatsChange({ ...heroStats, [key]: value });
                }}
                {...field}
              />
            ))}
            <div
              className="flex items-center gap-2"
              data-tooltip-content={t('Mounted')}
              data-tooltip-id="general-tooltip"
            >
              <Label
                className="cursor-pointer"
                htmlFor={`${idPrefix}-mounted`}
              >
                <GiHorseHead
                  aria-hidden
                  className="size-4 md:size-5"
                />
                <span className="sr-only">{t('Mounted')}</span>
              </Label>
              <Checkbox
                checked={heroStats.mounted}
                id={`${idPrefix}-mounted`}
                onCheckedChange={(mounted) => {
                  onHeroStatsChange({ ...heroStats, mounted });
                }}
              />
            </div>
          </div>
          <div className="flex items-center gap-1">
            {combatSimulatorHeroItemSlots.map((slot) => (
              <CombatSimulatorHeroItemSelect
                key={slot}
                selectedItemId={heroStats.itemIdsBySlot[slot]}
                slot={slot}
                tribe={tribe}
                onItemChange={(itemId) => handleItemChange(slot, itemId)}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
