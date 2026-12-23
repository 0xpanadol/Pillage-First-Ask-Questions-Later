import { clsx } from 'clsx';
import { type ReactNode, useId } from 'react';
import { useTranslation } from 'react-i18next';
import type { Tribe } from '@pillage-first/types/models/tribe';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from 'app/components/ui/select';

type CombatSimulatorParticipantProps<T extends Tribe> = {
  title: string;
  side: 'attacker' | 'defender';
  actions: ReactNode;
  tribe: Tribe;
  tribes: readonly T[];
  onTribeChange: (tribe: T) => void;
  controls?: ReactNode;
  children: ReactNode;
};

export const CombatSimulatorParticipant = <T extends Tribe>({
  title,
  side,
  actions,
  tribe,
  tribes,
  onTribeChange,
  controls,
  children,
}: CombatSimulatorParticipantProps<T>) => {
  const { t } = useTranslation();
  const titleId = useId();

  return (
    <section
      aria-labelledby={titleId}
      className="@container flex flex-col border dark:border-border"
    >
      <header
        className={clsx(
          'flex items-center justify-between gap-2 p-2',
          side === 'attacker'
            ? 'bg-red-800/80 text-white dark:bg-red-950/60 dark:text-red-50'
            : 'bg-blue-800/80 text-white dark:bg-blue-800/60 dark:text-blue-50',
        )}
      >
        <h3
          className="text-lg font-semibold @lg:text-xl"
          id={titleId}
        >
          {title}
        </h3>
        <div className="flex shrink-0 items-center gap-2">{actions}</div>
      </header>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b p-2 dark:border-border">
        <Select
          value={tribe}
          onValueChange={(value) => onTribeChange(value as T)}
        >
          <SelectTrigger aria-label={t('Tribe')}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {tribes.map((tribeOption) => (
              <SelectItem
                key={tribeOption}
                value={tribeOption}
              >
                {t(`TRIBES.${tribeOption.toUpperCase()}`)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {controls}
      </div>
      {children}
    </section>
  );
};
