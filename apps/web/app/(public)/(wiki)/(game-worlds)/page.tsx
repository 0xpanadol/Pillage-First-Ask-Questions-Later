import { WikiTopic } from 'app/(public)/(wiki)/components/wiki-topic';
import GameWorldsMdx from './mdx/game-worlds.mdx';

const WikiGameWorldsPage = () => {
  return (
    <WikiTopic slug="game-worlds">
      <GameWorldsMdx />
    </WikiTopic>
  );
};

export default WikiGameWorldsPage;
