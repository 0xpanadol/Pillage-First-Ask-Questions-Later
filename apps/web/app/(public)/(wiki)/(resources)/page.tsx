import { WikiTopic } from 'app/(public)/(wiki)/components/wiki-topic';
import ResourcesMdx from './mdx/resources.mdx';

const WikiResourcesPage = () => {
  return (
    <WikiTopic slug="resources">
      <ResourcesMdx />
    </WikiTopic>
  );
};

export default WikiResourcesPage;
