import {
  type PropsWithChildren,
  useCallback,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useSearchParams } from 'react-router';
import {
  getUnitsByTribe,
  getUnitsByTribeWithHero,
} from '@pillage-first/game-assets/utils/units';
import type {
  CombatCatapultTarget,
  CombatMode,
  CombatTroop,
} from '@pillage-first/types/models/combat';
import type { PlayableTribe, Tribe } from '@pillage-first/types/models/tribe';
import type { UnitId } from '@pillage-first/types/models/unit';
import { useTribe } from 'app/(game)/(village-slug)/hooks/use-tribe';
import { parseCombatSimulatorPrefill } from 'app/(game)/(village-slug)/utils/combat-simulator-params';
import {
  type CombatSimulatorFormDefender,
  type CombatSimulatorFormParticipant,
  type CombatSimulatorFormReinforcement,
  type CombatSimulatorFormState,
  type CombatSimulatorHeroFormValues,
  isHeroIncluded,
} from '../utils/combat-simulator-form';
import {
  CombatSimulatorContext,
  type CombatSimulatorContextValue,
} from './combat-simulator-context';

const DEFAULT_HERO_STATS = {
  hp: 100,
  strength: 0,
  attackBonus: 0,
  defenceBonus: 0,
  mounted: false,
  itemIdsBySlot: {},
} satisfies CombatSimulatorHeroFormValues;

// Far more than anyone can train, but small enough for the numbers of the report to stay exact.
const MAX_TROOP_AMOUNT = 9_999_999;

const createEmptyTroops = (tribe: Tribe, includeHero = true): CombatTroop[] => {
  const units = includeHero
    ? getUnitsByTribeWithHero(tribe)
    : getUnitsByTribe(tribe);

  return units.map(({ id }) => ({
    unitId: id,
    amount: 0,
    smithyImprovementLevel: 0,
  }));
};

const clampInteger = (value: number, min: number, max: number) => {
  if (!Number.isFinite(value)) {
    return min;
  }

  return Math.max(min, Math.min(max, Math.trunc(value)));
};

const normalizeTroops = (troops: CombatTroop[]): CombatTroop[] => {
  return troops.map((troop) => ({
    ...troop,
    amount: clampInteger(troop.amount, 0, MAX_TROOP_AMOUNT),
    smithyImprovementLevel: clampInteger(troop.smithyImprovementLevel, 0, 20),
  }));
};

const normalizeHeroStats = (
  heroStats: CombatSimulatorHeroFormValues,
): CombatSimulatorHeroFormValues => {
  return {
    ...heroStats,
    hp: clampInteger(heroStats.hp, 1, 100),
    strength: clampInteger(heroStats.strength, 0, 100),
    attackBonus: clampInteger(heroStats.attackBonus, 0, 100),
    defenceBonus: clampInteger(heroStats.defenceBonus, 0, 100),
  };
};

const setTroopAmount = (
  troops: CombatTroop[],
  unitId: UnitId,
  amount: number,
): CombatTroop[] => {
  return troops.map((troop) => {
    if (troop.unitId === unitId) {
      return { ...troop, amount: clampInteger(amount, 0, MAX_TROOP_AMOUNT) };
    }

    return troop;
  });
};

const setTroopSmithyImprovementLevel = (
  troops: CombatTroop[],
  unitId: UnitId,
  smithyImprovementLevel: number,
): CombatTroop[] => {
  return troops.map((troop) => {
    if (troop.unitId === unitId) {
      return {
        ...troop,
        smithyImprovementLevel: clampInteger(smithyImprovementLevel, 0, 20),
      };
    }

    return troop;
  });
};

const setIsHeroIncluded = (
  troops: CombatTroop[],
  isIncluded: boolean,
): CombatTroop[] => {
  return setTroopAmount(troops, 'HERO', isIncluded ? 1 : 0);
};

