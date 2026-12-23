import { WikiTopic } from 'app/(public)/(wiki)/components/wiki-topic';
import CombatMdx from './mdx/combat.mdx';

const WikiCombatPage = () => {
  return (
    <WikiTopic slug="combat">
      <CombatMdx />
    </WikiTopic>
  );
};

export default WikiCombatPage;
