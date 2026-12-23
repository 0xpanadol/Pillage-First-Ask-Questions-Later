import { useTranslation } from 'react-i18next';
import type { Server } from '@pillage-first/types/models/server';
import { speedSchema } from '@pillage-first/types/models/server';
import { WikiSelect } from 'app/(public)/(wiki)/components/wiki-select';

type ServerSpeed = Server['configuration']['speed'];

const serverSpeedOptions = speedSchema.options.map(({ value }) => ({
  value,
  label: `${value}x`,
}));

type WikiServerSpeedSelectProps = {
  serverSpeed: ServerSpeed;
  onServerSpeedChange: (serverSpeed: ServerSpeed) => void;
};

export const WikiServerSpeedSelect = ({
  serverSpeed,
  onServerSpeedChange,
}: WikiServerSpeedSelectProps) => {
  const { t } = useTranslation('public');

  return (
    <WikiSelect
      label={t('Game world speed')}
      value={serverSpeed}
      options={serverSpeedOptions}
      onValueChange={onServerSpeedChange}
    />
  );
};
