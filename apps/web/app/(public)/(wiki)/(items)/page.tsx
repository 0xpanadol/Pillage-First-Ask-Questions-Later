import { WikiTopic } from 'app/(public)/(wiki)/components/wiki-topic';
import ItemsMdx from './mdx/items.mdx';

const WikiItemsPage = () => {
  return (
    <WikiTopic slug="items">
      <ItemsMdx />
    </WikiTopic>
  );
};

export default WikiItemsPage;
