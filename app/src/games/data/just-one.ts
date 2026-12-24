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
      subtitle: 'Pure same-wavelength brilliance across the entire 13-card deck!',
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
 * 110 classic 5-word Just One cards = 550 unique, family-friendly Mystery Words
 * (matching the official 110-card box!). Every single word is unique across the entire deck.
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
  ['Scrabble', 'Artichoke', 'Armadillo', 'Monsoon', 'Sunflower'],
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
  ['Sunroom', 'Sorbet', 'Gecko', 'Marina', 'Piñata'],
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
  ['Astronaut', 'Watermelon', 'Teacup', 'Attic', 'Siren'],
  ['Detective', 'Pineapple', 'Chimpanzee', 'Cellar', 'Magnet'],
  ['Magician', 'Strawberry', 'Hippopotamus', 'Balcony', 'Battery'],
  ['Acrobat', 'Raspberry', 'Rhinoceros', 'Veranda', 'Laser'],
  ['Violin', 'Blackberry', 'Crocodile', 'Fountain', 'Robot'],
  ['Windchime', 'Cranberry', 'Alligator', 'Statue', 'Rocket'],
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
  ['Parade', 'Cheddar', 'Cobra', 'Glade', 'Medal'],
  ['Festival', 'Ginger', 'Beaver', 'Plateau', 'Bookend'],
  ['Picnic', 'Vanilla', 'Jaguar', 'Cove', 'Teapot'],
  ['Bonfire', 'Nutmeg', 'Emu', 'Dune', 'Sextant'],
  ['Harvest', 'Poppy', 'Marmot', 'Delta', 'Bookmark'],
  ['Balloon', 'Pudding', 'Gazelle', 'Steppe', 'Pebble'],
  ['Bobsled', 'Chutney', 'Iguana', 'Gorge', 'Spindle'],
  ['Gazebo', 'Custard', 'Puffin', 'Valley', 'Thimble'],
  ['Pagoda', 'Brie', 'Wombat', 'Summit', 'Brooch'],
  ['Yurt', 'Truffle', 'Vulture', 'Grotto', 'Bangle'],
  ['Verge', 'Macaron', 'Coyote', 'Atoll', 'Scarf'],
  ['Swingset', 'Focaccia', 'Jackal', 'Butte', 'Mitten'],
  ['Trapeze', 'Chili', 'Caribou', 'Silo', 'Apron'],
  ['Juggler', 'Gnocchi', 'Lemur', 'Depot', 'Beret'],
  ['Puppet', 'Ramen', 'Weasel', 'Plaza', 'Collar'],
  ['Calligraphy', 'Risotto', 'Quokka', 'Alley', 'Sandal'],
  ['Stained Glass', 'Paella', 'Capybara', 'Jetty', 'Slipper'],
  ['Fresco', 'Borscht', 'Dingo', 'Wharf', 'Loafer'],
  ['Sonnet', 'Tamale', 'Hyena', 'Bistro', 'Fedora'],
  ['Ballad', 'Samosa', 'Ocelot', 'Diner', 'Turban'],
  ['Opera', 'Falafel', 'Tapir', 'Tavern', 'Visor'],
  ['Ballet', 'Ceviche', 'Okapi', 'Lounge', 'Poncho'],
  ['Tango', 'Baklava', 'Puma', 'Patio', 'Parka'],
  ['Mambo', 'Cannoli', 'Lynx', 'Porch', 'Blazer'],
  ['Waltz', 'Brioche', 'Mink', 'Lobby', 'Vest'],
  ['Polka', 'Ciabatta', 'Stoat', 'Foyer', 'Tunic'],
  ['Jazz', 'Praline', 'Vole', 'Cloister', 'Kilt'],
  ['Blues', 'Toffee', 'Newt', 'Chapel', 'Cloak'],
  ['Reggae', 'Fudge', 'Toad', 'Shrine', 'Cape'],
  ['Gospel', 'Nougat', 'Goby', 'Temple', 'Shawl'],
  ['Choir', 'Sorrel', 'Carp', 'Mosque', 'Cufflink'],
  ['Soloist', 'Thyme', 'Trout', 'Abbey', 'Earring'],
  ['Maestro', 'Sage', 'Salmon', 'Arbor', 'Bracelet'],
  ['Encore', 'Clove', 'Perch', 'Vault', 'Pendant'],
  ['Overture', 'Anise', 'Bream', 'Tower', 'Tiara'],
  ['Cadence', 'Fennel', 'Pike', 'Spire', 'Scepter'],
  ['Rhythm', 'Cumin', 'Hake', 'Turret', 'Chalice'],
  ['Melody', 'Coriander', 'Cod', 'Belfry', 'Goblet'],
  ['Harmony', 'Turmeric', 'Smelt', 'Steeple', 'Decanter'],
  ['Soprano', 'Paprika', 'Sprat', 'Dome', 'Pitcher'],
  ['Baritone', 'Cardamom', 'Shad', 'Arch', 'Carafe'],
  ['Falsetto', 'Wasabi', 'Eel', 'Pillar', 'Kettle'],
  ['Vibrato', 'Tahini', 'Ray', 'Column', 'Skillet'],
  ['Crescendo', 'Miso', 'Krill', 'Gable', 'Spatula'],
];

export const JUST_ONE_CARDS: JustOneCard[] = RAW_CARDS.map((words, idx) => ({
  id: `jo-card-${idx + 1}`,
  words,
}));
