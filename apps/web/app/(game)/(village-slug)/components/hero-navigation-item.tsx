import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';
import type { IconType } from 'react-icons';
import { FaHome } from 'react-icons/fa';
import { FaSkull } from 'react-icons/fa6';
import { HiStar } from 'react-icons/hi2';
import { MdFace } from 'react-icons/md';
import { TbGrave2, TbLock, TbShield, TbShoe } from 'react-icons/tb';
import { Link } from 'react-router';
import { silverItem } from '@pillage-first/game-assets/items';
import {
  calculateHeroAttributePoints,
  calculateHeroLevel,
} from '@pillage-first/game-assets/utils/hero';
import type { Hero } from '@pillage-first/types/models/hero';
import { formatNumber } from '@pillage-first/utils/format';
import { getOwnedHeroItemAmount } from 'app/(game)/(village-slug)/(hero)/components/utils/hero-items';
import { useHero } from 'app/(game)/(village-slug)/hooks/use-hero';
import { useHeroInventory } from 'app/(game)/(village-slug)/hooks/use-hero-inventory';
import { Icon } from 'app/components/icon';

const heroStatusIcons = {
  stationed: FaHome,
  reinforcing: TbShield,
  imprisoned: TbLock,
  travel: TbShoe,
  adventure: TbShoe,
  dead: TbGrave2,
} satisfies Record<Hero['status']['type'], IconType>;

const useHeroProgress = () => {
  const { hero, health, experience } = useHero();
  const { level, percentToNextLevel } = calculateHeroLevel(experience);

  let selectedAttributeCount = 0;

  for (const attribute of Object.values(hero.selectableAttributes)) {
    selectedAttributeCount += attribute;
  }

  return {
    health,
    level,
    percentToNextLevel,
    status: hero.status.type,
    // Every level brings attribute points for the player to spend
    isLevelUpAvailable:
      calculateHeroAttributePoints(level) > selectedAttributeCount,
  };
};

type HeroProgressBarProps = {
  percentage: number;
  barClassName: string;
  className?: string;
};

const HeroProgressBar = ({
  percentage,
  barClassName,
  className,
}: HeroProgressBarProps) => {
  return (
    <span
      className={clsx(
        'inline-flex items-center justify-center w-9 rounded-full border border-[#f1f1f1] dark:border-border',
        className,
      )}
    >
      <span className="relative inline-flex size-full bg-muted rounded-full overflow-hidden">
        <span
          className={clsx(
            'absolute inset-0 origin-left transition-transform',
            percentage === 100 ? 'rounded-full' : 'rounded-l-full',
            barClassName,
          )}
          style={{ transform: `scaleX(${percentage / 100})` }}
        />
      </span>
      <span className="absolute absolute-centering text-2xs text-foreground dark:text-shadow-lg">
        {percentage}%
      </span>
    </span>
  );
};

const getHealthBarClassName = (health: number): string => {
  if (health > 50) {
    return 'bg-green-500';
  }

  return health > 20 ? 'bg-orange-500' : 'bg-red-500';
};

type HeroProgressBarsProps = {
  health: number;
  percentToNextLevel: number;
  healthClassName: string;
  experienceClassName: string;
};

const HeroProgressBars = ({
  health,
  percentToNextLevel,
  healthClassName,
  experienceClassName,
}: HeroProgressBarsProps) => {
  return (
    <>
      <HeroProgressBar
        percentage={health}
        barClassName={getHealthBarClassName(health)}
        className={healthClassName}
      />
      <HeroProgressBar
        percentage={percentToNextLevel}
        barClassName="bg-blue-500"
        className={experienceClassName}
      />
    </>
  );
};

type HeroFaceProps = {
  isLevelUpAvailable: boolean;
  status: Hero['status']['type'];
};

// Badges are placed on the corners of the closest positioned parent
const HeroFace = ({ isLevelUpAvailable, status }: HeroFaceProps) => {
  const FaceIcon = status === 'dead' ? FaSkull : MdFace;
  const StatusIcon = heroStatusIcons[status];

  return (
    <>
      <FaceIcon className="text-2xl" />
      {isLevelUpAvailable && (
        <span className="absolute size-4 bg-background dark:bg-muted top-0 -right-1.5 rounded-full border border-[#f1f1f1] dark:border-border shadow-md inline-flex justify-center items-center">
          <HiStar className="text-yellow-300 text-sm" />
        </span>
      )}
      <span className="absolute size-4 bg-background dark:bg-muted bottom-0 -right-1.5 rounded-full border border-[#f1f1f1] dark:border-border shadow-md inline-flex justify-center items-center">
        <StatusIcon className="text-gray-500 text-xs" />
      </span>
    </>
  );
};

export const MobileHeroNavigationItem = () => {
  const { t } = useTranslation();
  const { health, isLevelUpAvailable, level, percentToNextLevel, status } =
    useHeroProgress();

  return (
    <Link
      to="hero"
      tabIndex={0}
      className="flex items-center justify-center shadow-md rounded-full p-2.5 border border-[#f1f1f1] dark:border-border relative bg-linear-to-t from-[#f2f2f2] to-[#ffffff] dark:from-muted/40 dark:to-muted/60 transition-[background-color,border-color,transform] active:scale-95"
      aria-label={t('Hero, level {{level}}', { level })}
    >
      <HeroFace
        isLevelUpAvailable={isLevelUpAvailable}
        status={status}
      />
      <HeroProgressBars
        health={health}
        healthClassName="absolute top-0 right-8 h-4 shadow-md"
        percentToNextLevel={percentToNextLevel}
        experienceClassName="absolute bottom-0 right-8 h-4 shadow-md"
      />
    </Link>
  );
};

export const DesktopHeroNavigationItem = () => {
  const { t } = useTranslation();
  const { health, isLevelUpAvailable, level, percentToNextLevel, status } =
    useHeroProgress();
  const { heroInventory } = useHeroInventory();
  const label = t('Hero, level {{level}}', { level });

  return (
    <Link
      to="hero"
      aria-label={label}
      data-tooltip-content={label}
      data-tooltip-id="general-tooltip"
      data-tooltip-delay-show={500}
      className="flex items-center gap-2.5 rounded-sm border border-[#f1f1f1] dark:border-border px-1 my-1 transition-[background-color,border-color,transform] active:scale-95"
    >
      <span className="relative inline-flex h-full items-center">
        <HeroFace
          isLevelUpAvailable={isLevelUpAvailable}
          status={status}
        />
      </span>
      <span className="flex flex-col gap-0.5">
        <HeroProgressBars
          health={health}
          healthClassName="relative h-3.5"
          percentToNextLevel={percentToNextLevel}
          experienceClassName="relative h-3.5"
        />
      </span>
      <span className="inline-flex items-center gap-1 text-sm tabular-nums">
        <Icon
          type="silver"
          className="size-4 shrink-0"
          shouldShowTooltip={false}
        />
        {formatNumber(getOwnedHeroItemAmount(heroInventory, silverItem.id))}
      </span>
    </Link>
  );
};
