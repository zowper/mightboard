export type CrossCluesGridSize = 3 | 4 | 5;

export interface CrossCluesModeConfig {
  size: CrossCluesGridSize;
  name: string;
  label: string;
  timerSeconds: number;
  totalCells: number;
  thresholds: {
    average: number;
    good: number;
    awesome: number;
  };
}

export const CROSS_CLUES_MODES: Record<CrossCluesGridSize, CrossCluesModeConfig> = {
  3: {
    size: 3,
    name: 'Express',
    label: '3×3 Express',
    timerSeconds: 300,
    totalCells: 9,
    thresholds: { average: 4, good: 6, awesome: 8 },
  },
  4: {
    size: 4,
    name: 'Classic',
    label: '4×4 Classic',
    timerSeconds: 300,
    totalCells: 16,
    thresholds: { average: 8, good: 12, awesome: 15 },
  },
  5: {
    size: 5,
    name: 'Expert',
    label: '5×5 Expert',
    timerSeconds: 600,
    totalCells: 25,
    thresholds: { average: 12, good: 17, awesome: 23 },
  },
};

export interface CrossCluesRank {
  tier: 'Failed' | 'Average' | 'Good' | 'Awesome';
  headline: string;
  description: string;
  badgeBg: string;
  badgeText: string;
  borderHex: string;
}

export function getCrossCluesRank(size: CrossCluesGridSize, solved: number): CrossCluesRank {
  const { thresholds } = CROSS_CLUES_MODES[size];
  if (solved >= thresholds.awesome) {
    return {
      tier: 'Awesome',
      headline: 'Awesome Mind-Sync!',
      description: 'Master-level word fusion across the whole grid.',
      badgeBg: '#ECFDF5',
      badgeText: '#065F46',
      borderHex: '#A7F3D0',
    };
  }
  if (solved >= thresholds.good) {
    return {
      tier: 'Good',
      headline: 'Good Teamwork!',
      description: 'Clever intersections and sharp table reads.',
      badgeBg: '#EFF6FF',
      badgeText: '#1E40AF',
      borderHex: '#BFDBFE',
    };
  }
  if (solved >= thresholds.average) {
    return {
      tier: 'Average',
      headline: 'Average Score',
      description: 'Solid warm-up — shuffle a new grid and beat it!',
      badgeBg: '#FFFBEB',
      badgeText: '#92400E',
      borderHex: '#FDE68A',
    };
  }
  return {
    tier: 'Failed',
    headline: 'Keep Practicing!',
    description: 'Tough board! Try bolder bridges on the next grid.',
    badgeBg: '#FFF1F2',
    badgeText: '#9F1239',
    borderHex: '#FECDD3',
  };
}

/**
 * 264 evocative, concrete, association-rich Code Words for Cross Clues.
 * Carefully curated with zero duplicates so any two words spark creative one-word bridges.
 */
export const CROSS_CLUES_WORDS: string[] = [
  'Bear', 'Doctor', 'Volcano', 'Pirate', 'Circus', 'Astronaut', 'Honey', 'Submarine',
  'Tangerine', 'Lighthouse', 'Telescope', 'Flamingo', 'Castle', 'Diamond', 'Guitar', 'Glacier',
  'Detective', 'Rainbow', 'Cactus', 'Compass', 'Mermaid', 'Thunder', 'Pancake', 'Pyramid',
  'Museum', 'Ninja', 'Balloon', 'Anchor', 'Walnut', 'Chocolate', 'Jungle', 'Rocket',
  'Penguin', 'Library', 'Shadow', 'Crown', 'Carnival', 'Robot', 'Breeze', 'Treasure',
  'Dragon', 'Coffee', 'Safari', 'Mirror', 'Subway', 'Comet', 'Parrot', 'Lantern',
  'Chef', 'Island', 'Fossil', 'Violin', 'Snowman', 'Tornado', 'Knight', 'Popcorn',
  'Theater', 'Dolphin', 'Hammer', 'Phoenix', 'Garden', 'Magnet', 'Cowboy', 'Umbrella',
  'Volleyball', 'Canyon', 'Sushi', 'Clock', 'Glove', 'Bridge', 'Orchestra', 'Squirrel',
  'Candle', 'Helicopter', 'Trophy', 'Waterfall', 'Muffin', 'Pretzel', 'Galaxy', 'Sheriff',
  'Origami', 'Whale', 'Bunker', 'Lemon', 'Acrobat', 'Train', 'Puddle', 'Jester',
  'Coral', 'Bakery', 'Laser', 'Owl', 'Hammock', 'Scorpion', 'Passport', 'Fireworks',
  'Monarch', 'Cheese', 'Shipwreck', 'Pianist', 'Zeppelin', 'Kangaroo', 'Cabin', 'Emerald',
  'Pilot', 'Noodle', 'Oasis', 'Mask', 'Cheetah', 'Suitcase', 'Meteor', 'Swamp',
  'Painter', 'Cinnamon', 'Suburb', 'Trampoline', 'Viking', 'Peacock', 'Battery', 'Meadow',
  'Captain', 'Donut', 'Cave', 'Tuxedo', 'Octopus', 'Tractor', 'Eclipse', 'Rodeo',
  'Tailor', 'Mango', 'Harbor', 'Boomerang', 'Architect', 'Fox', 'Sundial', 'Waffle',
  'Gladiator', 'Acorn', 'Stadium', 'Whistle', 'Marshmallow', 'Lobster', 'Skyscraper', 'Bonsai',
  'Surgeon', 'Berry', 'Desert', 'Kite', 'Samurai', 'Hedgehog', 'Viaduct', 'Velvet',
  'Magician', 'Avocado', 'Airport', 'Keyhole', 'Centaur', 'Zebra', 'Attic', 'Marble',
  'Lifeguard', 'Pickle', 'Glade', 'Siren', 'Gondola', 'Giraffe', 'Greenhouse', 'Sapphire',
  'Librarian', 'Biscuit', 'Summit', 'Hourglass', 'Outlaw', 'Koala', 'Ferry', 'Mosaic',
  'Barista', 'Pumpkin', 'Lagoon', 'Pendulum', 'Yogurt', 'Walrus', 'Arcade', 'Tapestry',
  'Plumber', 'Truffle', 'Tundra', 'Bell', 'Sphinx', 'Raccoon', 'Vineyard', 'Ribbon',
  'Butcher', 'Caramel', 'Reef', 'Saddle', 'Pegasus', 'Otter', 'Aquarium', 'Confetti',
  'Jockey', 'Coconut', 'Geyser', 'Tuba', 'Kayak', 'Toucan', 'Observatory', 'Chalk',
  'Sailor', 'Mustard', 'Orchard', 'Scarf', 'Gazelle', 'Bison', 'Cathedral', 'Domino',
  'Clown', 'Ginger', 'Prairie', 'Pinwheel', 'Griffin', 'Gecko', 'Planetarium', 'Locket',
  'Dentist', 'Almond', 'Cliff', 'Trombone', 'Tulip', 'Llama', 'Marina', 'Crayon',
  'Firefighter', 'Olive', 'Fjord', 'Loom', 'Genie', 'Meerkat', 'Boardwalk', 'Quilt',
  'Judge', 'Basil', 'Crater', 'Banjo', 'Elf', 'Sloth', 'Monastery', 'Stethoscope',
  'Farmer', 'Chili', 'Savanna', 'Kaleidoscope', 'Carousel', 'Porcupine', 'Labyrinth', 'Feather',
  'Barber', 'Maple', 'Estuary', 'Metronome', 'Valkyrie', 'Badger', 'Bazaar', 'Snowglobe',
];
