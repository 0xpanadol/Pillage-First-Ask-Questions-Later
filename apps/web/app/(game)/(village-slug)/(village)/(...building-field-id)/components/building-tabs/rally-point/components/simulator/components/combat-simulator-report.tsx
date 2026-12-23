import { use, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import {
  BattleReportTables,
  Report,
  ReportHeader,
} from 'app/(game)/(village-slug)/components/report';
import { Alert } from 'app/components/ui/alert';
import { Button } from 'app/components/ui/button';
import { Checkbox } from 'app/components/ui/checkbox';
import { Label } from 'app/components/ui/label';
import { useCombatSimulation } from '../hooks/use-combat-simulation';
import { CombatSimulatorContext } from '../providers/combat-simulator-context';

export const CombatSimulatorReport = () => {
  const { t } = useTranslation();
  const { state } = use(CombatSimulatorContext)!;
  const { simulation, isError, isAutomatic, setIsAutomatic, simulate } =
    useCombatSimulation(state);
  const reportRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Automatic simulations run while player is still editing, so they mustn't move the page.
    if (simulation && !simulation.isAutomatic) {
      reportRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [simulation]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-end gap-2">
        <Checkbox
          checked={isAutomatic}
          id="combat-simulator-automatic"
          onCheckedChange={setIsAutomatic}
        />
        <Label
          className="cursor-pointer"
          htmlFor="combat-simulator-automatic"
        >
          {t('Simulate after every change')}
        </Label>
        <Button
          className="ml-2"
          onClick={simulate}
        >
          {t('Simulate')}
        </Button>
      </div>
      {isError && (
        <Alert variant="error">
          {t('Simulation failed. Please try again.')}
        </Alert>
      )}
      {simulation && (
        <div ref={reportRef}>
          <Report report={simulation.report}>
            <ReportHeader />
            <BattleReportTables />
          </Report>
        </div>
      )}
    </div>
  );
};
