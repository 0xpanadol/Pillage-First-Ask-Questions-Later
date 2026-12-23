import { WikiTopic } from 'app/(public)/(wiki)/components/wiki-topic';
import BuildingsMdx from './mdx/buildings.mdx';

const WikiBuildingsPage = () => {
  return (
    <WikiTopic slug="buildings">
      <BuildingsMdx />
    </WikiTopic>
  );
};

export default WikiBuildingsPage;
