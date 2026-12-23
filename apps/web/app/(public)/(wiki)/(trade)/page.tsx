import { WikiTopic } from 'app/(public)/(wiki)/components/wiki-topic';
import TradeMdx from './mdx/trade.mdx';

const WikiTradePage = () => {
  return (
    <WikiTopic slug="trade">
      <TradeMdx />
    </WikiTopic>
  );
};

export default WikiTradePage;
