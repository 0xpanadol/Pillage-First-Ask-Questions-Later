import { WikiTopic } from 'app/(public)/(wiki)/components/wiki-topic';
import IntroductionMdx from './mdx/introduction.mdx';

const WikiIntroductionPage = () => {
  return (
    <WikiTopic slug="introduction">
      <IntroductionMdx />
    </WikiTopic>
  );
};

export default WikiIntroductionPage;
