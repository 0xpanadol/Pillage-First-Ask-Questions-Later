import { clsx } from 'clsx';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { BiWorld } from 'react-icons/bi';
import { CiImport } from 'react-icons/ci';
import { GrHelpBook } from 'react-icons/gr';
import { IoIosChatbubbles } from 'react-icons/io';
import { IoCreate } from 'react-icons/io5';
import { PiCloudArrowUpBold, PiHandshakeBold } from 'react-icons/pi';
import { Link } from 'react-router';
import { DiscordButton } from 'app/(public)/components/discord-button';
import { buttonVariants } from 'app/components/ui/cvas/button-cva';
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
} from 'app/components/ui/navigation-menu';

const topLevelItemClassName =
  'text-sm font-medium text-foreground/80 hover:text-foreground py-4 px-1 rounded-sm transition-colors outline-none focus-visible:ring-ring/50 focus-visible:ring-[3px]';

type DropdownLinkProps = {
  to: string;
  label: string;
  description: string;
  icon: ReactNode;
};

const DropdownLink = ({ to, label, description, icon }: DropdownLinkProps) => {
  return (
    <li>
      <NavigationMenuLink
        closeOnClick
        render={<Link to={to} />}
        className="flex items-start gap-3 px-4 py-2.5 text-sm text-foreground hover:bg-muted focus-visible:bg-muted outline-none transition-colors"
      >
        <span className="mt-0.5 text-lg text-muted-foreground">{icon}</span>
        <span className="flex flex-col">
          <span className="font-medium">{label}</span>
          <span className="text-xs text-muted-foreground mt-0.5">
            {description}
          </span>
        </span>
      </NavigationMenuLink>
    </li>
  );
};

type DropdownProps = {
  label: string;
  links: DropdownLinkProps[];
};

const Dropdown = ({ label, links }: DropdownProps) => {
  return (
    <NavigationMenuItem>
      <NavigationMenuTrigger className={topLevelItemClassName}>
        {label}
      </NavigationMenuTrigger>
      <NavigationMenuContent>
        <ul className="w-64 py-2">
          {links.map((link) => (
            <DropdownLink
              key={link.to}
              {...link}
            />
          ))}
        </ul>
      </NavigationMenuContent>
    </NavigationMenuItem>
  );
};

export const DesktopNavigation = () => {
  const { t } = useTranslation('public');

  return (
    <header className="hidden lg:flex max-w-7xl mx-auto px-4 w-[calc(100%-1rem)] bg-card items-center justify-between my-4 mb-6 border border-border rounded-md shadow-xl z-20 transition-colors">
      <div className="flex items-center gap-8">
        <Link to="/">
          <img
            alt={t('Pillage First! logo')}
            width="200"
            height="30"
            src="/pillage-first-logo-horizontal.svg"
          />
        </Link>

        <NavigationMenu>
          <NavigationMenuList className="flex items-center gap-6">
            <Dropdown
              label={t('Game')}
              links={[
                {
                  to: '/game-worlds/create',
                  label: t('Create a new game world'),
                  description: t('Create and configure a new world'),
                  icon: <IoCreate />,
                },
                {
                  to: '/game-worlds',
                  label: t('Your game worlds'),
                  description: t('Manage your existing game worlds'),
                  icon: <BiWorld />,
                },
                {
                  to: '/game-worlds/import',
                  label: t('Import game world'),
                  description: t('Import existing game world'),
                  icon: <CiImport />,
                },
              ]}
            />
            <Dropdown
              label={t('Resources')}
              links={[
                {
                  to: '/wiki',
                  label: t('Wiki'),
                  description: t('Learn about the game'),
                  icon: <GrHelpBook />,
                },
                {
                  to: '/frequently-asked-questions',
                  label: t('Frequently asked questions'),
                  description: t('Answers to common questions'),
                  icon: <IoIosChatbubbles />,
                },
                {
                  to: '/get-involved',
                  label: t('Get involved'),
                  description: t('Contribute or join the community'),
                  icon: <PiHandshakeBold />,
                },
                {
                  to: '/self-hosting',
                  label: t('Host on Netlify'),
                  description: t('Deploy your own copy of the game'),
                  icon: <PiCloudArrowUpBold />,
                },
              ]}
            />
            <NavigationMenuItem>
              <NavigationMenuLink
                render={<Link to="/latest-updates" />}
                className={clsx('inline-flex', topLevelItemClassName)}
              >
                {t('Latest updates')}
              </NavigationMenuLink>
            </NavigationMenuItem>
          </NavigationMenuList>
        </NavigationMenu>
      </div>

      <div className="flex items-center gap-2">
        <Link
          to="/game-worlds/create"
          className={buttonVariants()}
        >
          {t('Create new world')}
        </Link>
        <DiscordButton>Discord</DiscordButton>
      </div>
    </header>
  );
};
