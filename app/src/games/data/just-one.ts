export interface JustOneCard {
  id: string;
  words: [string, string, string, string, string];
}

export interface JustOneRank {
  title: string;
  subtitle: string;
  badgeBg: string;
  badgeText: string;
  borderHex: string;
}

export function getJustOneRank(score: number): JustOneRank {
  if (score >= 13) {
    return {
      title: '13 — Incredible! Perfect Score!',
      subtitle: 'Pure mind-reading magic across the entire 13-card deck!',
      badgeBg: '#ECFDF5',
      badgeText: '#065F46',
      borderHex: '#A7F3D0',
    };
  }
  if (score === 12) {
    return {
      title: '12 — Impressive! Almost Champions!',
      subtitle: 'Just one breath away from perfection — legendary clues!',
      badgeBg: '#ECFDF5',
      badgeText: '#065F46',
      borderHex: '#A7F3D0',
    };
  }
  if (score === 11) {
    return {
      title: '11 — Very Good! Be Proud!',
      subtitle: 'Sharp, creative whiteboard clues with barely any collisions.',
      badgeBg: '#EFF6FF',
      badgeText: '#1E40AF',
      borderHex: '#BFDBFE',
    };
  }
  if (score >= 9) {
    return {
      title: `${score} — Good! A Step Toward Glory`,
      subtitle: 'Strong teamwork — ready to push for 11+ next round?',
      badgeBg: '#EFF6FF',
      badgeText: '#1E40AF',
      borderHex: '#BFDBFE',
    };
  }
  if (score >= 7) {
    return {
      title: `${score} — Average`,
      subtitle: 'A fun warm-up! Watch out for those duplicate clues.',
      badgeBg: '#FFFBEB',
      badgeText: '#92400E',
      borderHex: '#FDE68A',
    };
  }
  if (score >= 4) {
    return {
      title: `${score} — Not Bad`,
      subtitle: 'A few sneaky clue collisions tripped you up — try again!',
      badgeBg: '#FFFBEB',
      badgeText: '#92400E',
      borderHex: '#FDE68A',
    };
  }
  return {
    title: `${score} — Eek… What Happened?`,
    subtitle: 'Great minds thought TOO much alike! Deal a fresh 13-card deck.',
    badgeBg: '#FFF1F2',
    badgeText: '#9F1239',
    borderHex: '#FECDD3',
  };
}

/**
 * 66 classic 5-word Just One cards = 330 unique, family-friendly Mystery Words.
 * Every single word is unique across the entire deck.
 */
