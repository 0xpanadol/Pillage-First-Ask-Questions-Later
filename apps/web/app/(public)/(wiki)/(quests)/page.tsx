import { WikiTopic } from 'app/(public)/(wiki)/components/wiki-topic';
import QuestsMdx from './mdx/quests.mdx';

const WikiQuestsPage = () => {
  return (
    <WikiTopic slug="quests">
      <QuestsMdx />
    </WikiTopic>
  );
};

export default WikiQuestsPage;
