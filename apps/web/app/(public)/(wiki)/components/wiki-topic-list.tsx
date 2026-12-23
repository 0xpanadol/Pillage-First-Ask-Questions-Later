import { Link } from 'react-router';
import { wikiTopicGroups } from 'app/(public)/(wiki)/constants/wiki-topics';
import { Text } from 'app/components/text';

export const WikiTopicList = () => {
  return wikiTopicGroups.map(({ title, topics }) => (
    <section
      key={title}
      className="flex flex-col gap-2"
    >
      <Text as="h2">{title}</Text>
      <ul className="grid gap-2 sm:grid-cols-2">
        {topics.map((topic) => (
          <li key={topic.slug}>
            <Link
              to={`/wiki/${topic.slug}`}
              className="flex h-full flex-col gap-1 rounded-md border border-border bg-card p-3 transition-colors hover:bg-muted"
            >
              <span className="font-medium">{topic.title}</span>
              <span className="text-sm text-muted-foreground">
                {topic.summary}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  ));
};
