export type SmugOwlsRiddlePartType = 'verb' | 'adjective' | 'phrase';

export interface SmugOwlsRiddleCard {
  id: string;
  text: string;
  partType: SmugOwlsRiddlePartType;
}

export interface SmugOwlsConjunctionCard {
  id: string;
  text: string;
}

export interface SmugOwlsSampleAnswer {
  riddle: string;
  answers: string[];
}

export const SMUG_OWLS_ANCHORS = {
  left: 'What',
  right: '?',
} as const;

/**
 * 89 unique Riddle cards (blue backs) written in 3rd-person singular present
 * predicate form so any pair works seamlessly around any Conjunction card:
 *   "What [Left Riddle] [Conjunction] [Right Riddle]?"
 */
export const SMUG_OWLS_RIDDLE_CARDS: SmugOwlsRiddleCard[] = [
  // Verbs (30)
  { id: 'so-r1', text: 'surprises', partType: 'verb' },
  { id: 'so-r2', text: 'shrinks', partType: 'verb' },
  { id: 'so-r3', text: 'walks', partType: 'verb' },
  { id: 'so-r4', text: 'shelters', partType: 'verb' },
  { id: 'so-r5', text: 'fails', partType: 'verb' },
  { id: 'so-r6', text: 'flows', partType: 'verb' },
  { id: 'so-r7', text: 'connects', partType: 'verb' },
  { id: 'so-r8', text: 'sparkles', partType: 'verb' },
  { id: 'so-r9', text: 'melts', partType: 'verb' },
  { id: 'so-r10', text: 'bounces', partType: 'verb' },
  { id: 'so-r11', text: 'whispers', partType: 'verb' },
  { id: 'so-r12', text: 'vanishes', partType: 'verb' },
  { id: 'so-r13', text: 'floats', partType: 'verb' },
  { id: 'so-r14', text: 'echoes', partType: 'verb' },
  { id: 'so-r15', text: 'grows', partType: 'verb' },
  { id: 'so-r16', text: 'breaks', partType: 'verb' },
  { id: 'so-r17', text: 'glows', partType: 'verb' },
  { id: 'so-r18', text: 'hides', partType: 'verb' },
  { id: 'so-r19', text: 'sings', partType: 'verb' },
  { id: 'so-r20', text: 'travels', partType: 'verb' },
  { id: 'so-r21', text: 'sleeps', partType: 'verb' },
  { id: 'so-r22', text: 'waits', partType: 'verb' },
  { id: 'so-r23', text: 'drifts', partType: 'verb' },
  { id: 'so-r24', text: 'spins', partType: 'verb' },
  { id: 'so-r25', text: 'remembers', partType: 'verb' },
  { id: 'so-r26', text: 'listens', partType: 'verb' },
  { id: 'so-r27', text: 'stings', partType: 'verb' },
  { id: 'so-r28', text: 'stretches', partType: 'verb' },
  { id: 'so-r29', text: 'crumbles', partType: 'verb' },
  { id: 'so-r30', text: 'guides', partType: 'verb' },

  // Adjectives (30)
  { id: 'so-r31', text: 'is strong', partType: 'adjective' },
  { id: 'so-r32', text: 'is edible', partType: 'adjective' },
  { id: 'so-r33', text: 'is fragile', partType: 'adjective' },
  { id: 'so-r34', text: 'is silent', partType: 'adjective' },
  { id: 'so-r35', text: 'is invisible', partType: 'adjective' },
  { id: 'so-r36', text: 'is magnetic', partType: 'adjective' },
  { id: 'so-r37', text: 'is sticky', partType: 'adjective' },
  { id: 'so-r38', text: 'is hollow', partType: 'adjective' },
  { id: 'so-r39', text: 'is slippery', partType: 'adjective' },
  { id: 'so-r40', text: 'is contagious', partType: 'adjective' },
  { id: 'so-r41', text: 'is imaginary', partType: 'adjective' },
  { id: 'so-r42', text: 'is waterproof', partType: 'adjective' },
  { id: 'so-r43', text: 'is delicious', partType: 'adjective' },
  { id: 'so-r44', text: 'is nocturnal', partType: 'adjective' },
  { id: 'so-r45', text: 'is priceless', partType: 'adjective' },
  { id: 'so-r46', text: 'is ancient', partType: 'adjective' },
  { id: 'so-r47', text: 'is crooked', partType: 'adjective' },
  { id: 'so-r48', text: 'is tiny', partType: 'adjective' },
  { id: 'so-r49', text: 'is enormous', partType: 'adjective' },
  { id: 'so-r50', text: 'is loud', partType: 'adjective' },
  { id: 'so-r51', text: 'is warm', partType: 'adjective' },
  { id: 'so-r52', text: 'is cold', partType: 'adjective' },
  { id: 'so-r53', text: 'is sharp', partType: 'adjective' },
  { id: 'so-r54', text: 'is heavy', partType: 'adjective' },
  { id: 'so-r55', text: 'is bright', partType: 'adjective' },
  { id: 'so-r56', text: 'is stubborn', partType: 'adjective' },
  { id: 'so-r57', text: 'is shy', partType: 'adjective' },
  { id: 'so-r58', text: 'is soft', partType: 'adjective' },
  { id: 'so-r59', text: 'is sour', partType: 'adjective' },
  { id: 'so-r60', text: 'is endless', partType: 'adjective' },

  // Descriptive Phrases (29)
  { id: 'so-r61', text: 'falls apart', partType: 'phrase' },
  { id: 'so-r62', text: 'has wings', partType: 'phrase' },
  { id: 'so-r63', text: 'tells time', partType: 'phrase' },
  { id: 'so-r64', text: 'casts a shadow', partType: 'phrase' },
  { id: 'so-r65', text: 'leaves a mark', partType: 'phrase' },
  { id: 'so-r66', text: 'keeps secrets', partType: 'phrase' },
  { id: 'so-r67', text: 'makes noise', partType: 'phrase' },
  { id: 'so-r68', text: 'holds water', partType: 'phrase' },
  { id: 'so-r69', text: 'changes color', partType: 'phrase' },
  { id: 'so-r70', text: 'fades away', partType: 'phrase' },
  { id: 'so-r71', text: 'runs away', partType: 'phrase' },
  { id: 'so-r72', text: 'comes back', partType: 'phrase' },
  { id: 'so-r73', text: 'opens doors', partType: 'phrase' },
  { id: 'so-r74', text: 'burns brightly', partType: 'phrase' },
  { id: 'so-r75', text: 'tastes sweet', partType: 'phrase' },
  { id: 'so-r76', text: 'smells amazing', partType: 'phrase' },
  { id: 'so-r77', text: 'feels weightless', partType: 'phrase' },
  { id: 'so-r78', text: 'looks dangerous', partType: 'phrase' },
  { id: 'so-r79', text: 'sounds musical', partType: 'phrase' },
  { id: 'so-r80', text: 'lives underground', partType: 'phrase' },
  { id: 'so-r81', text: 'lives in water', partType: 'phrase' },
  { id: 'so-r82', text: 'moves slowly', partType: 'phrase' },
  { id: 'so-r83', text: 'flies high', partType: 'phrase' },
  { id: 'so-r84', text: 'digs deep', partType: 'phrase' },
  { id: 'so-r85', text: 'carries weight', partType: 'phrase' },
  { id: 'so-r86', text: 'heals wounds', partType: 'phrase' },
  { id: 'so-r87', text: 'has roots', partType: 'phrase' },
  { id: 'so-r88', text: 'starts fires', partType: 'phrase' },
  { id: 'so-r89', text: 'saves lives', partType: 'phrase' },
];

