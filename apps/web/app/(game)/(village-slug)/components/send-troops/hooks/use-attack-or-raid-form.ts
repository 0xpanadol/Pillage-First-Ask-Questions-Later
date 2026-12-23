import { useMemo } from 'react';
import type { DefaultValues } from 'react-hook-form';
import type { z } from 'zod';
import { ANIMAL_CAGE_ITEM_ID } from '@pillage-first/game-assets/utils/hunters-lodge';
import type { AttackTargetDto } from '@pillage-first/types/dtos/map';
import type { ScoutingTarget } from '@pillage-first/types/models/game-event';
import type { Tile } from '@pillage-first/types/models/tile';
import { useHeroLoadout } from 'app/(game)/(village-slug)/hooks/use-hero-loadout';
import { useServer } from 'app/(game)/(village-slug)/hooks/use-server';
import { useTribe } from 'app/(game)/(village-slug)/hooks/use-tribe';
import { attackOrRaidFormSchema, type UnitSelection } from '../utils/schema';
import { createTroopFormTargetFromTileId } from '../utils/troop-form';
import { useAttackTarget } from './use-attack-target';
import {
  type CatapultTargetsConfirmationOption,
  getDefaultCatapultTargets,
  hasRequiredCatapultTargetData,
  useCatapultTargets,
} from './use-catapult-targets';
import { useTroopMovementForm } from './use-troop-movement-form';

type AttackOrRaidFormValues = z.infer<typeof attackOrRaidFormSchema>;

type TroopMovementAction = AttackOrRaidFormValues['action'];

type UseAttackOrRaidFormOptions = {
  action?: TroopMovementAction;
  targetTileId?: Tile['id'];
  onSuccess?: () => void;
};

// Conquest isn't part of battles yet.
const disabledUnitTiers: UnitSelection['tier'][] = ['administration'];

export type AttackOrRaidConfirmationOption =
  | {
      type: 'scoutingTarget';
      scoutingTargets: ScoutingTarget[];
    }
  | CatapultTargetsConfirmationOption
  | {
      type: 'heroOasisAnimalAction';
      cageAmount: number;
    };

const isOnlyScoutsSelected = (units: UnitSelection[]) => {
  const selectedUnits = units.filter((unit) => unit.selected > 0);

  return (
    selectedUnits.length > 0 &&
    selectedUnits.every((unit) => unit.tier === 'scout')
  );
};

const isOnlyHeroSelected = (units: UnitSelection[]) => {
  const selectedUnits = units.filter((unit) => unit.selected > 0);

  return (
    selectedUnits.length === 1 &&
    selectedUnits.every((unit) => unit.tier === 'hero')
  );
};

const getRequiredConfirmationOption = ({
  attackTarget,
  cageAmount,
  data,
  getCatapultConfirmationOption,
}: {
  attackTarget: AttackTargetDto | null;
  cageAmount: number;
  data: AttackOrRaidFormValues;
  getCatapultConfirmationOption: (
    data: AttackOrRaidFormValues,
  ) => CatapultTargetsConfirmationOption | null;
}): AttackOrRaidConfirmationOption | null => {
  if (isOnlyScoutsSelected(data.units)) {
    return {
      type: 'scoutingTarget',
      scoutingTargets: attackTarget?.isOasis
        ? ['resources']
        : ['defensiveStructures', 'resources'],
    };
  }

  // There is nothing to demolish in an oasis.
  const catapultConfirmationOption = attackTarget?.isOasis
    ? null
    : getCatapultConfirmationOption(data);

  if (catapultConfirmationOption) {
    return catapultConfirmationOption;
  }

  if (
    attackTarget?.tribe === 'nature' &&
    cageAmount > 0 &&
    isOnlyHeroSelected(data.units)
  ) {
    return { type: 'heroOasisAnimalAction', cageAmount };
  }

  return null;
};

const hasRequiredConfirmationOptionData = (
  data: AttackOrRaidFormValues,
  option: AttackOrRaidConfirmationOption,
) => {
  if (option.type === 'scoutingTarget') {
    return data.scoutingTarget !== undefined;
  }

  if (option.type === 'catapultTargets') {
    return hasRequiredCatapultTargetData(data, option);
  }

  return data.heroOasisAnimalAction !== undefined;
};

