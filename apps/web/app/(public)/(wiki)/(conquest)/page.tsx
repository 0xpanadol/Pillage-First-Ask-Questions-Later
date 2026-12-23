import { WikiTopic } from 'app/(public)/(wiki)/components/wiki-topic';
import ConquestMdx from './mdx/conquest.mdx';

const WikiConquestPage = () => {
  return (
    <WikiTopic slug="conquest">
      <ConquestMdx />
    </WikiTopic>
  );
};

export default WikiConquestPage;
