import { useMemo } from 'react';
import type { DefaultValues } from 'react-hook-form';
import type { z } from 'zod';
import type { Tile } from '@pillage-first/types/models/tile';
import { useServer } from 'app/(game)/(village-slug)/hooks/use-server';
import { useTribe } from 'app/(game)/(village-slug)/hooks/use-tribe';
import { oasisOccupationFormSchema, type UnitSelection } from '../utils/schema';
import {
  createTroopFormTargetFromTileId,
  type UnitAmount,
} from '../utils/troop-form';
import { useAttackTarget } from './use-attack-target';
import { useTroopMovementForm } from './use-troop-movement-form';

type OasisOccupationFormValues = z.infer<typeof oasisOccupationFormSchema>;

type UseOasisOccupationTroopFormOptions = {
  targetTileId?: Tile['id'];
  onSuccess?: () => void;
};

const defaultUnits: UnitAmount[] = [{ unitId: 'HERO', amount: 1 }];

// Neither of them is of any use against an oasis.
const disabledUnitTiers: UnitSelection['tier'][] = [
  'administration',
  'settler',
];

export const useOasisOccupationTroopForm = ({
  targetTileId,
  onSuccess,
}: UseOasisOccupationTroopFormOptions = {}) => {
  const tribe = useTribe();
  const { mapSize } = useServer();

  const defaultValues = useMemo<
    DefaultValues<OasisOccupationFormValues>
  >(() => {
    const target = createTroopFormTargetFromTileId(targetTileId, mapSize);

    return target.tileId === undefined ? {} : { target };
  }, [mapSize, targetTileId]);

  const troopMovementForm = useTroopMovementForm<OasisOccupationFormValues>({
    schema: oasisOccupationFormSchema,
    formOptions: {
      defaultValues,
      defaultUnits,
    },
    getMovementValidationType: () => 'oasisOccupation',
    getEventType: () => 'troopMovementOasisOccupation',
    onSuccess,
  });

  const { attackTarget } = useAttackTarget(
    troopMovementForm.form.watch('target.tileId'),
  );

  return {
    ...troopMovementForm,
    attackTarget,
    disabledUnitTiers,
    tribe,
  };
};
