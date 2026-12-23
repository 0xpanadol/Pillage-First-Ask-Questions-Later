type WikiTopic = {
  slug: string;
  title: string;
  summary: string;
};

type WikiTopicGroup = {
  title: string;
  topics: readonly WikiTopic[];
};

// Topics are listed in the order in which they'd be explained to a new player.
export const wikiTopicGroups = [
  {
    title: 'Getting started',
    topics: [
      {
        slug: 'introduction',
        title: 'Introduction',
        summary:
          'What Pillage First! is, what you are aiming for and how a game world unfolds.',
      },
      {
        slug: 'first-steps',
        title: 'First steps',
        summary:
          'What to do in your starting village, from the first field to your second village.',
      },
      {
        slug: 'game-worlds',
        title: 'Game worlds',
        summary:
          'Settings of a game world, and how to pause, back up, move and share it.',
      },
    ],
  },
  {
    title: 'The world',
    topics: [
      {
        slug: 'map',
        title: 'Map',
        summary: 'Free tiles, oases, their animals and the bonuses they give.',
      },
      {
        slug: 'tribes',
        title: 'Tribes',
        summary:
          'What sets the five playable tribes apart, and which one fits your style.',
      },
      {
        slug: 'factions',
        title: 'Factions and reputation',
        summary:
          'How other players see you, and when they attack, help or trade with you.',
      },
    ],
  },
  {
    title: 'Economy',
    topics: [
      {
        slug: 'resources',
        title: 'Resources',
        summary:
          'How to produce, store and protect wood, clay, iron and wheat.',
      },
      {
        slug: 'villages',
        title: 'Villages',
        summary:
          'Construction, culture points, celebrations and founding new villages.',
      },
      {
        slug: 'trade',
        title: 'Trade',
        summary:
          'Merchants, trade routes, gifts and trade offers of other players.',
      },
      {
        slug: 'quests',
        title: 'Quests',
        summary: 'Goals to work towards, and everything you get for them.',
      },
    ],
  },
  {
    title: 'Buildings and troops',
    topics: [
      {
        slug: 'buildings',
        title: 'Buildings',
        summary:
          'Costs, durations, requirements and benefits of every building at every level.',
      },
      {
        slug: 'troops',
        title: 'Troops',
        summary:
          'Attributes, costs, research and upgrades of every unit in the game.',
      },
    ],
  },
  {
    title: 'War',
    topics: [
      {
        slug: 'combat',
        title: 'Combat',
        summary:
          'Raids, attacks, scouting, walls, siege weapons, traps and wounded troops.',
      },
      {
        slug: 'conquest',
        title: 'Conquest',
        summary: 'Taking over villages and oases, and keeping hold of yours.',
      },
      {
        slug: 'reports',
        title: 'Reports',
        summary: 'What every report tells you, and how to keep them in order.',
      },
    ],
  },
  {
    title: 'Hero',
    topics: [
      {
        slug: 'hero',
        title: 'Hero',
        summary:
          'Attributes, health, experience, revival and adventures of your hero.',
      },
      {
        slug: 'items',
        title: 'Items',
        summary:
          'Equipment, consumables, artifacts, and where all of them come from.',
      },
    ],
  },
] as const satisfies readonly WikiTopicGroup[];

type WikiTopicDefinition = (typeof wikiTopicGroups)[number]['topics'][number];

export type WikiTopicSlug = WikiTopicDefinition['slug'];

export const wikiTopics: readonly WikiTopicDefinition[] =
  wikiTopicGroups.flatMap<WikiTopicDefinition>(({ topics }) => topics);
