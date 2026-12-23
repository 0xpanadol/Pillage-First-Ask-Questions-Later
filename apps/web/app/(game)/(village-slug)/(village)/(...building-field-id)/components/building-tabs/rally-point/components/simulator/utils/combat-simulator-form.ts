import { items } from '@pillage-first/game-assets/items';
import { getBuildingDefinition } from '@pillage-first/game-assets/utils/buildings';
import {
  calculateHeroAttackPower,
  calculateHeroEquipmentBonuses,
} from '@pillage-first/game-assets/utils/hero';
import { getItemDefinition } from '@pillage-first/game-assets/utils/items';
import { getUnitByTribeAndTier } from '@pillage-first/game-assets/utils/units';
import type {
  CombatCatapultTarget,
  CombatHeroStats,
  CombatInput,
  CombatParticipant,
  CombatTroop,
} from '@pillage-first/types/models/combat';
import type { Hero } from '@pillage-first/types/models/hero';
import type {
  HeroBonusAttribute,
  HeroItem,
  HeroItemSlot,
} from '@pillage-first/types/models/hero-item';
import type { Tribe } from '@pillage-first/types/models/tribe';
import {
  getCatapultTargetBuildingIds,
  getCatapultTargetCount,
} from '@pillage-first/utils/game/combat';

type CombatSimulatorRequest = CombatInput & {
  playerRole: 'attacker' | 'defender';
};

// Horses are only relevant for being mounted, and items of all other slots have no influence on battles.
export const combatSimulatorHeroItemSlots = [
  'head',
  'torso',
  'right-hand',
  'left-hand',
] as const satisfies HeroItemSlot[];

const combatHeroBonusAttributes = new Set<HeroBonusAttribute>([
  'power',
  'damageReduction',
  'experienceModifier',
]);

export const combatSimulatorHeroItems = items.filter(({ slot, heroBonus }) => {
  return (
    combatSimulatorHeroItemSlots.some((itemSlot) => itemSlot === slot) &&
    heroBonus?.some(({ attribute }) => combatHeroBonusAttributes.has(attribute))
  );
});

export type CombatSimulatorHeroItemSlot =
  (typeof combatSimulatorHeroItemSlots)[number];

export type CombatSimulatorHeroFormValues = {
  hp: number;
  strength: number;
  attackBonus: number;
  defenceBonus: number;
  mounted: boolean;
  itemIdsBySlot: Partial<Record<CombatSimulatorHeroItemSlot, HeroItem['id']>>;
};

export const getSimulatorHeroFormValues = (
  hp: number,
  { attackPower, attackBonus, defenceBonus }: Hero['selectableAttributes'],
  loadout: readonly { slot: HeroItemSlot; itemId: HeroItem['id'] }[],
): CombatSimulatorHeroFormValues => {
  const itemIdsBySlot: CombatSimulatorHeroFormValues['itemIdsBySlot'] = {};

  for (const slot of combatSimulatorHeroItemSlots) {
    itemIdsBySlot[slot] = combatSimulatorHeroItems.find(({ id }) =>
      loadout.some((item) => item.slot === slot && item.itemId === id),
    )?.id;
  }

  return {
    hp,
    strength: attackPower,
    attackBonus,
    defenceBonus,
    mounted: loadout.some(({ slot }) => slot === 'horse'),
    itemIdsBySlot,
  };
};

type WithHeroFormValues<T> = Omit<T, 'heroStats'> & {
  heroStats: CombatSimulatorHeroFormValues;
};

export type CombatSimulatorFormParticipant<TVillage> = WithHeroFormValues<
  CombatParticipant & { village: TVillage }
>;

export type CombatSimulatorFormReinforcement = WithHeroFormValues<
  CombatInput['defender']['reinforcements'][number]
>;

export type CombatSimulatorFormDefender = Omit<
  WithHeroFormValues<CombatInput['defender']>,
  'reinforcements'
> & {
  reinforcements: CombatSimulatorFormReinforcement[];
};

