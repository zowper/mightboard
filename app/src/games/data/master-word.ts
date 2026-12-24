export type MasterWordTier = 'Easy' | 'Medium' | 'Hard';

export interface MasterWordEntry {
  id: string;
  word: string;
  hint: string;
  tier: MasterWordTier;
}

export interface MasterWordRank {
  title: string;
  subtitle: string;
  badgeBg: string;
  badgeText: string;
  borderHex: string;
}

export function getMasterWordRank(roundSolved: number): MasterWordRank {
  if (roundSolved <= 4) {
    return {
      title: 'Master Fox',
      subtitle: `Solved in Round ${roundSolved}! Razor-sharp deduction.`,
      badgeBg: '#ECFDF5',
      badgeText: '#065F46',
      borderHex: '#A7F3D0',
    };
  }
  if (roundSolved <= 6) {
    return {
      title: 'Bloodhound',
      subtitle: `Solved in Round ${roundSolved}! Relentless clue tracking.`,
      badgeBg: '#EFF6FF',
      badgeText: '#1E40AF',
      borderHex: '#BFDBFE',
    };
  }
  return {
    title: 'Eagle Eye',
    subtitle: 'Clutch Round 7 finish! Right at the buzzer!',
    badgeBg: '#FFFBEB',
    badgeText: '#92400E',
    borderHex: '#FDE68A',
  };
}

/**
 * 135 curated Master Word entries across Easy (45), Medium (45), and Hard (45).
 * Every entry has a clean official-style Category Hint and zero duplicate target words.
 */
