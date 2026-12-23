import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';
import { LuArrowLeft, LuArrowRight } from 'react-icons/lu';
import { Link } from 'react-router';
import {
  type WikiTopicSlug,
  wikiTopics,
} from 'app/(public)/(wiki)/constants/wiki-topics';

type AdjacentTopicLinkProps = {
  topic: (typeof wikiTopics)[number];
  isNext?: boolean;
};

const AdjacentTopicLink = ({
  topic: { slug, title },
  isNext = false,
}: AdjacentTopicLinkProps) => {
  const { t } = useTranslation('public');
  const Icon = isNext ? LuArrowRight : LuArrowLeft;

  return (
    <Link
      to={`/wiki/${slug}`}
      className={clsx(
        'flex items-center gap-3 rounded-md border border-border bg-card p-3 transition-colors hover:bg-muted',
        isNext && 'flex-row-reverse text-end sm:col-start-2',
      )}
    >
      <Icon
        aria-hidden="true"
        className="size-5 shrink-0 text-muted-foreground"
      />
      <span className="flex flex-col">
        <span className="text-xs text-muted-foreground">
          {isNext ? t('Next') : t('Previous')}
        </span>
        <span className="font-medium">{title}</span>
      </span>
    </Link>
  );
};

type WikiAdjacentTopicsProps = {
  slug: WikiTopicSlug;
};

export const WikiAdjacentTopics = ({ slug }: WikiAdjacentTopicsProps) => {
  const { t } = useTranslation('public');
  const index = wikiTopics.findIndex((topic) => topic.slug === slug);
  const previousTopic = wikiTopics[index - 1];
  const nextTopic = wikiTopics[index + 1];

  return (
    <nav
      aria-label={t('Previous and next topic')}
      className="mt-4 grid gap-2 border-t border-border pt-4 sm:grid-cols-2"
    >
      {previousTopic && <AdjacentTopicLink topic={previousTopic} />}
      {nextTopic && (
        <AdjacentTopicLink
          topic={nextTopic}
          isNext
        />
      )}
    </nav>
  );
};