export type CombatSimulatorFormState = Omit<
  CombatSimulatorRequest,
  'attacker' | 'defender' | 'catapultTargets'
> & {
  attacker: WithHeroFormValues<CombatInput['attacker']>;
  defender: CombatSimulatorFormDefender;
  catapultTargetIds: [
    first: CombatCatapultTarget['buildingId'],
    second: CombatCatapultTarget['buildingId'] | null,
  ];
  catapultTargetLevels?: Partial<
    Record<CombatCatapultTarget['buildingId'], number>
  >;
};

export const getSimulatorCatapultSetup = (state: CombatSimulatorFormState) => {
  const catapult = getUnitByTribeAndTier(
    state.attacker.tribe,
    'siege-catapult',
  );
  const count =
    state.attacker.troops.find(({ unitId }) => unitId === catapult.id)
      ?.amount ?? 0;

  if (
    state.combatMode !== 'attack' ||
    state.defender.tribe === 'nature' ||
    count === 0
  ) {
    return { catapult, targets: [], targetCount: 0, targetOptions: [] };
  }

  const targetOptions = getCatapultTargetBuildingIds(20, state.defender.tribe);
  const targetCount = getCatapultTargetCount(20, count);

  const allowedTargets = new Set<CombatCatapultTarget['buildingId']>([
    'random',
    ...targetOptions,
  ]);

  const [first, second] = state.catapultTargetIds;
  const buildingIds = [
    allowedTargets.has(first) ? first : 'random',
  ] satisfies CombatCatapultTarget['buildingId'][];

  if (targetCount === 2 && second && allowedTargets.has(second)) {
    buildingIds.push(second);
  }

  const targets = buildingIds.map((buildingId) => ({
    buildingId,
    level: Math.min(
      buildingId === 'random' ? 20 : getBuildingDefinition(buildingId).maxLevel,
      state.catapultTargetLevels?.[buildingId] ?? 1,
    ),
  }));

  return { catapult, targets, targetCount, targetOptions };
};

export const isHeroIncluded = (troops: CombatTroop[]) => {
  return troops.some(({ unitId, amount }) => unitId === 'HERO' && amount > 0);
};

export const calculateSimulatorHeroStats = (
  tribe: Tribe,
  values: CombatSimulatorHeroFormValues,
): CombatHeroStats => {
  const equippedItems: HeroItem[] = [];

  for (const itemId of Object.values(values.itemIdsBySlot)) {
    if (itemId !== undefined) {
      equippedItems.push(getItemDefinition(itemId));
    }
  }

  const bonuses = calculateHeroEquipmentBonuses(tribe, equippedItems);

  return {
    health: values.hp,
    attackPower: calculateHeroAttackPower(
      tribe,
      values.strength,
      bonuses.power,
    ),
    damageReduction: bonuses.damageReduction,
    experienceModifier: bonuses.experienceModifier,
    natarianAttackBonus: 0,
    // Persisted hero bonuses are stored in tenths of a percent (2 per skill point).
    attackBonus: values.attackBonus * 2,
    defenceBonus: values.defenceBonus * 2,
    mounted: values.mounted,
  };
};

const getParticipantHeroStats = ({
  tribe,
  troops,
  heroStats,
}: WithHeroFormValues<CombatParticipant>) => {
  return isHeroIncluded(troops)
    ? calculateSimulatorHeroStats(tribe, heroStats)
    : null;
};

export const toCombatSimulatorRequest = (
  state: CombatSimulatorFormState,
): CombatSimulatorRequest => ({
  combatMode: state.combatMode,
  playerRole: state.playerRole,
  catapultTargets: getSimulatorCatapultSetup(state).targets,
  attacker: {
    ...state.attacker,
    heroStats: getParticipantHeroStats(state.attacker),
  },
  defender: {
    ...state.defender,
    heroStats: getParticipantHeroStats(state.defender),
    reinforcements: state.defender.reinforcements.map((reinforcement) => ({
      ...reinforcement,
      heroStats: getParticipantHeroStats(reinforcement),
    })),
  },
});
