import { WikiTopic } from 'app/(public)/(wiki)/components/wiki-topic';
import FirstStepsMdx from './mdx/first-steps.mdx';

const WikiFirstStepsPage = () => {
  return (
    <WikiTopic slug="first-steps">
      <FirstStepsMdx />
    </WikiTopic>
  );
};

export default WikiFirstStepsPage;
