import { useTranslation } from 'react-i18next';
import { LuChevronDown } from 'react-icons/lu';
import { Outlet, useLocation } from 'react-router';
import { WikiNavigation } from 'app/(public)/(wiki)/components/wiki-navigation';
import { WikiTableOfContents } from 'app/(public)/(wiki)/components/wiki-table-of-contents';
import { Tooltip } from 'app/components/tooltip';
import { loadAssetTranslations } from 'app/localization/loaders/assets';

// Articles are pre-rendered, so names have to be known before the first render.
await loadAssetTranslations('en-US');

const WikiLayout = () => {
  const { t } = useTranslation('public');
  const { pathname } = useLocation();

  return (
    <div className="mx-auto grid w-full max-w-7xl gap-4 px-2 lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-8 xl:grid-cols-[14rem_minmax(0,1fr)_14rem]">
      <aside>
        <details
          // Closes the menu once a page is picked
          key={pathname}
          className="group rounded-md border border-border bg-card lg:hidden"
        >
          <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-2 font-medium">
            {t('Browse the wiki')}
            <LuChevronDown
              aria-hidden="true"
              className="size-4 text-muted-foreground transition-transform group-open:rotate-180"
            />
          </summary>
          <div className="border-t border-border p-3">
            <WikiNavigation />
          </div>
        </details>
        <div className="sticky top-4 hidden max-h-[calc(100dvh-2rem)] overflow-y-auto lg:block">
          <WikiNavigation />
        </div>
      </aside>
      <main className="min-w-0">
        <Outlet />
      </main>
      <aside className="hidden xl:block">
        <div className="sticky top-4 max-h-[calc(100dvh-2rem)] overflow-y-auto">
          <WikiTableOfContents />
        </div>
      </aside>
      <Tooltip
        id="general-tooltip"
        className="text-xs!"
      />
    </div>
  );
};

export default WikiLayout;