const stripConfirmationOptionData = (
  data: AttackOrRaidFormValues,
): AttackOrRaidFormValues => {
  return {
    ...data,
    scoutingTarget: undefined,
    catapultTargets: undefined,
    heroOasisAnimalAction: undefined,
  };
};

const addDefaultConfirmationOptionData = (
  data: AttackOrRaidFormValues,
  option: AttackOrRaidConfirmationOption | null,
): AttackOrRaidFormValues => {
  if (option?.type === 'scoutingTarget') {
    return {
      ...data,
      scoutingTarget: data.scoutingTarget ?? option.scoutingTargets[0],
    };
  }

  if (option?.type === 'catapultTargets') {
    return {
      ...data,
      catapultTargets: getDefaultCatapultTargets(data, option),
    };
  }

  if (option?.type === 'heroOasisAnimalAction') {
    return {
      ...data,
      heroOasisAnimalAction: data.heroOasisAnimalAction ?? 'battle',
    };
  }

  return data;
};

export const useAttackOrRaidForm = ({
  action = 'attack',
  targetTileId,
  onSuccess,
}: UseAttackOrRaidFormOptions = {}) => {
  const tribe = useTribe();
  const { mapSize } = useServer();
  const { heroLoadout } = useHeroLoadout();
  const cageAmount =
    heroLoadout.find(({ itemId }) => itemId === ANIMAL_CAGE_ITEM_ID)?.amount ??
    0;
  const defaultValues = useMemo<DefaultValues<AttackOrRaidFormValues>>(() => {
    const target = createTroopFormTargetFromTileId(targetTileId, mapSize);

    if (target.tileId === undefined) {
      return { action };
    }

    return {
      action,
      target,
    };
  }, [action, mapSize, targetTileId]);

  const troopMovementForm = useTroopMovementForm<AttackOrRaidFormValues>({
    schema: attackOrRaidFormSchema,
    formOptions: {
      defaultValues,
    },
    getMovementValidationType: (data) =>
      data.action === 'attack' ? 'attack' : 'raid',
    getEventType: (data) =>
      data.action === 'attack' ? 'troopMovementAttack' : 'troopMovementRaid',
    canConfirm: (data) => {
      const requiredConfirmationOption = getRequiredConfirmationOption({
        attackTarget,
        cageAmount,
        data,
        getCatapultConfirmationOption,
      });

      return (
        !requiredConfirmationOption ||
        hasRequiredConfirmationOptionData(data, requiredConfirmationOption)
      );
    },
    onSuccess,
  });

  const watchedFormValues = troopMovementForm.form.watch();
  const { attackTarget, refetchAttackTarget } = useAttackTarget(
    watchedFormValues.target.tileId,
  );
  const { catapultTargetBuildingIds, getCatapultConfirmationOption } =
    useCatapultTargets(attackTarget?.tribe);

  const onFormSubmit = async (data: AttackOrRaidFormValues) => {
    const strippedData = stripConfirmationOptionData(data);
    const confirmationOption = getRequiredConfirmationOption({
      attackTarget: await refetchAttackTarget(data.target.tileId),
      cageAmount,
      data: strippedData,
      getCatapultConfirmationOption,
    });
    const dataWithDefaults = addDefaultConfirmationOptionData(
      strippedData,
      confirmationOption,
    );

    troopMovementForm.form.setValue(
      'scoutingTarget',
      dataWithDefaults.scoutingTarget,
    );
    troopMovementForm.form.setValue(
      'catapultTargets',
      dataWithDefaults.catapultTargets,
    );
    troopMovementForm.form.setValue(
      'heroOasisAnimalAction',
      dataWithDefaults.heroOasisAnimalAction,
    );

    await troopMovementForm.onFormSubmit(dataWithDefaults);
  };

  const confirmationOption = troopMovementForm.formData
    ? getRequiredConfirmationOption({
        attackTarget,
        cageAmount,
        data: troopMovementForm.formData,
        getCatapultConfirmationOption,
      })
    : null;

  const isConfirmDisabled =
    !!confirmationOption &&
    !hasRequiredConfirmationOptionData(watchedFormValues, confirmationOption);

  return {
    ...troopMovementForm,
    attackTarget,
    catapultTargetBuildingIds,
    confirmationOption,
    disabledUnitTiers,
    isConfirmDisabled,
    onFormSubmit,
    tribe,
  };
};