// Only units belong to a tribe, so the hero stays.
const createTroopsForTribe = (
  tribe: Tribe,
  previousTroops: CombatTroop[],
): CombatTroop[] => {
  return setIsHeroIncluded(
    createEmptyTroops(tribe),
    isHeroIncluded(previousTroops),
  );
};

const createParticipant = <TVillage,>(
  tribe: Tribe,
  village: TVillage,
): CombatSimulatorFormParticipant<TVillage> => {
  return {
    ownerId: null,
    homeVillageId: null,
    tribe,
    troops: createEmptyTroops(tribe),
    heroStats: { ...DEFAULT_HERO_STATS },
    village,
  };
};

const createReinforcement = (
  id: string,
  tribe: Tribe,
): CombatSimulatorFormReinforcement => {
  return {
    id,
    ownerId: null,
    homeVillageId: null,
    tribe,
    troops: createEmptyTroops(tribe, false),
    heroStats: { ...DEFAULT_HERO_STATS },
    village: undefined,
  };
};

const createAttacker = (tribe: Tribe) => {
  return createParticipant(tribe, { brewery: null });
};

const createDefender = (
  tribe: Tribe,
  reinforcements: CombatSimulatorFormReinforcement[] = [],
): CombatSimulatorFormDefender => {
  return {
    ...createParticipant(tribe, {
      wallLevel: 0,
      residenceLevel: 0,
      stonemasonLevel: 0,
      trapCount: 0,
    }),
    reinforcements,
  };
};

const createInitialCombatSimulatorState = (
  initialTribe: Tribe,
  searchParams: URLSearchParams,
): CombatSimulatorFormState => {
  const prefill = parseCombatSimulatorPrefill(searchParams);
  const defender = createDefender(prefill?.defenderTribe ?? initialTribe);

  if (prefill) {
    for (const troop of defender.troops) {
      troop.amount = prefill.defenderTroops.get(troop.unitId) ?? 0;
    }
  }

  return {
    combatMode: 'raid',
    playerRole: 'attacker',
    catapultTargetIds: ['random', null],
    attacker: createAttacker(initialTribe),
    defender,
  };
};

