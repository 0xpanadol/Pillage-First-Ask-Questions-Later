import { clsx } from 'clsx';
import type { PropsWithChildren } from 'react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { NavLink } from 'react-router';
import { wikiTopicGroups } from 'app/(public)/(wiki)/constants/wiki-topics';
import { useWikiSearch } from 'app/(public)/(wiki)/hooks/use-wiki-search';
import { Text } from 'app/components/text';
import { Input } from 'app/components/ui/input';

type WikiNavigationLinkProps = PropsWithChildren<{
  to: string;
  end?: boolean;
}>;

const WikiNavigationLink = ({
  children,
  ...props
}: WikiNavigationLinkProps) => {
  return (
    <li>
      <NavLink
        className={({ isActive }) =>
          clsx(
            'flex items-baseline justify-between gap-2 rounded-md px-2 py-1.5 text-sm transition-colors',
            isActive
              ? 'bg-muted text-foreground font-medium'
              : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground',
          )
        }
        {...props}
      >
        {children}
      </NavLink>
    </li>
  );
};

const WikiTopicLinks = () => {
  const { t } = useTranslation('public');

  return (
    <>
      <ul>
        <WikiNavigationLink
          to="/wiki"
          end
        >
          {t('Overview')}
        </WikiNavigationLink>
      </ul>
      {wikiTopicGroups.map(({ title, topics }) => (
        <section
          key={title}
          className="flex flex-col gap-1"
        >
          <Text
            as="h2"
            variant="muted"
            className="px-2 text-xs! font-medium uppercase"
          >
            {title}
          </Text>
          <ul className="flex flex-col">
            {topics.map((topic) => (
              <WikiNavigationLink
                key={topic.slug}
                to={`/wiki/${topic.slug}`}
              >
                {topic.title}
              </WikiNavigationLink>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
};

type WikiSearchResultsProps = {
  query: string;
};

const WikiSearchResults = ({ query }: WikiSearchResultsProps) => {
  const { t } = useTranslation('public');
  const results = useWikiSearch(query);

  if (results.length === 0) {
    return (
      <Text
        variant="muted"
        className="px-2 text-sm"
      >
        {t('Nothing matches your search.')}
      </Text>
    );
  }

  return (
    <ul className="flex flex-col">
      {results.map(({ path, title, category }) => (
        <WikiNavigationLink
          key={path}
          to={path}
        >
          {title}
          <span className="text-xs text-muted-foreground">{category}</span>
        </WikiNavigationLink>
      ))}
    </ul>
  );
};

export const WikiNavigation = () => {
  const { t } = useTranslation('public');
  const [query, setQuery] = useState<string>('');
  const isSearching = query.trim() !== '';

  return (
    <div className="flex flex-col gap-4">
      <search className="p-1">
        <Input
          type="search"
          value={query}
          onChange={({ target }) => {
            setQuery(target.value);
          }}
          placeholder={t('Search the wiki')}
          aria-label={t('Search the wiki')}
        />
      </search>
      <nav
        aria-label={t('Wiki')}
        className="flex flex-col gap-4"
      >
        {isSearching ? <WikiSearchResults query={query} /> : <WikiTopicLinks />}
      </nav>
    </div>
  );
};
