/**
 * Catch Phrase — 260+ punchy, family-friendly words & phrases across 6 categories
 * (Everything + 5 rich themed decks).
 */

export type CatchPhraseCategoryId =
  | 'everything'
  | 'everyday-life'
  | 'food-drink'
  | 'entertainment'
  | 'fun-games'
  | 'places-world';

export interface CatchPhraseCategoryMeta {
  id: CatchPhraseCategoryId;
  label: string;
  buttonBg: string;
  softBg: string;
  softText: string;
  borderHex: string;
}

export interface CatchPhraseItem {
  id: string;
  phrase: string;
  category: Exclude<CatchPhraseCategoryId, 'everything'>;
}

export const CATCH_PHRASE_CATEGORIES: readonly CatchPhraseCategoryMeta[] = [
  {
    id: 'everything',
    label: 'Everything',
    buttonBg: '#1F2430',
    softBg: '#F5EFE6',
    softText: '#1F2430',
    borderHex: '#D3C9B8',
  },
  {
    id: 'everyday-life',
    label: 'Everyday Life',
    buttonBg: '#1D4ED8',
    softBg: '#EFF6FF',
    softText: '#1E40AF',
    borderHex: '#BFDBFE',
  },
  {
    id: 'food-drink',
    label: 'Food & Drink',
    buttonBg: '#C2410C',
    softBg: '#FFF7ED',
    softText: '#9A3412',
    borderHex: '#FED7AA',
  },
  {
    id: 'entertainment',
    label: 'Entertainment',
    buttonBg: '#6D28D9',
    softBg: '#F5F3FF',
    softText: '#5B21B6',
    borderHex: '#DDD6FE',
  },
  {
    id: 'fun-games',
    label: 'Fun & Games',
    buttonBg: '#047857',
    softBg: '#ECFDF5',
    softText: '#065F46',
    borderHex: '#A7F3D0',
  },
  {
    id: 'places-world',
    label: 'Places & World',
    buttonBg: '#0E7490',
    softBg: '#ECFEFF',
    softText: '#155E75',
    borderHex: '#A5F3FC',
  },
];

const EVERYDAY_LIFE: readonly string[] = [
  'Alarm Clock', 'Toothbrush', 'Laundry Day', 'Traffic Jam', 'Grocery Cart',
  'Umbrella', 'Keychain', 'Snooze Button', 'Paper Clip', 'Scotch Tape',
  'Doorbell', 'Ceiling Fan', 'Bubble Bath', 'Hairdryer', 'Backpack',
  'Sunglasses', 'Shoelace', 'Zipper', 'Lawn Mower', 'Mailbox',
  'Flashlight', 'Extension Cord', 'Remote Control', 'Dishwasher', 'Toaster Oven',
  'Pillowcase', 'Blanket Fort', 'Hand Sanitizer', 'Band-Aid', 'Nail Clippers',
  'Car Wash', 'Speed Bump', 'Parking Meter', 'Windshield Wiper', 'Seatbelt',
  'Rearview Mirror', 'Spare Tire', 'Jump Rope', 'Tape Measure', 'Toolbox',
  'Safety Pin', 'Rubber Band', 'Sticky Note', 'Highlighter', 'Dry-Erase Marker',
  'Coffee Mug', 'Thermos', 'Lunchbox', 'Wallet', 'Receipt',
  'Gift Wrap', 'Snow Shovel', 'Watering Can', 'Bird Feeder', 'Wind Chimes',
];

const FOOD_DRINK: readonly string[] = [
  'Peanut Butter', 'Chocolate Chip Cookie', 'Grilled Cheese', 'French Fries', 'Mac and Cheese',
  'Mashed Potatoes', 'Garlic Bread', 'Pepperoni Pizza', 'Chicken Noodle Soup', 'Pancake Stack',
  'Maple Syrup', 'Scrambled Eggs', 'Avocado Toast', 'Cinnamon Roll', 'Banana Split',
  'Root Beer Float', 'Hot Chocolate', 'Apple Pie', 'Ice Cream Cone', 'Cotton Candy',
  'Popcorn Bucket', 'Nachos', 'Guacamole', 'Taco Tuesday', 'Burrito Bowl',
  'Sushi Roll', 'Ramen Noodles', 'Spaghetti and Meatballs', 'Lasagna', 'Caesar Salad',
  'Corn on the Cob', 'Baked Potato', 'Onion Rings', 'Mozzarella Sticks', 'Buffalo Wings',
  'Cheeseburger', 'Hot Dog', 'Soft Pretzel', 'Bagel and Cream Cheese', 'Waffle Iron',
  'Strawberry Shortcake', 'Lemonade Stand', 'Iced Coffee', 'Smoothie', 'Milkshake',
  'Smores', 'Caramel Apple', 'Gingerbread House', 'Pumpkin Pie', 'Watermelon Slice',
  'Pickles', 'Ketchup Bottle', 'Honey Mustard', 'Trail Mix', 'Cheese Platter',
];