/**
 * 17 unique Conjunction cards (orange backs) — 8 are dealt face-down per game
 * as the round timer deck. Each reads grammatically before any Riddle card.
 */
export const SMUG_OWLS_CONJUNCTION_CARDS: SmugOwlsConjunctionCard[] = [
  { id: 'so-c1', text: 'and always' },
  { id: 'so-c2', text: 'before it' },
  { id: 'so-c3', text: 'as soon as it' },
  { id: 'so-c4', text: 'then' },
  { id: 'so-c5', text: 'yet never' },
  { id: 'so-c6', text: 'unless it' },
  { id: 'so-c7', text: 'while it' },
  { id: 'so-c8', text: 'until it' },
  { id: 'so-c9', text: 'because it' },
  { id: 'so-c10', text: 'even though it' },
  { id: 'so-c11', text: 'whenever it' },
  { id: 'so-c12', text: 'except when it' },
  { id: 'so-c13', text: 'only if it' },
  { id: 'so-c14', text: 'once it' },
  { id: 'so-c15', text: 'but still' },
  { id: 'so-c16', text: 'or' },
  { id: 'so-c17', text: 'and sometimes' },
];

export const SMUG_OWLS_SAMPLE_ANSWERS: SmugOwlsSampleAnswer[] = [
  {
    riddle: 'What is strong before it falls apart?',
    answers: ['A sandcastle at high tide', 'A New Year’s resolution', 'An overstuffed taco'],
  },
  {
    riddle: 'What glows even though it is tiny?',
    answers: ['A firefly', 'A distant star', 'The microwave clock at midnight'],
  },
  {
    riddle: 'What shrinks while it burns brightly?',
    answers: ['A birthday candle', 'A sparkler on the Fourth of July', 'A campfire log'],
  },
  {
    riddle: 'What is silent even though it tells time?',
    answers: ['A sundial', 'Wrinkles around your eyes', 'Tree rings'],
  },
  {
    riddle: 'What is edible yet never tastes sweet?',
    answers: ['A raw onion', 'Plain saltine crackers', 'Bran flakes'],
  },
  {
    riddle: 'What flies high until it runs away?',
    answers: ['A lost helium balloon', 'A kite in a windstorm', 'My weekend budget'],
  },
];

export function formatSmugOwlsRiddle(
  leftText: string,
  conjunctionText: string,
  rightText: string
): string {
  return `${SMUG_OWLS_ANCHORS.left} ${leftText.trim()} ${conjunctionText.trim()} ${rightText.trim()}${SMUG_OWLS_ANCHORS.right}`;
}
