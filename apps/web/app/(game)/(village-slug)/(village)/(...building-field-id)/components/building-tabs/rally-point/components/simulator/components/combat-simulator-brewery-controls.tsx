import { use } from 'react';
import { useTranslation } from 'react-i18next';
import { LuBeer } from 'react-icons/lu';
import { type Brew, brewSchema } from '@pillage-first/types/models/celebration';
import { useBrewery } from 'app/(game)/(village-slug)/hooks/use-brewery';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from 'app/components/ui/select';
import { CombatSimulatorContext } from '../providers/combat-simulator-context';
import { SimulatorLevelInput } from './simulator-level-input';

export const CombatSimulatorBreweryControls = () => {
  const { t } = useTranslation();
  const { breweryLevel } = useBrewery();
  const { state, setAttackerBrewery } = use(CombatSimulatorContext)!;
  const { brewery } = state.attacker.village;

  return (
    <>
      <Select<Brew | 'none'>
        value={brewery?.brew ?? 'none'}
        onValueChange={(brew) => {
          setAttackerBrewery(
            brew === 'none'
              ? null
              : { brew, level: brewery?.level ?? breweryLevel },
          );
        }}
      >
        <SelectTrigger aria-label={t('Brewery celebration')}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="none">{t('No celebration')}</SelectItem>
          {brewSchema.options.map((brew) => (
            <SelectItem
              key={brew}
              value={brew}
            >
              {t(`BREWS.${brew}.NAME`)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {brewery !== null && (
        <SimulatorLevelInput
          icon={<LuBeer className="size-4 md:size-5" />}
          id="combat-simulator-attacker-brewery-level"
          label={t('Brewery level')}
          min={1}
          value={brewery.level}
          onValueChange={(level) => {
            setAttackerBrewery({ ...brewery, level });
          }}
        />
      )}
    </>
  );
};
