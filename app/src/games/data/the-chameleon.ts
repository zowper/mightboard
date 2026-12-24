export interface ChameleonTopicCard {
  id: string;
  topic: string;
  vibe: 'Food & Drink' | 'Pop Culture' | 'Everyday' | 'Nature & World' | 'Play & Imagination';
  /** 16 words in row-major order: A1, B1, C1, D1, A2, B2, C2, D2, A3, B3, C3, D3, A4, B4, C4, D4 */
  words: [
    string, string, string, string,
    string, string, string, string,
    string, string, string, string,
    string, string, string, string,
  ];
}

export const CHAMELEON_COLS = ['A', 'B', 'C', 'D'] as const;
export const CHAMELEON_ROWS = [1, 2, 3, 4] as const;

export function getCoordinateLabel(index: number): string {
  const row = Math.floor(index / 4);
  const col = index % 4;
  return `${CHAMELEON_COLS[col]}${CHAMELEON_ROWS[row]}`;
}

/**
 * 30 handcrafted 4x4 Topic Cards (480 tightly related words) for The Chameleon.
 */
export const CHAMELEON_TOPIC_CARDS: ChameleonTopicCard[] = [
  {
    id: 'pizza-toppings',
    topic: 'Pizza Toppings',
    vibe: 'Food & Drink',
    words: [
      'Pepperoni', 'Mushrooms', 'Pineapple', 'Sausage',
      'Black Olives', 'Jalapeños', 'Bacon', 'Spinach',
      'Anchovies', 'Basil', 'Red Onion', 'Extra Cheese',
      'Meatballs', 'Ham', 'Garlic', 'Bell Peppers',
    ],
  },
  {
    id: 'fairy-tales',
    topic: 'Fairy Tales',
    vibe: 'Play & Imagination',
    words: [
      'Cinderella', 'Pinocchio', 'Rapunzel', 'Snow White',
      'Sleeping Beauty', 'Aladdin', 'Peter Pan', 'Little Mermaid',
      'Hansel & Gretel', 'Goldilocks', 'Red Riding Hood', 'Jack & Beanstalk',
      'Beauty & Beast', 'Three Little Pigs', 'Frog Prince', 'Rumpelstiltskin',
    ],
  },
  {
    id: 'board-games',
    topic: 'Board Games',
    vibe: 'Play & Imagination',
    words: [
      'Monopoly', 'Scrabble', 'Clue', 'Risk',
      'Chess', 'Checkers', 'Catan', 'Ticket to Ride',
      'Battleship', 'Sorry!', 'Yahtzee', 'Connect Four',
      'Candy Land', 'Operation', 'Jenga', 'Twister',
    ],
  },
  {
    id: 'animals',
    topic: 'Wild Animals',
    vibe: 'Nature & World',
    words: [
      'Elephant', 'Giraffe', 'Penguin', 'Kangaroo',
      'Octopus', 'Chameleon', 'Flamingo', 'Sloth',
      'Cheetah', 'Koala', 'Dolphin', 'Hedgehog',
      'Grizzly Bear', 'Peacock', 'Gorilla', 'Meerkat',
    ],
  },
  {
    id: 'musical-instruments',
    topic: 'Musical Instruments',
    vibe: 'Play & Imagination',
    words: [
      'Piano', 'Guitar', 'Violin', 'Drums',
      'Trumpet', 'Saxophone', 'Flute', 'Harp',
      'Banjo', 'Accordion', 'Ukulele', 'Bagpipes',
      'Tuba', 'Harmonica', 'Xylophone', 'Cello',
    ],
  },
  {
    id: 'holidays',
    topic: 'Holidays & Celebrations',
    vibe: 'Everyday',
    words: [
      'Christmas', 'Halloween', 'Thanksgiving', 'New Year’s Eve',
      'Valentine’s Day', 'Easter', '4th of July', 'St. Patrick’s Day',
      'Mother’s Day', 'Father’s Day', 'April Fools’', 'Hanukkah',
      'Lunar New Year', 'Cinco de Mayo', 'Groundhog Day', 'Diwali',
    ],
  },
  {
    id: 'mythical-creatures',
    topic: 'Mythical Creatures',
    vibe: 'Play & Imagination',
    words: [
      'Dragon', 'Unicorn', 'Mermaid', 'Phoenix',
      'Bigfoot', 'Vampire', 'Werewolf', 'Centaur',
      'Kraken', 'Griffin', 'Pegasus', 'Minotaur',
      'Yeti', 'Leprechaun', 'Genie', 'Sphinx',
    ],
  },
  {
    id: 'kitchen-appliances',
    topic: 'Kitchen Appliances',
    vibe: 'Everyday',
    words: [
      'Toaster', 'Microwave', 'Blender', 'Coffee Maker',
      'Air Fryer', 'Waffle Iron', 'Dishwasher', 'Refrigerator',
      'Slow Cooker', 'Stand Mixer', 'Food Processor', 'Kettle',
      'Ice Cream Maker', 'Espresso Machine', 'Rice Cooker', 'Oven',
    ],
  },
  {
    id: 'ice-cream-flavors',
    topic: 'Ice Cream Flavors',
    vibe: 'Food & Drink',
    words: [
      'Vanilla', 'Chocolate', 'Strawberry', 'Mint Chip',
      'Cookies & Cream', 'Rocky Road', 'Butter Pecan', 'Cookie Dough',
      'Pistachio', 'Neapolitan', 'Coffee', 'Salted Caramel',
      'Cotton Candy', 'Mango Sorbet', 'Peanut Butter', 'Birthday Cake',
    ],
  },
  {
    id: 'famous-movies',
    topic: 'Blockbuster Movies',
    vibe: 'Pop Culture',
    words: [
      'Jurassic Park', 'Titanic', 'Star Wars', 'The Wizard of Oz',
      'Home Alone', 'Toy Story', 'Jaws', 'The Matrix',
      'Harry Potter', 'E.T.', 'Ghostbusters', 'The Lion King',
      'Back to the Future', 'Indiana Jones', 'Shrek', 'Frozen',
    ],
  },
  {
    id: 'sports',
    topic: 'Sports',
    vibe: 'Play & Imagination',
    words: [
      'Basketball', 'Soccer', 'Baseball', 'Tennis',
      'Golf', 'Hockey', 'Football', 'Volleyball',
      'Bowling', 'Swimming', 'Gymnastics', 'Boxing',
      'Skiing', 'Surfing', 'Archery', 'Table Tennis',
    ],
  },
  {
    id: 'world-cities',
    topic: 'Famous Cities',
    vibe: 'Nature & World',
    words: [
      'Paris', 'Tokyo', 'New York', 'London',
      'Rome', 'Sydney', 'Cairo', 'Rio de Janeiro',
      'Las Vegas', 'Venice', 'Hollywood', 'Amsterdam',
      'Nashville', 'Honolulu', 'Reykjavik', 'Barcelona',
    ],
  },
  {
    id: 'professions',
    topic: 'Jobs & Professions',
    vibe: 'Everyday',
    words: [
      'Firefighter', 'Astronaut', 'Chef', 'Doctor',
      'Pilot', 'Teacher', 'Detective', 'Magician',
      'Dentist', 'Librarian', 'Architect', 'Veterinarian',
      'Lifeguard', 'Barista', 'Judge', 'Farmer',
    ],
  },
  {
    id: 'superheroes',
    topic: 'Superheroes',
    vibe: 'Pop Culture',
    words: [
      'Spider-Man', 'Batman', 'Superman', 'Wonder Woman',
      'Iron Man', 'Captain America', 'Thor', 'Hulk',
      'Black Panther', 'The Flash', 'Aquaman', 'Wolverine',
      'Doctor Strange', 'Ant-Man', 'Catwoman', 'Robin',
    ],
  },
  {
    id: 'breakfast-foods',
    topic: 'Breakfast Foods',
    vibe: 'Food & Drink',
    words: [
      'Pancakes', 'Waffles', 'Bacon', 'Scrambled Eggs',
      'French Toast', 'Bagel', 'Cereal', 'Oatmeal',
      'Croissant', 'Hash Browns', 'Donut', 'Muffin',
      'Avocado Toast', 'Omelette', 'Biscuits & Gravy', 'Cinnamon Roll',
    ],
  },
  {
    id: 'transport',
    topic: 'Modes of Transport',
    vibe: 'Everyday',
    words: [
      'Airplane', 'Submarine', 'Helicopter', 'Train',
      'Bicycle', 'Motorcycle', 'Hot Air Balloon', 'Cruise Ship',
      'Rocket', 'Skateboard', 'School Bus', 'Kayak',
      'Trolley', 'Jet Ski', 'Tractor', 'Dog Sled',
    ],
  },
  {
    id: 'school-subjects',
    topic: 'School Subjects',
    vibe: 'Everyday',
    words: [
      'Math', 'History', 'Biology', 'Chemistry',
      'Art', 'Music', 'Geography', 'Gym Class',
      'Literature', 'Drama', 'Astronomy', 'Economics',
      'Spanish', 'Computer Science', 'Physics', 'Woodshop',
    ],
  },
  {
    id: 'camping',
    topic: 'Camping & Outdoors',
    vibe: 'Nature & World',
    words: [
      'Tent', 'Campfire', 'Sleeping Bag', 'Flashlight',
      'Compass', 'S’mores', 'Hammock', 'Backpack',
      'Canoe', 'Bug Spray', 'Binoculars', 'Lantern',
      'Hiking Boots', 'Fishing Rod', 'Canteen', 'Pocket Knife',
    ],
  },
  {
    id: 'desserts',
    topic: 'Desserts & Sweets',
    vibe: 'Food & Drink',
    words: [
      'Brownie', 'Cheesecake', 'Apple Pie', 'Cupcake',
      'Tiramisu', 'Churros', 'Macaron', 'Creme Brulee',
      'Banana Split', 'Chocolate Chip Cookie', 'Key Lime Pie', 'Fudge',
      'Cannoli', 'Popsicle', 'Éclair', 'S’mores',
    ],
  },
  {
    id: 'famous-landmarks',
    topic: 'Famous Landmarks',
    vibe: 'Nature & World',
    words: [
      'Eiffel Tower', 'Statue of Liberty', 'Great Wall', 'Pyramids of Giza',
      'Taj Mahal', 'Colosseum', 'Big Ben', 'Grand Canyon',
      'Mount Rushmore', 'Golden Gate Bridge', 'Stonehenge', 'Machu Picchu',
      'Sydney Opera House', 'Leaning Tower of Pisa', 'Niagara Falls', 'Mount Everest',
    ],
  },
  {
    id: 'weather-and-nature',
    topic: 'Weather & Nature',
    vibe: 'Nature & World',
    words: [
      'Tornado', 'Rainbow', 'Blizzard', 'Hurricane',
      'Lightning', 'Volcano', 'Earthquake', 'Northern Lights',
      'Fog', 'Hailstorm', 'Tsunami', 'Drought',
      'Eclipse', 'Avalanche', 'Monsoon', 'Heatwave',
    ],
  },
  {
    id: 'cartoon-characters',
    topic: 'Cartoon Icons',
    vibe: 'Pop Culture',
    words: [
      'Mickey Mouse', 'SpongeBob', 'Bugs Bunny', 'Scooby-Doo',
      'Snoopy', 'Pikachu', 'Garfield', 'Winnie the Pooh',
      'Homer Simpson', 'Tom & Jerry', 'Popeye', 'Kermit the Frog',
      'Pink Panther', 'Donald Duck', 'Doraemon', 'Bart Simpson',
    ],
  },
  {
    id: 'toys-and-childhood',
    topic: 'Classic Toys',
    vibe: 'Play & Imagination',
    words: [
      'LEGO', 'Rubik’s Cube', 'Slinky', 'Barbie',
      'Play-Doh', 'Yo-Yo', 'Etch A Sketch', 'Hula Hoop',
      'Teddy Bear', 'Hot Wheels', 'Frisbee', 'Kaleidoscope',
      'Mr. Potato Head', 'Nerf Blaster', 'Marbles', 'Pogo Stick',
    ],
  },
  {
    id: 'ocean-life',
    topic: 'Under the Sea',
    vibe: 'Nature & World',
    words: [
      'Shark', 'Whale', 'Jellyfish', 'Starfish',
      'Seahorse', 'Lobster', 'Sea Turtle', 'Clownfish',
      'Stingray', 'Squid', 'Walrus', 'Narwhal',
      'Coral Reef', 'Pufferfish', 'Swordfish', 'Hermit Crab',
    ],
  },
  {
    id: 'clothing',
    topic: 'Clothing & Accessories',
    vibe: 'Everyday',
    words: [
      'Tuxedo', 'Raincoat', 'Flip-Flops', 'Bowtie',
      'Sombrero', 'Cowboy Boots', 'Sunglasses', 'Overalls',
      'Pajamas', 'Bathrobe', 'Mittens', 'Trench Coat',
      'Sneakers', 'Beanie', 'Scarf', 'Tutu',
    ],
  },
  {
    id: 'hobbies',
    topic: 'Hobbies & Crafts',
    vibe: 'Play & Imagination',
    words: [
      'Knitting', 'Gardening', 'Photography', 'Baking',
      'Pottery', 'Birdwatching', 'Origami', 'Woodworking',
      'Jigsaw Puzzles', 'Calligraphy', 'Scrapbooking', 'Stargazing',
      'Painting', 'Fishing', 'Geocaching', 'Beekeeping',
    ],
  },
  {
    id: 'fruit-basket',
    topic: 'Fruit Basket',
    vibe: 'Food & Drink',
    words: [
      'Watermelon', 'Banana', 'Strawberry', 'Pineapple',
      'Avocado', 'Cherry', 'Mango', 'Coconut',
      'Kiwi', 'Pomegranate', 'Blueberry', 'Lemon',
      'Peach', 'Grape', 'Dragonfruit', 'Apple',
    ],
  },
  {
    id: 'christmas-winter',
    topic: 'Christmas & Winter',
    vibe: 'Everyday',
    words: [
      'Snowman', 'Gingerbread', 'Mistletoe', 'Candy Cane',
      'Reindeer', 'Stocking', 'Sleigh', 'Hot Cocoa',
      'Wreath', 'Nutcracker', 'Caroling', 'Tinsel',
      'Ugly Sweater', 'Fireplace', 'Ice Skates', 'Eggnog',
    ],
  },
  {
    id: 'dog-breeds',
    topic: 'Dog Breeds',
    vibe: 'Nature & World',
    words: [
      'Golden Retriever', 'Poodle', 'Bulldog', 'Chihuahua',
      'Dalmatian', 'Husky', 'Dachshund', 'Beagle',
      'Corgi', 'Pug', 'German Shepherd', 'Great Dane',
      'Greyhound', 'Saint Bernard', 'Border Collie', 'Shiba Inu',
    ],
  },
  {
    id: 'music-genres',
    topic: 'Music Genres',
    vibe: 'Pop Culture',
    words: [
      'Jazz', 'Country', 'Rock & Roll', 'Classical',
      'Hip-Hop', 'Disco', 'Reggae', 'Opera',
      'Heavy Metal', 'Pop', 'Bluegrass', 'Salsa',
      'Blues', 'Broadway', 'Punk', 'K-Pop',
    ],
  },
];