const ENTERTAINMENT: readonly string[] = [
  'Movie Popcorn', 'Red Carpet', 'Cliffhanger', 'Plot Twist', 'Opening Credits',
  'Soundtrack', 'Standing Ovation', 'Karaoke Night', 'Air Guitar', 'Drum Solo',
  'Stage Fright', 'Spotlight', 'Encore', 'Magic Trick', 'Juggling',
  'Puppet Show', 'Stand-Up Comedy', 'Sitcom Laugh Track', 'Cartoon Villain', 'Superhero Cape',
  'Time Machine', 'Space Opera', 'Treasure Map', 'Secret Passage', 'Haunted Mansion',
  'Fairy Godmother', 'Pirate Ship', 'Flying Carpet', 'Lightsaber', 'Invisible Cloak',
  'Game Show Host', 'Buzzer Beater', 'Commercial Break', 'Binge Watch', 'Spoiler Alert',
  'Podcast', 'Vinyl Record', 'Headphones', 'Boombox', 'Disco Ball',
  'Talent Show', 'Broadway Musical', 'Orchestra Pit', 'Opera Singer', 'Tap Dancing',
  'Ballet Slippers', 'Circus Tent', 'Trapeze Artist', 'Clown Car', 'Fireworks Show',
  'Comic Book', 'Best Seller', 'Mystery Novel', 'Boardwalk Arcade', 'Drive-In Theater',
];

const FUN_GAMES: readonly string[] = [
  'Hide and Seek', 'Musical Chairs', 'Tug of War', 'Red Light Green Light', 'Hopscotch',
  'Freeze Tag', 'Dodgeball', 'Capture the Flag', 'Four Square', 'Kickball',
  'Bowling Strike', 'Hole in One', 'Slam Dunk', 'Home Run', 'Touchdown Dance',
  'Hat Trick', 'Penalty Kick', 'Photo Finish', 'Relay Race', 'Sack Race',
  'Three-Legged Race', 'Water Balloon', 'Slip and Slide', 'Trampoline', 'Treehouse',
  'Roller Coaster', 'Ferris Wheel', 'Bumper Cars', 'Carousel Horse', 'Mini Golf',
  'Ping Pong', 'Foosball', 'Air Hockey', 'Dartboard', 'Pool Table',
  'Jigsaw Puzzle', 'Crossword', 'Rubik Cube', 'Checkers', 'Chess Knight',
  'Domino Effect', 'House of Cards', 'Rock Paper Scissors', 'Charades', 'Trivia Night',
  'Scavenger Hunt', 'Treasure Chest', 'Pinata', 'Kite Flying', 'Frisbee Golf',
  'Snowball Fight', 'Sledding Hill', 'Ice Skating', 'Sandcastle', 'Boogie Board',
];

const PLACES_WORLD: readonly string[] = [
  'Eiffel Tower', 'Grand Canyon', 'Statue of Liberty', 'Great Wall', 'Pyramids of Giza',
  'Niagara Falls', 'Mount Everest', 'Amazon Rainforest', 'Sahara Desert', 'North Pole',
  'Golden Gate Bridge', 'Big Ben', 'Colosseum', 'Taj Mahal', 'Sydney Opera House',
  'Times Square', 'Hollywood Sign', 'Yellowstone', 'Hawaii', 'Alaskan Cruise',
  'Tropical Island', 'Coral Reef', 'Volcano Crater', 'Glacier', 'Waterfall',
  'Lighthouse', 'Boardwalk', 'Farmers Market', 'Public Library', 'Science Museum',
  'Botanical Garden', 'Petting Zoo', 'Aquarium', 'Planetarium', 'Amusement Park',
  'Ski Resort', 'Campground', 'National Park', 'State Fair', 'County Rodeo',
  'Coffee Shop', 'Bakery', 'Bookstore', 'Bowling Alley', 'Skating Rink',
  'Airport Gate', 'Train Station', 'Subway Platform', 'Ferry Boat', 'Cruise Ship',
  'Gas Station', 'Rest Stop', 'Tree Farm', 'Apple Orchard', 'Pumpkin Patch',
];

function buildCategoryItems(
  list: readonly string[],
  category: Exclude<CatchPhraseCategoryId, 'everything'>
): CatchPhraseItem[] {
  return list.map((phrase, idx) => ({
    id: `${category}-${idx + 1}`,
    phrase,
    category,
  }));
}

export const CATCH_PHRASE_ITEMS: readonly CatchPhraseItem[] = [
  ...buildCategoryItems(EVERYDAY_LIFE, 'everyday-life'),
  ...buildCategoryItems(FOOD_DRINK, 'food-drink'),
  ...buildCategoryItems(ENTERTAINMENT, 'entertainment'),
  ...buildCategoryItems(FUN_GAMES, 'fun-games'),
  ...buildCategoryItems(PLACES_WORLD, 'places-world'),
];
