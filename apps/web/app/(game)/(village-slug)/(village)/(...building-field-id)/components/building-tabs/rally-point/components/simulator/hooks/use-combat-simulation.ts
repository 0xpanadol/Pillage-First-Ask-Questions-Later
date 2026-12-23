import { useMutation } from '@tanstack/react-query';
import { use, useEffect, useState } from 'react';
import type { CombatDto } from '@pillage-first/types/dtos/combat';
import { ApiContext } from 'app/(game)/providers/api-context';
import {
  type CombatSimulatorFormState,
  toCombatSimulatorRequest,
} from '../utils/combat-simulator-form';

const AUTOMATIC_SIMULATION_DELAY_IN_MS = 400;

type SimulationRequest = {
  state: CombatSimulatorFormState;
  isAutomatic: boolean;
};

type Simulation = {
  report: CombatDto;
  isAutomatic: boolean;
};

export const useCombatSimulation = (state: CombatSimulatorFormState) => {
  const { apiClient } = use(ApiContext);
  const [isAutomatic, setIsAutomatic] = useState(false);
  // Mutations forget their result as soon as they run again. This one keeps the last report on the page until then.
  const [simulation, setSimulation] = useState<Simulation | null>(null);

  const { mutate, isError } = useMutation({
    mutationFn: async ({ state }: SimulationRequest) => {
      const { data } = await apiClient.query('/combat-simulator', {
        body: toCombatSimulatorRequest(state),
      });

      return data;
    },
    // Simulations finish in the order they were started, so an old one never replaces a newer one.
    scope: { id: 'combat-simulator' },
    onSuccess: (report, { isAutomatic }) => {
      setSimulation({ report, isAutomatic });
    },
  });

  useEffect(() => {
    if (!isAutomatic) {
      return;
    }

    const timeoutId = setTimeout(() => {
      mutate({ state, isAutomatic: true });
    }, AUTOMATIC_SIMULATION_DELAY_IN_MS);

    return () => {
      clearTimeout(timeoutId);
    };
  }, [isAutomatic, mutate, state]);

  return {
    simulation: isError ? null : simulation,
    isError,
    isAutomatic,
    setIsAutomatic,
    simulate: () => mutate({ state, isAutomatic: false }),
  };
};
