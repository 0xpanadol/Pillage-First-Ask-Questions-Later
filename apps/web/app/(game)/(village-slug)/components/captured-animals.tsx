import type { z } from 'zod';
import type { battleCapturedAnimalSchema } from '@pillage-first/types/models/battle';
import { formatNumber } from '@pillage-first/utils/format';
import { Icon } from 'app/components/icon';
import { unitIdToUnitIconMapper } from 'app/components/icons/icons';

type CapturedAnimalsProps = {
  animals: z.infer<typeof battleCapturedAnimalSchema>[];
};

export const CapturedAnimals = ({ animals }: CapturedAnimalsProps) => {
  return (
    <ul className="flex flex-wrap items-center gap-2">
      {animals.map(({ unitId, amount }) => (
        <li
          key={unitId}
          className="inline-flex items-center gap-1"
        >
          <Icon
            type={unitIdToUnitIconMapper(unitId)}
            className="size-5"
          />
          {formatNumber(amount)}
        </li>
      ))}
    </ul>
  );
};
