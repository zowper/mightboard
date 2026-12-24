export interface BlankSlateCue {
  id: string;
  word: string;
  /** 'before' renders "_____ WORD", 'after' renders "WORD _____" */
  position: 'before' | 'after';
}

const RAW_BEFORE_WORDS: string[] = [
  'HOUSE', 'CAKE', 'BALL', 'PARTY', 'LIGHT', 'STAR', 'BOARD', 'ROOM', 'LINE', 'BREAK',
  'BOX', 'TIME', 'DOG', 'CAT', 'MAN', 'DAY', 'NIGHT', 'SHOW', 'GAME', 'RING',
  'SHOP', 'CARD', 'BOOK', 'CLUB', 'BAND', 'LAND', 'WORK', 'PLAY', 'SIDE', 'WAY',
  'CHECK', 'OUT', 'BACK', 'DOWN', 'UP', 'OVER', 'IN', 'OFF', 'FIRE', 'WATER',
  'AIR', 'ICE', 'SUN', 'MOON', 'CLOUD', 'STORM', 'WIND', 'RAIN', 'SNOW', 'WAVE',
  'TREE', 'FLOWER', 'SEED', 'LEAF', 'WOOD', 'STONE', 'ROCK', 'GOLD', 'SILVER', 'IRON',
  'GLASS', 'PAPER', 'CLOTH', 'BELL', 'TAPE', 'GLUE', 'NAIL', 'PIN', 'KEY', 'LOCK',
  'DOOR', 'WINDOW', 'FLOOR', 'WALL', 'ROOF', 'YARD', 'PARK', 'STREET', 'ROAD', 'BRIDGE',
  'TRAIN', 'PLANE', 'BOAT', 'SHIP', 'CAR', 'TRUCK', 'BIKE', 'RIDE', 'TRIP', 'TOUR',
  'FOOD', 'MEAL', 'SNACK', 'TREAT', 'PIE', 'BREAD', 'TOAST', 'CHIP', 'SOUP', 'SALAD',
  'SAUCE', 'DRESSING', 'CREAM', 'BUTTER', 'CHEESE', 'MILK', 'JUICE', 'TEA', 'COFFEE', 'SODA',
  'BERRY', 'APPLE', 'LEMON', 'MINT', 'SPICE', 'SUGAR', 'SALT', 'PEPPER', 'HONEY', 'JAM',
  'SHIRT', 'COAT', 'HAT', 'SHOE', 'BOOT', 'SOCK', 'BELT', 'TIE', 'DRESS', 'SUIT',
  'BAG', 'PACK', 'CASE', 'POCKET', 'CHAIN', 'WATCH', 'MIRROR', 'BRUSH', 'COMB', 'SOAP',
  'SHELL', 'WHEEL', 'TRACK', 'STAGE', 'FIELD', 'COURT', 'GUARD', 'MAKER', 'BREAKER', 'KEEPER',
];

const RAW_AFTER_WORDS: string[] = [
  'FIRE', 'SNOW', 'HOT', 'COLD', 'SWEET', 'SOUR', 'NIGHT', 'DAY', 'GOLD', 'SILVER',
  'PAPER', 'DOUBLE', 'TRIPLE', 'HALF', 'FULL', 'SUPER', 'MEGA', 'MINI', 'MICRO', 'BIG',
  'LITTLE', 'SMALL', 'HIGH', 'LOW', 'LONG', 'SHORT', 'FAST', 'SLOW', 'QUICK', 'HARD',
  'SOFT', 'LIGHT', 'HEAVY', 'DARK', 'BRIGHT', 'BLACK', 'WHITE', 'RED', 'BLUE', 'GREEN',
  'YELLOW', 'PINK', 'PURPLE', 'ORANGE', 'BROWN', 'GRAY', 'GOLDEN', 'WILD', 'FREE', 'OPEN',
  'CLOSED', 'SECRET', 'MAGIC', 'LUCKY', 'HAPPY', 'CRAZY', 'FUNNY', 'SILLY', 'SMART', 'GOOD',
  'BAD', 'BEST', 'FIRST', 'LAST', 'FINAL', 'NEW', 'OLD', 'FRESH', 'CLEAN', 'DIRTY',
  'CAMP', 'SCHOOL', 'OFFICE', 'HOME', 'FAMILY', 'FRIEND', 'TEAM', 'GROUP', 'CITY', 'TOWN',
  'BEACH', 'ISLAND', 'MOUNTAIN', 'RIVER', 'LAKE', 'OCEAN', 'SEA', 'SPACE', 'STAR', 'MOON',
  'SUN', 'RAIN', 'WIND', 'ICE', 'WATER', 'AIR', 'EARTH', 'WORLD', 'POWER', 'ENERGY',
  'MONEY', 'CREDIT', 'GIFT', 'BIRTHDAY', 'HOLIDAY', 'SUMMER', 'WINTER', 'SPRING', 'FALL', 'WEEKEND',
  'MORNING', 'EVENING', 'DINNER', 'LUNCH', 'BREAKFAST', 'COFFEE', 'TEA', 'PIZZA', 'CHICKEN', 'CHOCOLATE',
  'PEANUT', 'BUTTER', 'APPLE', 'BANANA', 'CHERRY', 'LEMON', 'PINE', 'FOOT', 'ROSE', 'BABY',
  'DOG', 'CAT', 'HORSE', 'BIRD', 'FISH', 'SHARK', 'BEAR', 'LION', 'WOLF', 'MONKEY',
  'HAND', 'HEAD', 'HEART', 'BRAIN', 'BACK', 'SIDE', 'FRONT', 'CROSS', 'GRAND', 'ROYAL',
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
