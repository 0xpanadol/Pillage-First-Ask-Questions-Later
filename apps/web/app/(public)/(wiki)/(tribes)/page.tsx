import { WikiTopic } from 'app/(public)/(wiki)/components/wiki-topic';
import TribesMdx from './mdx/tribes.mdx';

const WikiTribesPage = () => {
  return (
    <WikiTopic slug="tribes">
      <TribesMdx />
    </WikiTopic>
  );
};

export default WikiTribesPage;
