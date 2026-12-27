export interface BlankSlateCue {
  id: string;
  word: string;
  /** 'before' renders "_____ WORD", 'after' renders "WORD _____" */
  position: 'before' | 'after';
}

/**
 * 190 crisp "_____ WORD" cues — every word reliably sparks 3–8 common,
 * family-friendly English compounds or two-word phrases (zero vague prepositions
 * like IN/OVER/OUT or single-answer traps).
 */
const RAW_BEFORE_WORDS: string[] = [
  // Home, Places & Architecture (30)
  'HOUSE', 'ROOM', 'DOOR', 'WINDOW', 'FLOOR', 'WALL', 'ROOF', 'YARD', 'PARK', 'STREET',
  'ROAD', 'BRIDGE', 'SHOP', 'CLUB', 'LAND', 'STAGE', 'FIELD', 'COURT', 'CAMP', 'BASE',
  'TOWER', 'PORT', 'MILL', 'POST', 'STAND', 'STOP', 'ZONE', 'POOL', 'STATION', 'GATE',

  // Food & Drink (30)
  'CAKE', 'PIE', 'BREAD', 'TOAST', 'CHIP', 'SOUP', 'SALAD', 'SAUCE', 'CREAM', 'BUTTER',
  'CHEESE', 'MILK', 'JUICE', 'TEA', 'COFFEE', 'SODA', 'BERRY', 'APPLE', 'LEMON', 'SUGAR',
  'SALT', 'PEPPER', 'HONEY', 'JAM', 'FOOD', 'MEAL', 'ROLL', 'BAR', 'DOG', 'BEAN',

  // Nature & Weather (30)
  'FIRE', 'WATER', 'AIR', 'ICE', 'SUN', 'MOON', 'CLOUD', 'STORM', 'WIND', 'RAIN',
  'SNOW', 'WAVE', 'TREE', 'FLOWER', 'SEED', 'LEAF', 'WOOD', 'STONE', 'ROCK', 'SAND',
  'FALL', 'SHELL', 'BIRD', 'FISH', 'CAT', 'BEAR', 'BUG', 'WORM', 'FLY', 'STAR',

  // Everyday Objects & Gear (30)
  'BOX', 'BAG', 'PACK', 'CASE', 'POCKET', 'CHAIN', 'WATCH', 'RING', 'BELL', 'TAPE',
  'NAIL', 'PIN', 'KEY', 'LOCK', 'GLASS', 'PAPER', 'GOLD', 'SILVER', 'IRON', 'BOARD',
  'CARD', 'BOOK', 'BALL', 'WHEEL', 'TRACK', 'STICK', 'CUP', 'PLATE', 'BOWL', 'POT',

  // Clothing & People (20)
  'SHIRT', 'COAT', 'HAT', 'SHOE', 'BOOT', 'SOCK', 'BELT', 'TIE', 'DRESS', 'SUIT',
  'MAN', 'GIRL', 'BOY', 'JACK', 'MATE', 'GUARD', 'MAKER', 'BREAKER', 'KEEPER', 'MASTER',

  // Action, Travel & Concepts (50)
  'PARTY', 'LIGHT', 'LINE', 'BREAK', 'TIME', 'DAY', 'NIGHT', 'SHOW', 'GAME', 'BAND',
  'WORK', 'PLAY', 'SIDE', 'WAY', 'CHECK', 'TRAIN', 'PLANE', 'BOAT', 'SHIP', 'CAR',
  'TRUCK', 'BIKE', 'RIDE', 'TRIP', 'TOUR', 'SHOT', 'DROP', 'TRAP', 'RUSH', 'FLASH',
  'MARK', 'PRINT', 'NOTE', 'SIGN', 'CODE', 'WORD', 'TALK', 'WALK', 'RUN', 'RACE',
  'DANCE', 'SONG', 'BEAT', 'SPOT', 'POINT', 'PASS', 'CUT', 'HEAD', 'HAND', 'FOOT',
];

/**
 * 190 crisp "WORD _____" cues — every word reliably sparks 3–8 fun,
 * natural completions with multiple appealing directions for players to aim at.
 */
