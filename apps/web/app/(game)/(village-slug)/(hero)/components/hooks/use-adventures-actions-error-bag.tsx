import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { HeroMovementStatus } from 'app/(game)/(village-slug)/(hero)/components/hero-movement-status';
import { useCurrentVillage } from 'app/(game)/(village-slug)/hooks/current-village/use-current-village';
import { useRallyPoint } from 'app/(game)/(village-slug)/hooks/current-village/use-rally-point';
import { useHero } from 'app/(game)/(village-slug)/hooks/use-hero';
import { useHeroAdventures } from 'app/(game)/(village-slug)/hooks/use-hero-adventures';

export const useAdventuresActionsErrorBag = () => {
  const { t } = useTranslation();
  const { available } = useHeroAdventures();
  const { hero, isHeroAlive, isHeroUnreachable } = useHero();
  const { currentVillage } = useCurrentVillage();
  const rallyPoint = useRallyPoint();

  const errorBag: ReactNode[] = [];

  if (isHeroUnreachable) {
    errorBag.push(<HeroMovementStatus key="hero-movement" />);
  }

  if (available === 0) {
    errorBag.push(t('You have no available adventure points.'));
  }

  if (!isHeroAlive) {
    errorBag.push(
      t(
        'Your hero is dead. You need to revive your hero before beginning an adventure.',
      ),
    );
  }

  if (
    hero.status.type === 'reinforcing' ||
    (hero.status.type === 'stationed' &&
      (hero.status.tileId !== currentVillage.tileId ||
        hero.villageId !== currentVillage.id))
  ) {
    errorBag.push(
      t('Hero must be positioned in its home village to start adventures'),
    );
  }

  if (hero.villageId === currentVillage.id && !rallyPoint) {
    errorBag.push(
      t('You need a Rally Point before your hero can go on an adventure.'),
    );
  }

  return {
    errorBag,
  };
};
