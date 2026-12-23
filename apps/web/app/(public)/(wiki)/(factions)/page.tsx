import { WikiTopic } from 'app/(public)/(wiki)/components/wiki-topic';
import FactionsMdx from './mdx/factions.mdx';

const WikiFactionsPage = () => {
  return (
    <WikiTopic slug="factions">
      <FactionsMdx />
    </WikiTopic>
  );
};

export default WikiFactionsPage;
