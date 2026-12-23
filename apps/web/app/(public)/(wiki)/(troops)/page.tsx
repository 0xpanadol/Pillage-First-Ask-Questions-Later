import { WikiTopic } from 'app/(public)/(wiki)/components/wiki-topic';
import TroopsMdx from './mdx/troops.mdx';

const WikiTroopsPage = () => {
  return (
    <WikiTopic slug="troops">
      <TroopsMdx />
    </WikiTopic>
  );
};

export default WikiTroopsPage;
