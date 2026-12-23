import type { PropsWithChildren } from 'react';
import { useTranslation } from 'react-i18next';
import { WikiAdjacentTopics } from 'app/(public)/(wiki)/components/wiki-adjacent-topics';
import { WikiMdxProvider } from 'app/(public)/(wiki)/components/wiki-mdx-provider';
import { WikiPage } from 'app/(public)/(wiki)/components/wiki-page';
import {
  type WikiTopicSlug,
  wikiTopics,
} from 'app/(public)/(wiki)/constants/wiki-topics';
import { Text } from 'app/components/text';

type WikiTopicProps = PropsWithChildren<{
  slug: WikiTopicSlug;
}>;

export const WikiTopic = ({ slug, children }: WikiTopicProps) => {
  const { t } = useTranslation('public');
  const { title, summary } = wikiTopics.find((topic) => topic.slug === slug)!;

  return (
    <WikiPage
      title={title}
      description={summary}
      parents={[{ title: t('Wiki'), to: '/wiki' }]}
    >
      <Text
        variant="muted"
        className="text-lg"
      >
        {summary}
      </Text>
      <WikiMdxProvider>{children}</WikiMdxProvider>
      <WikiAdjacentTopics slug={slug} />
    </WikiPage>
  );
};
