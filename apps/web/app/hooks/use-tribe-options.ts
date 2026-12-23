import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import type { PlayableTribe } from '@pillage-first/types/models/tribe';

type TribeOption = {
  value: PlayableTribe;
  label: string;
  description: string;
};

export const useTribeOptions = (): TribeOption[] => {
  const { t } = useTranslation();

  return useMemo(
    () => [
      {
        value: 'gauls',
        label: t('Gauls'),
        description: t(
          'Hard to raid, easy to defend and faster than everyone else. The best choice for your first game world.',
        ),
      },
      {
        value: 'romans',
        label: t('Romans'),
        description: t(
          'They can work on a resource field and a building at the same time. Their troops are strong, but expensive.',
        ),
      },
      {
        value: 'teutons',
        label: t('Teutons'),
        description: t(
          'Born raiders. Their troops are cheap and carry a lot, but defending is what they struggle with.',
        ),
      },
      {
        value: 'egyptians',
        label: t('Egyptians'),
        description: t(
          'The best economy of all tribes and troops that excel at defending. Attacks need a lot of patience.',
        ),
      },
      {
        value: 'huns',
        label: t('Huns'),
        description: t(
          'Their cavalry strikes hard and fast, and their empire grows quickly. They have little to fall back on once they are attacked.',
        ),
      },
      {
        value: 'spartans',
        label: t('Spartans'),
        description: t(
          'A small army of the very best. Their troops are expensive and take long to train, but many of the fallen can be healed.',
        ),
      },
    ],
    [t],
  );
};
