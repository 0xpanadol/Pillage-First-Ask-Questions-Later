import { WikiTopic } from 'app/(public)/(wiki)/components/wiki-topic';
import HeroMdx from './mdx/hero.mdx';

const WikiHeroPage = () => {
  return (
    <WikiTopic slug="hero">
      <HeroMdx />
    </WikiTopic>
  );
};

export default WikiHeroPage;