export const CombatSimulatorProvider = ({ children }: PropsWithChildren) => {
  const initialTribe = useTribe();
  const [searchParams] = useSearchParams();
  const nextReinforcementId = useRef(1);
  const [state, setState] = useState<CombatSimulatorFormState>(() =>
    createInitialCombatSimulatorState(initialTribe, searchParams),
  );

  const setCombatMode = useCallback((combatMode: CombatMode) => {
    setState((prevState) => ({
      ...prevState,
      combatMode,
    }));
  }, []);

  const swapPlayerRole = useCallback(() => {
    setState((prevState) => {
      if (
        prevState.playerRole === 'attacker' &&
        prevState.defender.tribe === 'nature'
      ) {
        return prevState;
      }

      if (prevState.playerRole === 'attacker') {
        return {
          ...prevState,
          playerRole: 'defender',
          attacker: {
            ...prevState.attacker,
            troops: setIsHeroIncluded(prevState.attacker.troops, false),
            heroStats: { ...DEFAULT_HERO_STATS },
          },
          defender: {
            ...prevState.defender,
            troops: setIsHeroIncluded(
              prevState.defender.troops,
              isHeroIncluded(prevState.attacker.troops),
            ),
            heroStats: prevState.attacker.heroStats,
          },
        };
      }

      return {
        ...prevState,
        playerRole: 'attacker',
        attacker: {
          ...prevState.attacker,
          troops: setIsHeroIncluded(
            prevState.attacker.troops,
            isHeroIncluded(prevState.defender.troops),
          ),
          heroStats: prevState.defender.heroStats,
        },
        defender: {
          ...prevState.defender,
          troops: setIsHeroIncluded(prevState.defender.troops, false),
          heroStats: { ...DEFAULT_HERO_STATS },
        },
      };
    });
  }, []);

  const setAttackerTribe = useCallback((tribe: PlayableTribe) => {
    setState((prevState) => ({
      ...prevState,
      attacker: {
        ...prevState.attacker,
        tribe,
        troops: createTroopsForTribe(tribe, prevState.attacker.troops),
        village: {
          ...prevState.attacker.village,
          brewery:
            tribe === 'teutons' ? prevState.attacker.village.brewery : null,
        },
      },
    }));
  }, []);

  const setDefenderTribe = useCallback((tribe: Tribe) => {
    setState((prevState) => {
      if (tribe === 'nature' && prevState.playerRole === 'defender') {
        return prevState;
      }

      return {
        ...prevState,
        defender: {
          ...prevState.defender,
          tribe,
          troops: createTroopsForTribe(tribe, prevState.defender.troops),
          village: {
            wallLevel:
              tribe === 'nature' ? 0 : prevState.defender.village.wallLevel,
            residenceLevel:
              tribe === 'nature'
                ? 0
                : prevState.defender.village.residenceLevel,
            stonemasonLevel:
              tribe === 'nature'
                ? 0
                : prevState.defender.village.stonemasonLevel,
            trapCount:
              tribe === 'gauls' ? prevState.defender.village.trapCount : 0,
          },
        },
      };
    });
  }, []);

  const setAttackerTroops = useCallback((troops: CombatTroop[]) => {
    setState((prevState) => ({
      ...prevState,
      attacker: { ...prevState.attacker, troops: normalizeTroops(troops) },
    }));
  }, []);

  const setDefenderTroops = useCallback((troops: CombatTroop[]) => {
    setState((prevState) => ({
      ...prevState,
      defender: { ...prevState.defender, troops: normalizeTroops(troops) },
    }));
  }, []);

  const setAttackerTroopAmount = useCallback(
    (unitId: UnitId, amount: number) => {
      setState((prevState) => ({
        ...prevState,
        attacker: {
          ...prevState.attacker,
          troops: setTroopAmount(prevState.attacker.troops, unitId, amount),
        },
      }));
    },
    [],
  );

  const setDefenderTroopAmount = useCallback(
    (unitId: UnitId, amount: number) => {
      setState((prevState) => ({
        ...prevState,
        defender: {
          ...prevState.defender,
          troops: setTroopAmount(prevState.defender.troops, unitId, amount),
        },
      }));
    },
    [],
  );

  const setAttackerSmithyImprovementLevel = useCallback(
    (unitId: UnitId, smithyImprovementLevel: number) => {
      setState((prevState) => ({
        ...prevState,
        attacker: {
          ...prevState.attacker,
          troops: setTroopSmithyImprovementLevel(
            prevState.attacker.troops,
            unitId,
            smithyImprovementLevel,
          ),
        },
      }));
    },
    [],
  );

  const setDefenderSmithyImprovementLevel = useCallback(
    (unitId: UnitId, smithyImprovementLevel: number) => {
      setState((prevState) => ({
        ...prevState,
        defender: {
          ...prevState.defender,
          troops: setTroopSmithyImprovementLevel(
            prevState.defender.troops,
            unitId,
            smithyImprovementLevel,
          ),
        },
      }));
    },
    [],
  );

  const setAttackerHeroStats = useCallback(
    (heroStats: CombatSimulatorHeroFormValues) => {
      setState((prevState) => ({
        ...prevState,
        attacker: {
          ...prevState.attacker,
          heroStats: normalizeHeroStats(heroStats),
        },
      }));
    },
    [],
  );

  const setDefenderHeroStats = useCallback(
    (heroStats: CombatSimulatorHeroFormValues) => {
      setState((prevState) => ({
        ...prevState,
        defender: {
          ...prevState.defender,
          heroStats: normalizeHeroStats(heroStats),
        },
      }));
    },
    [],
  );

  const setAttackerBrewery = useCallback<
    CombatSimulatorContextValue['setAttackerBrewery']
  >((brewery) => {
    setState((prevState) => ({
      ...prevState,
      attacker: {
        ...prevState.attacker,
        village: {
          ...prevState.attacker.village,
          brewery: brewery && {
            ...brewery,
            level: clampInteger(brewery.level, 1, 20),
          },
        },
      },
    }));
  }, []);

  const setCatapultTarget = useCallback<
    CombatSimulatorContextValue['setCatapultTarget']
  >((index, buildingId) => {
    setState((prevState) => {
      const [first, second] = prevState.catapultTargetIds;

      return {
        ...prevState,
        catapultTargetIds:
          index === 0 ? [buildingId, second] : [first, buildingId],
      };
    });
  }, []);

  const setCatapultTargetLevel = useCallback(
    (buildingId: CombatCatapultTarget['buildingId'], level: number) => {
      setState((prevState) => ({
        ...prevState,
        catapultTargetLevels: {
          ...prevState.catapultTargetLevels,
          [buildingId]: level,
        },
      }));
    },
    [],
  );

  const setDefenderWallLevel = useCallback((wallLevel: number) => {
    setState((prevState) => ({
      ...prevState,
      defender: {
        ...prevState.defender,
        village: {
          ...prevState.defender.village,
          wallLevel: clampInteger(wallLevel, 0, 20),
        },
      },
    }));
  }, []);

  const setDefenderResidenceLevel = useCallback((residenceLevel: number) => {
    setState((prevState) => ({
      ...prevState,
      defender: {
        ...prevState.defender,
        village: {
          ...prevState.defender.village,
          residenceLevel: clampInteger(residenceLevel, 0, 20),
        },
      },
    }));
  }, []);

  const setDefenderStonemasonLevel = useCallback((stonemasonLevel: number) => {
    setState((prevState) => ({
      ...prevState,
      defender: {
        ...prevState.defender,
        village: {
          ...prevState.defender.village,
          stonemasonLevel: clampInteger(stonemasonLevel, 0, 20),
        },
      },
    }));
  }, []);

  const setDefenderTrapCount = useCallback((trapCount: number) => {
    setState((prevState) => ({
      ...prevState,
      defender: {
        ...prevState.defender,
        village: {
          ...prevState.defender.village,
          trapCount: clampInteger(trapCount, 0, 10_000),
        },
      },
    }));
  }, []);

  const clearAttackerData = useCallback(() => {
    setState((prevState) => ({
      ...prevState,
      attacker: createAttacker(prevState.attacker.tribe),
    }));
  }, []);

  const clearDefenderData = useCallback(() => {
    setState((prevState) => ({
      ...prevState,
      defender: createDefender(
        prevState.defender.tribe,
        prevState.defender.reinforcements,
      ),
    }));
  }, []);

  const addDefenderReinforcement = useCallback(
    (tribe: Tribe = initialTribe) => {
      setState((prevState) => {
        if (tribe === 'nature') {
          return prevState;
        }

        const id = `reinforcement-${nextReinforcementId.current}`;
        nextReinforcementId.current += 1;

        return {
          ...prevState,
          defender: {
            ...prevState.defender,
            reinforcements: [
              ...prevState.defender.reinforcements,
              createReinforcement(id, tribe),
            ],
          },
        };
      });
    },
    [initialTribe],
  );

  const removeDefenderReinforcement = useCallback(
    (reinforcementId: CombatSimulatorFormReinforcement['id']) => {
      setState((prevState) => ({
        ...prevState,
        defender: {
          ...prevState.defender,
          reinforcements: prevState.defender.reinforcements.filter(
            ({ id }) => id !== reinforcementId,
          ),
        },
      }));
    },
    [],
  );

  const updateReinforcement = useCallback(
    (
      reinforcementId: CombatSimulatorFormReinforcement['id'],
      update: (
        reinforcement: CombatSimulatorFormReinforcement,
      ) => CombatSimulatorFormReinforcement,
    ) => {
      setState((prevState) => ({
        ...prevState,
        defender: {
          ...prevState.defender,
          reinforcements: prevState.defender.reinforcements.map(
            (reinforcement) =>
              reinforcement.id === reinforcementId
                ? update(reinforcement)
                : reinforcement,
          ),
        },
      }));
    },
    [],
  );

  const setDefenderReinforcementTribe = useCallback(
    (reinforcementId: CombatSimulatorFormReinforcement['id'], tribe: Tribe) => {
      if (tribe === 'nature') {
        return;
      }

      updateReinforcement(reinforcementId, (reinforcement) => ({
        ...reinforcement,
        tribe,
        troops: createEmptyTroops(tribe, false),
      }));
    },
    [updateReinforcement],
  );

  const setDefenderReinforcementTroopAmount = useCallback(
    (
      reinforcementId: CombatSimulatorFormReinforcement['id'],
      unitId: UnitId,
      amount: number,
    ) => {
      updateReinforcement(reinforcementId, (reinforcement) => ({
        ...reinforcement,
        troops: setTroopAmount(reinforcement.troops, unitId, amount),
      }));
    },
    [updateReinforcement],
  );

  const setDefenderReinforcementSmithyImprovementLevel = useCallback(
    (
      reinforcementId: CombatSimulatorFormReinforcement['id'],
      unitId: UnitId,
      smithyImprovementLevel: number,
    ) => {
      updateReinforcement(reinforcementId, (reinforcement) => ({
        ...reinforcement,
        troops: setTroopSmithyImprovementLevel(
          reinforcement.troops,
          unitId,
          smithyImprovementLevel,
        ),
      }));
    },
    [updateReinforcement],
  );

  const clearDefenderReinforcementData = useCallback(
    (reinforcementId: CombatSimulatorFormReinforcement['id']) => {
      updateReinforcement(reinforcementId, (reinforcement) =>
        createReinforcement(reinforcement.id, reinforcement.tribe),
      );
    },
    [updateReinforcement],
  );

  const value = useMemo<CombatSimulatorContextValue>(
    () => ({
      state,
      setCombatMode,
      swapPlayerRole,
      setAttackerTribe,
      setDefenderTribe,
      setAttackerTroops,
      setDefenderTroops,
      setAttackerTroopAmount,
      setDefenderTroopAmount,
      setAttackerSmithyImprovementLevel,
      setDefenderSmithyImprovementLevel,
      setAttackerHeroStats,
      setDefenderHeroStats,
      setAttackerBrewery,
      setCatapultTarget,
      setCatapultTargetLevel,
      setDefenderWallLevel,
      setDefenderResidenceLevel,
      setDefenderStonemasonLevel,
      setDefenderTrapCount,
      clearAttackerData,
      clearDefenderData,
      addDefenderReinforcement,
      removeDefenderReinforcement,
      setDefenderReinforcementTribe,
      setDefenderReinforcementTroopAmount,
      setDefenderReinforcementSmithyImprovementLevel,
      clearDefenderReinforcementData,
    }),
    [
      state,
      setCombatMode,
      swapPlayerRole,
      setAttackerTribe,
      setDefenderTribe,
      setAttackerTroops,
      setDefenderTroops,
      setAttackerTroopAmount,
      setDefenderTroopAmount,
      setAttackerSmithyImprovementLevel,
      setDefenderSmithyImprovementLevel,
      setAttackerHeroStats,
      setDefenderHeroStats,
      setAttackerBrewery,
      setCatapultTarget,
      setCatapultTargetLevel,
      setDefenderWallLevel,
      setDefenderResidenceLevel,
      setDefenderStonemasonLevel,
      setDefenderTrapCount,
      clearAttackerData,
      clearDefenderData,
      addDefenderReinforcement,
      removeDefenderReinforcement,
      setDefenderReinforcementTribe,
      setDefenderReinforcementTroopAmount,
      setDefenderReinforcementSmithyImprovementLevel,
      clearDefenderReinforcementData,
    ],
  );

  return (
    <CombatSimulatorContext value={value}>{children}</CombatSimulatorContext>
  );
};