const RAW_ENTRIES: Array<{ tier: MasterWordTier; hint: string; word: string }> = [
  // EASY (45)
  { tier: 'Easy', hint: 'Animal', word: 'Elephant' },
  { tier: 'Easy', hint: 'Animal', word: 'Penguin' },
  { tier: 'Easy', hint: 'Animal', word: 'Giraffe' },
  { tier: 'Easy', hint: 'Animal', word: 'Dolphin' },
  { tier: 'Easy', hint: 'Animal', word: 'Kangaroo' },
  { tier: 'Easy', hint: 'Animal', word: 'Butterfly' },
  { tier: 'Easy', hint: 'Animal', word: 'Octopus' },
  { tier: 'Easy', hint: 'Animal', word: 'Tiger' },
  { tier: 'Easy', hint: 'Food', word: 'Pizza' },
  { tier: 'Easy', hint: 'Food', word: 'Popcorn' },
  { tier: 'Easy', hint: 'Food', word: 'Pancake' },
  { tier: 'Easy', hint: 'Food', word: 'Ice Cream' },
  { tier: 'Easy', hint: 'Food', word: 'Watermelon' },
  { tier: 'Easy', hint: 'Food', word: 'Spaghetti' },
  { tier: 'Easy', hint: 'Food', word: 'Chocolate' },
  { tier: 'Easy', hint: 'Food', word: 'Sandwich' },
  { tier: 'Easy', hint: 'Object', word: 'Umbrella' },
  { tier: 'Easy', hint: 'Object', word: 'Backpack' },
  { tier: 'Easy', hint: 'Object', word: 'Toothbrush' },
  { tier: 'Easy', hint: 'Object', word: 'Flashlight' },
  { tier: 'Easy', hint: 'Object', word: 'Pillow' },
  { tier: 'Easy', hint: 'Object', word: 'Scissors' },
  { tier: 'Easy', hint: 'Object', word: 'Mirror' },
  { tier: 'Easy', hint: 'Object', word: 'Sunglasses' },
  { tier: 'Easy', hint: 'Place', word: 'Beach' },
  { tier: 'Easy', hint: 'Place', word: 'Library' },
  { tier: 'Easy', hint: 'Place', word: 'Airport' },
  { tier: 'Easy', hint: 'Place', word: 'Hospital' },
  { tier: 'Easy', hint: 'Place', word: 'Castle' },
  { tier: 'Easy', hint: 'Place', word: 'Bakery' },
  { tier: 'Easy', hint: 'Place', word: 'Circus' },
  { tier: 'Easy', hint: 'Vehicle', word: 'Bicycle' },
  { tier: 'Easy', hint: 'Vehicle', word: 'Submarine' },
  { tier: 'Easy', hint: 'Vehicle', word: 'Helicopter' },
  { tier: 'Easy', hint: 'Vehicle', word: 'Rocket' },
  { tier: 'Easy', hint: 'Vehicle', word: 'Ambulance' },
  { tier: 'Easy', hint: 'Nature', word: 'Rainbow' },
  { tier: 'Easy', hint: 'Nature', word: 'Volcano' },
  { tier: 'Easy', hint: 'Nature', word: 'Waterfall' },
  { tier: 'Easy', hint: 'Nature', word: 'Cactus' },
  { tier: 'Easy', hint: 'Music', word: 'Guitar' },
  { tier: 'Easy', hint: 'Music', word: 'Piano' },
  { tier: 'Easy', hint: 'Sport', word: 'Basketball' },
  { tier: 'Easy', hint: 'Sport', word: 'Bowling' },
  { tier: 'Easy', hint: 'Profession', word: 'Firefighter' },

  // MEDIUM (45)
  { tier: 'Medium', hint: 'Animal', word: 'Chameleon' },
  { tier: 'Medium', hint: 'Animal', word: 'Platypus' },
  { tier: 'Medium', hint: 'Animal', word: 'Flamingo' },
  { tier: 'Medium', hint: 'Animal', word: 'Hedgehog' },
  { tier: 'Medium', hint: 'Animal', word: 'Narwhal' },
  { tier: 'Medium', hint: 'Animal', word: 'Armadillo' },
  { tier: 'Medium', hint: 'Animal', word: 'Meerkat' },
  { tier: 'Medium', hint: 'Animal', word: 'Firefly' },
  { tier: 'Medium', hint: 'Food', word: 'Croissant' },
  { tier: 'Medium', hint: 'Food', word: 'Guacamole' },
  { tier: 'Medium', hint: 'Food', word: 'Sushi' },
  { tier: 'Medium', hint: 'Food', word: 'Pretzel' },
  { tier: 'Medium', hint: 'Food', word: 'Cinnamon' },
  { tier: 'Medium', hint: 'Food', word: 'Fondue' },
  { tier: 'Medium', hint: 'Food', word: 'Tiramisu' },
  { tier: 'Medium', hint: 'Object', word: 'Compass' },
  { tier: 'Medium', hint: 'Object', word: 'Hourglass' },
  { tier: 'Medium', hint: 'Object', word: 'Telescope' },
  { tier: 'Medium', hint: 'Object', word: 'Boomerang' },
  { tier: 'Medium', hint: 'Object', word: 'Hammock' },
  { tier: 'Medium', hint: 'Object', word: 'Kaleidoscope' },
  { tier: 'Medium', hint: 'Object', word: 'Stethoscope' },
  { tier: 'Medium', hint: 'Object', word: 'Typewriter' },
  { tier: 'Medium', hint: 'Object', word: 'Chandelier' },
  { tier: 'Medium', hint: 'Place', word: 'Lighthouse' },
  { tier: 'Medium', hint: 'Place', word: 'Greenhouse' },
  { tier: 'Medium', hint: 'Place', word: 'Observatory' },
  { tier: 'Medium', hint: 'Place', word: 'Vineyard' },
  { tier: 'Medium', hint: 'Place', word: 'Labyrinth' },
  { tier: 'Medium', hint: 'Place', word: 'Aquarium' },
  { tier: 'Medium', hint: 'Nature', word: 'Glacier' },
  { tier: 'Medium', hint: 'Nature', word: 'Avalanche' },
  { tier: 'Medium', hint: 'Nature', word: 'Eclipse' },
  { tier: 'Medium', hint: 'Nature', word: 'Geyser' },
  { tier: 'Medium', hint: 'Nature', word: 'Coral Reef' },
  { tier: 'Medium', hint: 'Vehicle', word: 'Gondola' },
  { tier: 'Medium', hint: 'Vehicle', word: 'Zeppelin' },
  { tier: 'Medium', hint: 'Music', word: 'Saxophone' },
  { tier: 'Medium', hint: 'Music', word: 'Accordion' },
  { tier: 'Medium', hint: 'Music', word: 'Bagpipes' },
  { tier: 'Medium', hint: 'Sport', word: 'Archery' },
  { tier: 'Medium', hint: 'Sport', word: 'Fencing' },
  { tier: 'Medium', hint: 'Profession', word: 'Astronaut' },
  { tier: 'Medium', hint: 'Profession', word: 'Detective' },
  { tier: 'Medium', hint: 'Myth & Legend', word: 'Mermaid' },

  // HARD (45)
  { tier: 'Hard', hint: 'Concept', word: 'Nostalgia' },
  { tier: 'Hard', hint: 'Concept', word: 'Gravity' },
  { tier: 'Hard', hint: 'Concept', word: 'Déjà Vu' },
  { tier: 'Hard', hint: 'Concept', word: 'Irony' },
  { tier: 'Hard', hint: 'Concept', word: 'Democracy' },
  { tier: 'Hard', hint: 'Concept', word: 'Camouflage' },
  { tier: 'Hard', hint: 'Concept', word: 'Hibernation' },
  { tier: 'Hard', hint: 'Concept', word: 'Photosynthesis' },
  { tier: 'Hard', hint: 'Concept', word: 'Mirage' },
  { tier: 'Hard', hint: 'Concept', word: 'Echo' },
  { tier: 'Hard', hint: 'Concept', word: 'Karma' },
  { tier: 'Hard', hint: 'Concept', word: 'Evolution' },
  { tier: 'Hard', hint: 'Concept', word: 'Symmetry' },
  { tier: 'Hard', hint: 'Concept', word: 'Serendipity' },
  { tier: 'Hard', hint: 'Concept', word: 'Insomnia' },
  { tier: 'Hard', hint: 'Object', word: 'Metronome' },
  { tier: 'Hard', hint: 'Object', word: 'Periscope' },
  { tier: 'Hard', hint: 'Object', word: 'Sextant' },
  { tier: 'Hard', hint: 'Object', word: 'Pendulum' },
  { tier: 'Hard', hint: 'Object', word: 'Sundial' },
  { tier: 'Hard', hint: 'Object', word: 'Abacus' },
  { tier: 'Hard', hint: 'Object', word: 'Astrolabe' },
  { tier: 'Hard', hint: 'Object', word: 'Gramophone' },
  { tier: 'Hard', hint: 'Object', word: 'Trebuchet' },
  { tier: 'Hard', hint: 'Object', word: 'Tapestry' },
  { tier: 'Hard', hint: 'Nature', word: 'Aurora Borealis' },
  { tier: 'Hard', hint: 'Nature', word: 'Fjord' },
  { tier: 'Hard', hint: 'Nature', word: 'Monsoon' },
  { tier: 'Hard', hint: 'Nature', word: 'Tundra' },
  { tier: 'Hard', hint: 'Nature', word: 'Stalactite' },
  { tier: 'Hard', hint: 'Nature', word: 'Black Hole' },
  { tier: 'Hard', hint: 'Nature', word: 'Supernova' },
  { tier: 'Hard', hint: 'Nature', word: 'Quicksand' },
  { tier: 'Hard', hint: 'Place', word: 'Amphitheater' },
  { tier: 'Hard', hint: 'Place', word: 'Acropolis' },
  { tier: 'Hard', hint: 'Place', word: 'Colosseum' },
  { tier: 'Hard', hint: 'Place', word: 'Sanctuary' },
  { tier: 'Hard', hint: 'Place', word: 'Archipelago' },
  { tier: 'Hard', hint: 'Myth & Legend', word: 'Phoenix' },
  { tier: 'Hard', hint: 'Myth & Legend', word: 'Pegasus' },
  { tier: 'Hard', hint: 'Myth & Legend', word: 'Sphinx' },
  { tier: 'Hard', hint: 'Myth & Legend', word: 'Griffin' },
  { tier: 'Hard', hint: 'Art & Culture', word: 'Origami' },
  { tier: 'Hard', hint: 'Art & Culture', word: 'Haiku' },
  { tier: 'Hard', hint: 'Food', word: 'Saffron' },
];

export const MASTER_WORD_ENTRIES: MasterWordEntry[] = RAW_ENTRIES.map((entry, idx) => ({
  id: `mw-${idx + 1}`,
  ...entry,
}));
