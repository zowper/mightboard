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
 * 280 vivid, concrete, concise (<= 9 chars) Code Words for Cross Clues.
 * Zero duplicates, zero obscure jargon — every random pair across a 5×5 grid
 * sparks clever, creative 1-word bridges and renders cleanly on mobile headers.
 */
export const CROSS_CLUES_WORDS: string[] = [
  // Animals & Creatures (48)
  'Bear', 'Penguin', 'Dolphin', 'Dragon', 'Parrot', 'Phoenix', 'Squirrel', 'Whale',
  'Owl', 'Scorpion', 'Kangaroo', 'Cheetah', 'Peacock', 'Octopus', 'Fox', 'Lobster',
  'Hedgehog', 'Zebra', 'Giraffe', 'Koala', 'Walrus', 'Raccoon', 'Otter', 'Toucan',
  'Bison', 'Gecko', 'Llama', 'Meerkat', 'Sloth', 'Badger', 'Tiger', 'Lion',
  'Wolf', 'Shark', 'Eagle', 'Frog', 'Snake', 'Turtle', 'Spider', 'Bee',
  'Horse', 'Camel', 'Panda', 'Monkey', 'Swan', 'Flamingo', 'Gazelle', 'Pegasus',

  // People, Roles & Myth (40)
  'Doctor', 'Pirate', 'Astronaut', 'Detective', 'Ninja', 'Chef', 'Knight', 'Cowboy',
  'Sheriff', 'Acrobat', 'Jester', 'Pilot', 'Painter', 'Viking', 'Captain', 'Tailor',
  'Surgeon', 'Magician', 'Outlaw', 'Barista', 'Plumber', 'Butcher', 'Jockey', 'Sailor',
  'Clown', 'Dentist', 'Judge', 'Farmer', 'Barber', 'Wizard', 'Vampire', 'Ghost',
  'Alien', 'King', 'Queen', 'Witch', 'Giant', 'Mermaid', 'Genie', 'Samurai',

  // Food & Drink (44)
  'Honey', 'Chocolate', 'Coffee', 'Pancake', 'Popcorn', 'Sushi', 'Muffin', 'Pretzel',
  'Lemon', 'Cheese', 'Noodle', 'Cinnamon', 'Donut', 'Mango', 'Waffle', 'Berry',
  'Avocado', 'Pickle', 'Biscuit', 'Pumpkin', 'Yogurt', 'Truffle', 'Caramel', 'Coconut',
  'Mustard', 'Ginger', 'Almond', 'Olive', 'Basil', 'Chili', 'Maple', 'Pizza',
  'Taco', 'Cake', 'Bread', 'Butter', 'Sugar', 'Pepper', 'Apple', 'Cherry',
  'Banana', 'Peach', 'Grape', 'Walnut',

  // Places & Landmarks (44)
  'Circus', 'Castle', 'Pyramid', 'Museum', 'Library', 'Carnival', 'Safari', 'Subway',
  'Island', 'Theater', 'Garden', 'Canyon', 'Bakery', 'Cabin', 'Oasis', 'Swamp',
  'Meadow', 'Cave', 'Harbor', 'Stadium', 'Desert', 'Airport', 'Attic', 'Ferry',
  'Arcade', 'Tundra', 'Vineyard', 'Aquarium', 'Orchard', 'Prairie', 'Cathedral', 'Marina',
  'Bazaar', 'Jungle', 'Volcano', 'Glacier', 'Waterfall', 'Bridge', 'Tower', 'Temple',
  'Palace', 'Prison', 'School', 'Hospital',

  // Nature, Weather & Space (32)
  'Rainbow', 'Cactus', 'Thunder', 'Rocket', 'Shadow', 'Breeze', 'Comet', 'Fossil',
  'Tornado', 'Galaxy', 'Puddle', 'Coral', 'Meteor', 'Eclipse', 'Acorn', 'Bonsai',
  'Summit', 'Lagoon', 'Reef', 'Geyser', 'Cliff', 'Tulip', 'Fjord', 'Crater',
  'Savanna', 'Ocean', 'Moon', 'Star', 'Storm', 'Forest', 'River', 'Beach',

  // Objects, Music & Instruments (44)
  'Submarine', 'Telescope', 'Diamond', 'Guitar', 'Compass', 'Balloon', 'Anchor', 'Crown',
  'Robot', 'Treasure', 'Mirror', 'Lantern', 'Violin', 'Snowman', 'Hammer', 'Magnet',
  'Umbrella', 'Clock', 'Glove', 'Candle', 'Trophy', 'Origami', 'Train', 'Laser',
  'Hammock', 'Passport', 'Fireworks', 'Mask', 'Suitcase', 'Battery', 'Tuxedo', 'Tractor',
  'Boomerang', 'Sundial', 'Whistle', 'Kite', 'Velvet', 'Marble', 'Siren', 'Gondola',
  'Hourglass', 'Pendulum', 'Bell', 'Saddle',

  // Culture, Games & Craft (28)
  'Tuba', 'Kayak', 'Chalk', 'Scarf', 'Domino', 'Pinwheel', 'Locket', 'Trombone',
  'Crayon', 'Quilt', 'Banjo', 'Carousel', 'Labyrinth', 'Feather', 'Rodeo', 'Mosaic',
  'Tapestry', 'Ribbon', 'Confetti', 'Piano', 'Trumpet', 'Sword', 'Shield', 'Camera',
  'Chess', 'Soccer', 'Wedding', 'Parade',
];
