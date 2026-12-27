/**
 * Catch Phrase — 325 punchy, speakable, family-friendly phrases, idioms, objects,
 * and pop-culture concepts across 6 categories (Everything + 5 balanced 65-item decks).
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
  'Snooze Button', 'Paper Clip', 'Scotch Tape', 'Doorbell', 'Ceiling Fan',
  'Bubble Bath', 'Hairdryer', 'Backpack', 'Sunglasses', 'Shoelace',
  'Lawn Mower', 'Mailbox', 'Flashlight', 'Extension Cord', 'Remote Control',
  'Dishwasher', 'Toaster Oven', 'Blanket Fort', 'Hand Sanitizer', 'Band-Aid',
  'Car Wash', 'Speed Bump', 'Parking Meter', 'Windshield Wiper', 'Seatbelt',
  'Rearview Mirror', 'Spare Tire', 'Tape Measure', 'Sticky Note', 'Coffee Mug',
  'Lunchbox', 'Gift Wrap', 'Snow Shovel', 'Bird Feeder', 'Wind Chimes',
  'Early Bird', 'Night Owl', 'Couch Potato', 'Sweet Tooth', 'Cold Feet',
  'Brain Freeze', 'Power Nap', 'Spring Cleaning', 'Window Shopping', 'Parallel Parking',
  'Rush Hour', 'Snow Day', 'Road Trip', 'Garage Sale', 'Family Reunion',
  'Surprise Party', 'Small Talk', 'First Impression', 'Bucket List', 'White Lie',
  'Double Take', 'Piece of Cake', 'Spill the Beans', 'Silver Lining', 'Under the Weather',
];

const FOOD_DRINK: readonly string[] = [
  'Peanut Butter', 'Chocolate Chip Cookie', 'Grilled Cheese', 'French Fries', 'Mac and Cheese',
  'Mashed Potatoes', 'Garlic Bread', 'Pepperoni Pizza', 'Chicken Noodle Soup', 'Pancake Stack',
  'Maple Syrup', 'Scrambled Eggs', 'Avocado Toast', 'Cinnamon Roll', 'Banana Split',
  'Root Beer Float', 'Hot Chocolate', 'Apple Pie', 'Ice Cream Cone', 'Cotton Candy',
  'Popcorn Bucket', 'Loaded Nachos', 'Guacamole', 'Taco Tuesday', 'Burrito Bowl',
  'Sushi Roll', 'Ramen Noodles', 'Spaghetti and Meatballs', 'Lasagna', 'Caesar Salad',
  'Corn on the Cob', 'Baked Potato', 'Onion Rings', 'Mozzarella Sticks', 'Buffalo Wings',
  'Cheeseburger', 'Hot Dog', 'Soft Pretzel', 'Bagel and Cream Cheese', 'French Toast',
  'Strawberry Shortcake', 'Lemonade Stand', 'Iced Coffee', 'Fruit Smoothie', 'Milkshake',
  'S’mores', 'Caramel Apple', 'Gingerbread House', 'Pumpkin Pie', 'Ice Cream Sundae',
  'Dill Pickle', 'Honey Mustard', 'Trail Mix', 'Potluck Dinner', 'Midnight Snack',
  'Fortune Cookie', 'Birthday Cake', 'Fudge Brownie', 'Belgian Waffle', 'Eggs Benedict',
  'Clam Chowder', 'Chili Dog', 'Kettle Corn', 'Pigs in a Blanket', 'Banana Bread',
];

const ENTERTAINMENT: readonly string[] = [
  'Red Carpet', 'Cliffhanger', 'Plot Twist', 'Opening Credits', 'Soundtrack',
  'Standing Ovation', 'Karaoke Night', 'Air Guitar', 'Drum Solo', 'Stage Fright',
  'Spotlight', 'Encore', 'Magic Trick', 'Fire Juggler', 'Puppet Show',
  'Stand-Up Comedy', 'Laugh Track', 'Cartoon Villain', 'Superhero Cape', 'Time Machine',
  'Space Opera', 'Treasure Map', 'Secret Passage', 'Haunted Mansion', 'Fairy Godmother',
  'Pirate Ship', 'Flying Carpet', 'Lightsaber', 'Invisibility Cloak', 'Game Show Host',
  'Buzzer Beater', 'Commercial Break', 'Binge Watch', 'Spoiler Alert', 'Vinyl Record',
  'Boombox', 'Disco Ball', 'Talent Show', 'Broadway Musical', 'Orchestra Pit',
  'Opera Singer', 'Tap Dancing', 'Ballet Slippers', 'Circus Tent', 'Trapeze Artist',
  'Clown Car', 'Fireworks Show', 'Comic Book', 'Best Seller', 'Mystery Novel',
  'Drive-In Theater', 'Break a Leg', 'Steal the Show', 'Curtain Call', 'Box Office',
  'Movie Trailer', 'Special Effects', 'Stunt Double', 'Secret Identity', 'Fan Club',
  'Lip Sync', 'Rock Concert', 'Puppet Master', 'Silent Movie', 'Action Hero',
];

const FUN_GAMES: readonly string[] = [
  'Hide and Seek', 'Musical Chairs', 'Tug of War', 'Red Light, Green Light', 'Hopscotch',
  'Freeze Tag', 'Dodgeball', 'Capture the Flag', 'Four Square', 'Kickball',
  'Bowling Strike', 'Hole in One', 'Slam Dunk', 'Home Run', 'Touchdown Dance',
  'Hat Trick', 'Penalty Kick', 'Photo Finish', 'Relay Race', 'Sack Race',
  'Three-Legged Race', 'Water Balloon', 'Slip and Slide', 'Trampoline', 'Treehouse',
  'Roller Coaster', 'Ferris Wheel', 'Bumper Cars', 'Carousel Horse', 'Mini Golf',
  'Ping Pong', 'Foosball', 'Air Hockey', 'Dartboard', 'Pool Table',
  'Jigsaw Puzzle', 'Crossword Puzzle', 'Rubik’s Cube', 'Checkers', 'Chess Knight',
  'Domino Effect', 'House of Cards', 'Rock, Paper, Scissors', 'Charades', 'Trivia Night',
  'Scavenger Hunt', 'Piñata', 'Kite Flying', 'Frisbee Golf', 'Snowball Fight',
  'Sledding Hill', 'Ice Skating', 'Sandcastle', 'Boogie Board', 'Jump Rope',
  'Hula Hoop', 'Laser Tag', 'Paintball', 'Go-Kart Racing', 'Pillow Fight',
  'Limbo Stick', 'Cornhole', 'Bocce Ball', 'Thumb War', 'Escape Room',
];

const PLACES_WORLD: readonly string[] = [
  'Eiffel Tower', 'Grand Canyon', 'Statue of Liberty', 'Great Wall of China', 'Pyramids of Giza',
  'Niagara Falls', 'Mount Everest', 'Amazon Rainforest', 'Sahara Desert', 'North Pole',
  'Golden Gate Bridge', 'Big Ben', 'Roman Colosseum', 'Taj Mahal', 'Sydney Opera House',
  'Times Square', 'Hollywood Sign', 'Yellowstone Park', 'Mount Rushmore', 'Central Park',
  'Tropical Island', 'Coral Reef', 'Volcano Crater', 'Glacier', 'Waterfall',
  'Lighthouse', 'Boardwalk', 'Farmers Market', 'Public Library', 'Science Museum',
  'Botanical Garden', 'Petting Zoo', 'Aquarium', 'Planetarium', 'Amusement Park',
  'Ski Resort', 'Campground', 'National Park', 'State Fair', 'County Rodeo',
  'Coffee Shop', 'Corner Bakery', 'Bookstore', 'Bowling Alley', 'Skating Rink',
  'Airport Gate', 'Train Station', 'Subway Platform', 'Ferry Boat', 'Cruise Ship',
  'Apple Orchard', 'Pumpkin Patch', 'Stonehenge', 'Leaning Tower of Pisa', 'Bermuda Triangle',
  'Great Barrier Reef', 'Machu Picchu', 'Venice Canals', 'Swiss Alps', 'Loch Ness',
  'Route 66', 'Water Park', 'Food Truck', 'Flea Market', 'Ghost Town',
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
