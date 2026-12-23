import { WikiTopic } from 'app/(public)/(wiki)/components/wiki-topic';
import VillagesMdx from './mdx/villages.mdx';

const WikiVillagesPage = () => {
  return (
    <WikiTopic slug="villages">
      <VillagesMdx />
    </WikiTopic>
  );
};

export default WikiVillagesPage;