const RAW_CARDS: Array<[string, string, string, string, string]> = [
  ['Lighthouse', 'Cinnamon', 'Submarine', 'Origami', 'Volcano'],
  ['Snowglobe', 'Saxophone', 'Compass', 'Cactus', 'Telescope'],
  ['Hammock', 'Avalanche', 'Pretzel', 'Chameleon', 'Fireworks'],
  ['Backpack', 'Constellation', 'Flamingo', 'Pancake', 'Pyramid'],
  ['Trampoline', 'Espresso', 'Glacier', 'Boomerang', 'Library'],
  ['Carousel', 'Avocado', 'Parachute', 'Penguin', 'Labyrinth'],
  ['Accordion', 'Waterfall', 'Croissant', 'Porcupine', 'Spaceship'],
  ['Scarecrow', 'Diamond', 'Jellyfish', 'Tornado', 'Campfire'],
  ['Pinwheel', 'Saffron', 'Cathedral', 'Kangaroo', 'Domino'],
  ['Hourglass', 'Popcorn', 'Mermaid', 'Volleyball', 'Bonsai'],
  ['Chandelier', 'Mustard', 'Scorpion', 'Igloo', 'Harmonica'],
  ['Escalator', 'Blueberry', 'Platypus', 'Eclipse', 'Sombrero'],
  ['Kaleidoscope', 'Waffle', 'Octopus', 'Canyon', 'Tuxedo'],
  ['Windmill', 'Pistachio', 'Firefly', 'Safari', 'Baguette'],
  ['Pendulum', 'Marshmallow', 'Hedgehog', 'Geyser', 'Gondola'],
  ['Metronome', 'Tangerine', 'Albatross', 'Oasis', 'Kimono'],
  ['Periscope', 'Caramel', 'Narwhal', 'Fjord', 'Castanets'],
  ['Typewriter', 'Hazelnut', 'Meerkat', 'Lagoon', 'Tapestry'],
  ['Jukebox', 'Guacamole', 'Peacock', 'Tundra', 'Moccasin'],
  ['Scrabble', 'Artichoke', 'Armadillo', 'Monsoon', 'Sarcophagus'],
  ['Megaphone', 'Cappuccino', 'Dolphin', 'Savanna', 'Paperclip'],
  ['Microscope', 'Gingerbread', 'Dragonfly', 'Vineyard', 'Tambourine'],
  ['Wheelbarrow', 'Pomegranate', 'Pelican', 'Aquarium', 'Confetti'],
  ['Stethoscope', 'Lasagna', 'Cheetah', 'Orchard', 'Locket'],
  ['Thermometer', 'Tiramisu', 'Raccoon', 'Harbor', 'Banjo'],
  ['Rollercoaster', 'Pickles', 'Walrus', 'Meadow', 'Quilt'],
  ['Skateboard', 'Ravioli', 'Toucan', 'Crater', 'Crayon'],
  ['Surfboard', 'Hummus', 'Lobster', 'Prairie', 'Ribbon'],
  ['Snowboard', 'Churro', 'Gorilla', 'Estuary', 'Lantern'],
  ['Hovercraft', 'Fondue', 'Koala', 'Bazaar', 'Velvet'],
  ['Zeppelin', 'Salsa', 'Giraffe', 'Greenhouse', 'Mosaic'],
  ['Catapult', 'Muffin', 'Otter', 'Observatory', 'Chalk'],
  ['Slingshot', 'Bagel', 'Badger', 'Planetarium', 'Feather'],
  ['Drawbridge', 'Scone', 'Bison', 'Boardwalk', 'Marble'],
  ['Treehouse', 'Gelato', 'Llama', 'Monastery', 'Sundial'],
  ['Sunroom', 'Sorbet', 'Gecko', 'Marina', 'Pinata'],
  ['Skyscraper', 'Dumpling', 'Sloth', 'Stadium', 'Trophy'],
  ['Subway', 'Sushi', 'Moose', 'Carnival', 'Mask'],
  ['Helicopter', 'Biscuit', 'Ferret', 'Circus', 'Crown'],
  ['Ambulance', 'Noodle', 'Ostrich', 'Museum', 'Anchor'],
  ['Firetruck', 'Cereal', 'Panther', 'Theater', 'Candle'],
  ['Tractor', 'Honeycomb', 'Seahorse', 'Bakery', 'Mirror'],
  ['Bulldozer', 'Coconut', 'Starfish', 'Arcade', 'Umbrella'],
  ['Sailboat', 'Almond', 'Butterfly', 'Casino', 'Suitcase'],
  ['Kayak', 'Walnut', 'Ladybug', 'Castle', 'Passport'],
  ['Canoe', 'Cashew', 'Bumblebee', 'Palace', 'Satchel'],
  ['Ferry', 'Peanut', 'Grasshopper', 'Cottage', 'Keyhole'],
  ['Yacht', 'Chestnut', 'Caterpillar', 'Cabin', 'Padlock'],
  ['Pirate', 'Pumpkin', 'Centipede', 'Bunker', 'Whistle'],
  ['Astronaut', 'Watermelon', 'Tarantula', 'Attic', 'Siren'],
  ['Detective', 'Pineapple', 'Chimpanzee', 'Cellar', 'Magnet'],
  ['Magician', 'Strawberry', 'Hippopotamus', 'Balcony', 'Battery'],
  ['Acrobat', 'Raspberry', 'Rhinoceros', 'Veranda', 'Laser'],
  ['Vampire', 'Blackberry', 'Crocodile', 'Fountain', 'Robot'],
  ['Wizard', 'Cranberry', 'Alligator', 'Statue', 'Rocket'],
  ['Knight', 'Apricot', 'Tortoise', 'Bridge', 'Comet'],
  ['Cowboy', 'Nectarine', 'Squirrel', 'Tunnel', 'Galaxy'],
  ['Sheriff', 'Papaya', 'Chipmunk', 'Highway', 'Meteor'],
  ['Ninja', 'Mango', 'Hamster', 'Runway', 'Rainbow'],
  ['Samurai', 'Lychee', 'Goldfish', 'Pier', 'Thunder'],
  ['Viking', 'Kiwi', 'Parrot', 'Dock', 'Blizzard'],
  ['Pharaoh', 'Fig', 'Pigeon', 'Island', 'Hurricane'],
  ['Gladiator', 'Date', 'Falcon', 'Desert', 'Earthquake'],
  ['Jester', 'Olive', 'Eagle', 'Jungle', 'Tsunami'],
  ['Chef', 'Basil', 'Swan', 'Swamp', 'Aurora'],
  ['Pianist', 'Oregano', 'Heron', 'Cliff', 'Sunrise'],
];

export const JUST_ONE_CARDS: JustOneCard[] = RAW_CARDS.map((words, idx) => ({
  id: `jo-card-${idx + 1}`,
  words,
}));
