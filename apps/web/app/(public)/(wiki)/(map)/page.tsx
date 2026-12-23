import { WikiTopic } from 'app/(public)/(wiki)/components/wiki-topic';
import MapMdx from './mdx/map.mdx';

const WikiMapPage = () => {
  return (
    <WikiTopic slug="map">
      <MapMdx />
    </WikiTopic>
  );
};

export default WikiMapPage;