const RAW_AFTER_WORDS: string[] = [
  // Colors, Elements & Nature (40)
  'FIRE', 'SNOW', 'ICE', 'WATER', 'AIR', 'SUN', 'MOON', 'STAR', 'RAIN', 'WIND',
  'EARTH', 'BEACH', 'ISLAND', 'MOUNTAIN', 'RIVER', 'LAKE', 'OCEAN', 'SEA', 'SPACE', 'SKY',
  'BLACK', 'WHITE', 'RED', 'BLUE', 'GREEN', 'YELLOW', 'PINK', 'BROWN', 'GRAY', 'GOLD',
  'SILVER', 'GOLDEN', 'CRYSTAL', 'DIAMOND', 'IRON', 'STEEL', 'STONE', 'SAND', 'WOOD', 'PINE',

  // Adjectives & Modifiers (50)
  'HOT', 'COLD', 'SWEET', 'SOUR', 'DOUBLE', 'TRIPLE', 'HALF', 'FULL', 'SUPER', 'MINI',
  'MICRO', 'BIG', 'LITTLE', 'SMALL', 'HIGH', 'LOW', 'LONG', 'SHORT', 'FAST', 'SLOW',
  'QUICK', 'HARD', 'SOFT', 'LIGHT', 'HEAVY', 'DARK', 'BRIGHT', 'WILD', 'FREE', 'OPEN',
  'SECRET', 'MAGIC', 'LUCKY', 'HAPPY', 'SMART', 'GOOD', 'BAD', 'BEST', 'FIRST', 'LAST',
  'FINAL', 'NEW', 'OLD', 'FRESH', 'CLEAN', 'DIRTY', 'BLIND', 'DEAD', 'GRAND', 'ROYAL',

  // Time, Seasons & Occasions (20)
  'NIGHT', 'DAY', 'MORNING', 'MIDNIGHT', 'SUMMER', 'WINTER', 'SPRING', 'FALL', 'HOLIDAY', 'BIRTHDAY',
  'WEDDING', 'SUNDAY', 'DINNER', 'LUNCH', 'BREAKFAST', 'PARTY', 'GIFT', 'TIME', 'SECOND', 'THIRD',

  // Food, Animals & Body (40)
  'COFFEE', 'TEA', 'PIZZA', 'CHICKEN', 'CHOCOLATE', 'BUTTER', 'APPLE', 'CHERRY', 'LEMON', 'HONEY',
  'SUGAR', 'SALT', 'PEPPER', 'CORN', 'POTATO', 'CANDY', 'GUM', 'MILK', 'CREAM', 'JELLY',
  'DOG', 'CAT', 'HORSE', 'BIRD', 'FISH', 'SHARK', 'BEAR', 'MONKEY', 'DUCK', 'BULL',
  'FOX', 'FROG', 'GOOSE', 'PIG', 'TIGER', 'HAND', 'HEAD', 'HEART', 'BRAIN', 'FOOT',

  // Everyday, Places & Classic Starters (40)
  'PAPER', 'CAMP', 'SCHOOL', 'OFFICE', 'HOME', 'FAMILY', 'TEAM', 'GROUP', 'CITY', 'TOWN',
  'WORLD', 'POWER', 'MONEY', 'BACK', 'SIDE', 'FRONT', 'CROSS', 'BOOK', 'BOX', 'CARD',
  'CAR', 'CASH', 'CHAIN', 'CHECK', 'CLOCK', 'CLUB', 'CODE', 'COIN', 'COVER', 'CROWN',
  'DANCE', 'DOOR', 'DREAM', 'EYE', 'FACE', 'FINGER', 'GAME', 'GARDEN', 'GHOST', 'GLASS',
];

export const BLANK_SLATE_CUES: BlankSlateCue[] = [
  ...RAW_BEFORE_WORDS.map((word, idx) => ({
    id: `bs-before-${idx + 1}`,
    word,
    position: 'before' as const,
  })),
  ...RAW_AFTER_WORDS.map((word, idx) => ({
    id: `bs-after-${idx + 1}`,
    word,
    position: 'after' as const,
  })),
];

export function formatCuePlainText(cue: BlankSlateCue): string {
  return cue.position === 'before' ? `_____ ${cue.word}` : `${cue.word} _____`;
}
