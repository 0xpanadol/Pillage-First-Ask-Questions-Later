import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router';

type Section = {
  id: string;
  title: string;
};

export const WikiTableOfContents = () => {
  const { t } = useTranslation('public');
  const { pathname } = useLocation();
  const [sections, setSections] = useState<Section[]>([]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: Every page has sections of its own
  useEffect(() => {
    const headings = document.querySelectorAll('article h2[id]');

    setSections(
      Array.from(headings, ({ id, textContent }) => ({
        id,
        title: textContent,
      })),
    );
  }, [pathname]);

  if (sections.length === 0) {
    return null;
  }

  return (
    <nav
      aria-label={t('On this page')}
      className="flex flex-col gap-2"
    >
      <span className="text-xs font-medium uppercase text-muted-foreground">
        {t('On this page')}
      </span>
      <ul className="flex flex-col gap-2 border-s border-border ps-3">
        {sections.map(({ id, title }) => (
          <li key={id}>
            <a
              href={`#${id}`}
              className="text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              {title}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
};
