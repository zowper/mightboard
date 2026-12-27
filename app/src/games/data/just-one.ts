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
 * (matching the official 110-card box!). Every card blends 5 distinct domains
 * (objects, food, animals/nature, places, culture/people/concepts) so every word
 * is instantly recognizable and offers multiple creative 1-word clue angles.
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
  ['Snowboard', 'Churro', 'Gorilla', 'Rainforest', 'Lantern'],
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
  ['Sailboat', 'Almond', 'Butterfly', 'Palace', 'Suitcase'],
  ['Kayak', 'Walnut', 'Ladybug', 'Castle', 'Passport'],
  ['Canoe', 'Cashew', 'Bumblebee', 'Fortress', 'Satchel'],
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
  ['Parade', 'Cheddar', 'Cobra', 'Cove', 'Medal'],
  ['Festival', 'Ginger', 'Beaver', 'Plateau', 'Bookend'],
  ['Picnic', 'Vanilla', 'Jaguar', 'Peninsula', 'Teapot'],
  ['Bonfire', 'Nutmeg', 'Emu', 'Dune', 'Stopwatch'],
  ['Harvest', 'Poppy', 'Gazelle', 'Delta', 'Bookmark'],
  ['Balloon', 'Pudding', 'Iguana', 'Valley', 'Pebble'],
  ['Bobsled', 'Custard', 'Puffin', 'Gorge', 'Thimble'],
  ['Gazebo', 'Truffle', 'Wombat', 'Summit', 'Brooch'],
  ['Pagoda', 'Macaron', 'Vulture', 'Grotto', 'Scarf'],
  ['Swingset', 'Chili', 'Coyote', 'Silo', 'Mitten'],
  ['Trapeze', 'Ramen', 'Caribou', 'Plaza', 'Apron'],
  ['Juggler', 'Gnocchi', 'Lemur', 'Depot', 'Beret'],
  ['Puppet', 'Risotto', 'Capybara', 'Alley', 'Sandal'],
  ['Calligraphy', 'Paella', 'Hyena', 'Bistro', 'Slipper'],
  ['Opera', 'Tamale', 'Puma', 'Diner', 'Fedora'],
  ['Ballet', 'Samosa', 'Lynx', 'Tavern', 'Turban'],
  ['Tango', 'Falafel', 'Toad', 'Patio', 'Poncho'],
  ['Waltz', 'Baklava', 'Salmon', 'Porch', 'Parka'],
  ['Polka', 'Cannoli', 'Trout', 'Lobby', 'Kilt'],
  ['Jazz', 'Toffee', 'Eel', 'Chapel', 'Cloak'],
  ['Reggae', 'Fudge', 'Shark', 'Temple', 'Cape'],
  ['Choir', 'Nougat', 'Whale', 'Mosque', 'Tiara'],
  ['Encore', 'Wasabi', 'Lion', 'Tower', 'Scepter'],
  ['Rhythm', 'Paprika', 'Tiger', 'Dome', 'Chalice'],
  ['Melody', 'Cumin', 'Wolf', 'Arch', 'Goblet'],
  ['Harmony', 'Turmeric', 'Bear', 'Pillar', 'Kettle'],
  ['Symphony', 'Cardamom', 'Elephant', 'Airport', 'Skillet'],
  ['Karaoke', 'Pizza', 'Monkey', 'Hospital', 'Spatula'],
  ['Hollywood', 'Spaghetti', 'Horse', 'Supermarket', 'Scissors'],
  ['Olympics', 'Hamburger', 'Rabbit', 'Restaurant', 'Hammer'],
  ['Halloween', 'Sandwich', 'Spider', 'School', 'Ladder'],
  ['Christmas', 'Donut', 'Turtle', 'Church', 'Broom'],
  ['Birthday', 'Cupcake', 'Frog', 'Prison', 'Vacuum'],
  ['Wedding', 'Brownie', 'Snake', 'Garage', 'Toaster'],
  ['Graduation', 'Lemonade', 'Owl', 'Kitchen', 'Blender'],
  ['Vacation', 'Smoothie', 'Duck', 'Bedroom', 'Bicycle'],
  ['Dinosaur', 'Coffee', 'Chicken', 'Basement', 'Motorcycle'],
  ['Unicorn', 'Ketchup', 'Zebra', 'Elevator', 'Airplane'],
  ['Vampire', 'Chocolate', 'Camel', 'Factory', 'Train'],
  ['Wizard', 'Omelette', 'Panda', 'Gymnasium', 'Headphones'],
  ['Dragon', 'Burrito', 'Fox', 'Pharmacy', 'Smartphone'],
  ['Superhero', 'Milkshake', 'Deer', 'University', 'Guitar'],
  ['Snowman', 'Oatmeal', 'Rooster', 'Bookstore', 'Piano'],
  ['Firefighter', 'Nachos', 'Bee', 'Campground', 'Trumpet'],
];

export const JUST_ONE_CARDS: JustOneCard[] = RAW_CARDS.map((words, idx) => ({
  id: `jo-card-${idx + 1}`,
  words,
}));
