import React from 'react';
import {
  BookOpen,
  Handshake,
  PenTool,
  Trophy,
} from 'lucide-react';
import type { GameDefinition } from '../../types/game';
import {
  getMotifClass,
  type GameTheme,
} from '../../utils/gameThemes';

export interface WhiteboardExampleLine {
  label?: string;
  text: string;
  color?: string;
  strikethrough?: boolean;
  highlight?: boolean;
}

export interface GameWhiteboardExample {
  eyebrow: string;
  title: string;
  lines: WhiteboardExampleLine[];
  footnote: string;
}

/**
 * Tailored dry-erase whiteboard example for every single one of the 33 games.
 * Keeps examples accurate to catalog.json while giving every rulebook a lively tabletop sample.
 */
export const GAME_WHITEBOARD_EXAMPLES: Record<string, GameWhiteboardExample> = {
  'back-to-back': {
    eyebrow: 'Sample Round · Mystery Word: CAMPFIRE',
    title: '5 Shuffled Clue Boards',
    lines: [
      { label: 'Flip #1', text: "S'MORES", color: '#1D4ED8' },
      { label: 'Flip #2', text: 'TENT  →  Team shouts "CAMPFIRE!" (+1 pt)', color: '#047857', highlight: true },
      { label: 'Hidden #3', text: 'Bonus guess: "SMOKE?"  →  MATCH! (+2 pts total!)', color: '#B45309', highlight: true },
    ],
    footnote: 'Guessing early leaves hidden boards for the double-point Back-to-Back Bonus!',
  },
  balderdash: {
    eyebrow: 'Sample Round · Obscure Word: AGLET',
    title: 'Shuffled Choices & Votes',
    lines: [
      { label: 'Choice #1', text: 'A tiny ceremonial cheese fork  (Bluff · 2 votes = +2 pts)', color: '#9F1239' },
      { label: 'Choice #2', text: 'The plastic tip on a shoelace  (REAL TRUTH · +2 pts)', color: '#047857', highlight: true },
      { label: 'Choice #3', text: 'A baby mountain owl  (Bluff · 1 vote = +1 pt)', color: '#B45309' },
    ],
    footnote: 'Vote secretly on your whiteboard—never vote for your own bluff!',
  },
  'blank-slate': {
    eyebrow: 'Sample Cue · SNOW _____',
    title: 'Flip Whiteboards & Group Matches',
    lines: [
      { label: 'Maya + Leo', text: 'BALL  +  BALL   →   Exact Pair! (+3 pts each)', color: '#047857', highlight: true },
      { label: 'Sam + Kai + Jo', text: 'MAN  × 3   →   Crowd Match (+1 pt each)', color: '#1D4ED8' },
      { label: 'Alex', text: 'CONE   →   Unique word (0 pts)', color: '#64748B', strikethrough: true },
    ],
    footnote: 'Aim to match exactly ONE friend—not everyone and not nobody!',
  },
  boggle: {
    eyebrow: 'Sample 4×4 Shake · 3:00 Timer',
    title: 'Cross Off Duplicates, Score Unique Words',
    lines: [
      { label: '5 letters', text: 'SPARK   →   Unique find! (+2 pts)', color: '#047857', highlight: true },
      { label: '4 letters', text: 'SPOT   →   Shared with Sam (0 pts)', color: '#BE123C', strikethrough: true },
      { label: '6 letters', text: 'PLANET   →   Unique find! (+3 pts)', color: '#1D4ED8', highlight: true },
    ],
    footnote: 'Qu counts as 2 letters. Only words nobody else wrote survive!',
  },
  cartographers: {
    eyebrow: 'Sample Season · Spring (Goals A + B)',
    title: 'Kingdom Whiteboard Tally',
    lines: [
      { label: 'Goal A', text: 'Forests touching edge squares  →  +9 ★', color: '#047857' },
      { label: 'Goal B', text: 'Farms next to Water squares  →  +8 ★', color: '#1D4ED8' },
      { label: 'Coins / Storms', text: '3 Gold Coins (+3 ★)  −  1 Storm gap (−1 ★)  =  19 ★', color: '#B45309', highlight: true },
    ],
    footnote: 'Gold Coins pay +1 ★ in EVERY remaining season—surround those Mountains early!',
  },
  'catch-phrase': {
    eyebrow: 'Sample Pass · Phrase: ICE CREAM',
    title: 'Rapid Clues Before the Buzzer',
    lines: [
      { label: 'Allowed', text: '"Cold scoop in a waffle cone—vanilla or chocolate!"', color: '#047857', highlight: true },
      { label: 'Forbidden', text: '"Rhymes with nice beam" or "Starts with I"', color: '#BE123C', strikethrough: true },
      { label: 'Guessed!', text: 'Tap NEXT and pass phone left to the rival team FAST!', color: '#C2410C' },
    ],
    footnote: 'Hold the phone when the buzzer blares = the other team scores +1 pt!',
  },
  'the-chameleon': {
    eyebrow: 'Sample Grid: ANIMALS · Secret Word: B3 TIGER',
    title: 'Compare 1-Word Clues on Whiteboards',
    lines: [
      { label: 'Detective 1', text: 'STRIPES   (specific, not too obvious)', color: '#047857' },
      { label: 'Detective 2', text: 'JUNGLE   (fits Tiger cleanly)', color: '#1D4ED8' },
      { label: 'Chameleon?', text: 'PAWS   (hmm... could fit almost any animal!)', color: '#BE123C', highlight: true },
    ],
    footnote: 'If the Chameleon gets caught, they still get 1 last shot to guess B3 TIGER!',
  },
  codenames: {
    eyebrow: 'Sample Turn · Red Spymaster Clue',
    title: 'Link Multiple Words With One Clue',
    lines: [
      { label: 'Spymaster', text: 'OCEAN — 3   (linking WHALE, CORAL, SUBMARINE)', color: '#B91C1C', highlight: true },
      { label: 'Guesses', text: 'WHALE ✓ · CORAL ✓ · SUBMARINE ✓ (+1 bonus guess optional!)', color: '#047857' },
      { label: 'Watch Out!', text: 'Touch the charcoal TRAPDOOR tile = instant loss!', color: '#1F2430' },
    ],
    footnote: 'Spymasters keep a total poker face once their 1-word + number clue is given!',
  },
  cranium: {
    eyebrow: 'Sample 60s Card · 4 Clay-Free Decks',
    title: 'Beat the Clock, Roll the Color Die',
    lines: [
      { label: 'Creative Cat', text: 'Sketch "SKATEBOARD" with your eyes closed!', color: '#1D4ED8' },
      { label: 'Word Worm', text: 'Spell "PENGUIN" backwards: N-I-U-G-N-E-P ✓', color: '#B45309', highlight: true },
      { label: 'Star Performer', text: 'Hum "Happy Birthday" without saying a single word!', color: '#047857' },
    ],
    footnote: 'Beat your card → roll the Color Die → leap toward Cranium Central!',
  },
  'cross-clues': {
    eyebrow: 'Sample Coordinate · Secret Card: A1',
    title: 'Col A (BEAR) + Row 1 (DOCTOR)',
    lines: [
      { label: 'Your Clue', text: 'Say 1 word: "VET!"', color: '#1D4ED8', highlight: true },
      { label: 'Team Guesses', text: '"Animal doctor... Col A BEAR + Row 1 DOCTOR = A1!"', color: '#047857' },
      { label: 'Result', text: 'A1 Solved! Draw a fresh secret coordinate immediately.', color: '#B45309' },
    ],
    footnote: 'No turn order! Jump in whenever you spot a brilliant 1-word link.',
  },
  decrypto: {
    eyebrow: 'Sample Code · Keywords #1 APPLE · #3 TRAIN · #4 PIANO',
    title: 'Secret 3-Digit Code: 4 - 1 - 3',
    lines: [
      { label: 'Clue #1 (4)', text: '"KEYS"   →   Matches #4 PIANO', color: '#1D4ED8' },
      { label: 'Clue #2 (1)', text: '"CIDER"   →   Matches #1 APPLE', color: '#047857' },
      { label: 'Clue #3 (3)', text: '"CABOOSE"   →   Matches #3 TRAIN  →  Decoded 4-1-3!', color: '#B45309', highlight: true },
    ],
    footnote: 'Keep clues fresh each round so rival spies cannot intercept your pattern!',
  },
  drawful: {
    eyebrow: 'Sample Whiteboard · Secret Prompt: SKATER CAT',
    title: 'Spotlight Doodle & Vote for Real Title',
    lines: [
      { label: 'Title A', text: '"FELINE HAWK"   (Fake bluff · fooled 2 friends = +1,000)', color: '#B45309' },
      { label: 'Title B', text: '"SKATER CAT"   (REAL PROMPT · +1,000 + Artist +500/vote)', color: '#047857', highlight: true },
      { label: 'Title C', text: '"BAD HAIR DAY"   (Fake bluff)', color: '#64748B' },
    ],
    footnote: 'Bad drawings make the funniest fake titles—no letters or numbers allowed!',
  },
  'fake-artist-goes-to-new-york': {
    eyebrow: 'Sample Canvas · Category: FOOD · Secret: PIZZA',
    title: '1 Marker Stroke Per Turn (2 Rounds)',
    lines: [
      { label: 'Real Artists', text: 'Blue draws triangle · Gold draws crust · Green adds dots', color: '#047857' },
      { label: 'Fake Artist', text: 'Coral adds a hesitant wavy squiggle off to the side...', color: '#BE123C', highlight: true },
      { label: 'Final Vote', text: 'Caught Coral! Coral guesses "PIZZA?" → Fake escapes if right!', color: '#B45309' },
    ],
    footnote: 'Don’t make the drawing TOO obvious on Round 1 or the Fake Artist will figure it out!',
  },
  fishbowl: {
    eyebrow: 'Same Clue Slip · "PENGUIN" Across 3 Rounds',
    title: 'Watch Inside Jokes Evolve!',
    lines: [
      { label: 'Rd 1 · Describe', text: '"Tuxedo bird that waddles on ice in Antarctica!"', color: '#1D4ED8' },
      { label: 'Rd 2 · Charades', text: '(Tucks arms in and waddles dramatically in silence)', color: '#047857' },
      { label: 'Rd 3 · One Word', text: '"WADDLE!"   →   Instant team shout: "PENGUIN!" (+1 pt)', color: '#B45309', highlight: true },
    ],
    footnote: 'Empty the bowl mid-turn? Pause leftover seconds and carry them into the next Round!',
  },
  'herd-mentality': {
    eyebrow: 'Sample Prompt · "Best Pizza Topping?"',
    title: 'Think Like the Herd—Dodge the Pink Cow!',
    lines: [
      { label: '4 Players', text: 'PEPPERONI   →   Strict majority! (+1 Cow each)', color: '#047857', highlight: true },
      { label: '2 Players', text: 'MUSHROOMS   →   Matched a buddy (safe, 0 Cows)', color: '#1D4ED8' },
      { label: '1 Lone Player', text: 'ANCHOVIES   →   Only oddball! Takes the PINK COW!', color: '#BE185D', highlight: true },
    ],
    footnote: 'First to 8 Cows WITHOUT the Pink Cow wins! Taking too long? Everyone yells "MOO!"',
  },
  'invisible-ink': {
    eyebrow: 'Sample Question · "What color is it?" (Secret: BANANA)',
    title: 'Write 1 Letter at a Time Until "FREEZE!"',
    lines: [
      { label: 'Scribe Writes', text: 'Y  ·  E  ·  L  ·  L  [ teammate yells "FREEZE!" ]', color: '#1D4ED8', highlight: true },
      { label: 'Smart Play', text: 'Stopping early hides the rest of the clue from rivals!', color: '#047857' },
      { label: 'Guessing', text: 'Spell B-A-N-A-N-A . (period!) aloud letter-by-letter to win!', color: '#B45309' },
    ],
    footnote: 'Scribe taps the table for each right letter, or raises a hand on the first wrong letter.',
  },
  'just-one': {
    eyebrow: 'Sample Word · VOLCANO (Guesser Looks Away)',
    title: 'Duplicates Cancel Out Before Revealing!',
    lines: [
      { label: 'Player 1 & 2', text: 'LAVA  +  LAVA   →   Identical! Both flipped down!', color: '#BE123C', strikethrough: true },
      { label: 'Player 3', text: 'POMPEII   →   Unique clue survives!', color: '#047857', highlight: true },
      { label: 'Player 4', text: 'ERUPT   →   Unique clue survives! Guesser nails VOLCANO!', color: '#1D4ED8', highlight: true },
    ],
    footnote: 'A clever second-tier clue beats the obvious word everyone else will write!',
  },
  'master-word': {
    eyebrow: 'Sample Deduction · 7 Rounds to Crack the Secret',
    title: 'Guide Marks How Many—Never Which!',
    lines: [
      { label: 'Round 1 Clues', text: 'OUTDOORS · METAL · ROUND   →   Guide: 2 Thumbs-Up!', color: '#1D4ED8' },
      { label: 'Round 2 Clues', text: 'CAMPING · COOKING · HOT   →   Guide: 3 Thumbs-Up!', color: '#047857', highlight: true },
      { label: 'Final Guess', text: '"CAST-IRON SKILLET!"   →   Team cracks the Master Word!', color: '#B45309', highlight: true },
    ],
    footnote: 'Test broad categories first, then triangulate from the Guide’s thumbs-up counts!',
  },
  'minute-to-win-it': {
    eyebrow: 'Sample 60s Blueprint · Cup Pyramid Sprint',
    title: 'Beat the Clock With Household Props',
    lines: [
      { label: 'The Stunt', text: 'Stack 10 plastic cups into a pyramid & collapse them back!', color: '#B45309', highlight: true },
      { label: 'The Clock', text: '60 seconds on the game-show timer—1, 2, 3, GO!', color: '#BE123C' },
      { label: 'Victory', text: 'Beat the buzzer = +1 pt (or lock in a Team All-Play bonus!)', color: '#047857' },
    ],
    footnote: 'Test your footing and clear breakables first—speed + steady hands win the night!',
  },
  monsdrawsity: {
    eyebrow: 'Sample Sketch · 20s Witness Peek + 2:00 Draw',
    title: 'Sketch the Monster From Memory!',
    lines: [
      { label: 'Witness Says', text: '"Round purple polka-dot body, 3 eyes, wearing tiny boots!"', color: '#6D28D9', highlight: true },
      { label: 'Artists Draw', text: 'Everyone sketches on whiteboards and asks rapid follow-up Qs!', color: '#1D4ED8' },
      { label: 'Reveal & Vote', text: 'Compare drawings to the real monster—best match scores +2!', color: '#047857' },
    ],
    footnote: 'Even hilariously wrong sketches earn laughs—details like colors and legs win votes!',
  },
  pictionary: {
    eyebrow: 'Sample Turn · Category: ACTION (60s Timer)',
    title: 'Sketch Fast—Zero Talking or Letters!',
    lines: [
      { label: 'Allowed', text: 'Stick figures, arrows, ears/eyes symbols, rapid erasing', color: '#047857', highlight: true },
      { label: 'Forbidden', text: 'No letters, no numbers, no mouthing words or gestures!', color: '#BE123C', strikethrough: true },
      { label: 'All-Play!', text: 'Starred space = ALL teams sketch the same prompt at once!', color: '#B45309' },
    ],
    footnote: 'Guess it before 0:00 → roll the die and race toward the Finish square!',
  },
  'prove-it': {
    eyebrow: 'Sample Dare · "Name US States in 30 Seconds"',
    title: 'Bid Boldly, Then Back YES or NO!',
    lines: [
      { label: 'Auction Bids', text: 'Sam bids 12  →  Maya raises to 18!  →  "PROVE IT!"', color: '#B45309', highlight: true },
      { label: 'Crowd Votes', text: 'Everyone flips whiteboard: YES (+2 if Maya hits 18) or NO', color: '#1D4ED8' },
      { label: 'Showdown', text: 'Maya rattles off 19 states → Maya +3 pts & YES voters +2!', color: '#047857', highlight: true },
    ],
    footnote: 'Never overbid by too much—failing your own dare pays everyone who voted NO!',
  },
  qwixx: {
    eyebrow: 'Sample Roll · White Dice 4+3=7 · Red 5 · Blue 2',
    title: 'Cross Numbers Left-to-Right (No Going Back!)',
    lines: [
      { label: 'Everyone May', text: 'Cross 7 (sum of the 2 White dice) in ANY single colored row', color: '#1D4ED8' },
      { label: 'Active Roller', text: 'May ALSO cross White + Color (e.g., Red 4+5 = 9!)', color: '#B91C1C', highlight: true },
      { label: 'Lock a Row', text: '5+ crosses in a row → cross the rightmost end + 🔒 (+1 bonus!)', color: '#047857', highlight: true },
    ],
    footnote: 'Active player takes neither action? Mark 1 Penalty (−5 pts). 4 penalties ends the game!',
  },
  'railroad-ink': {
    eyebrow: 'Sample Round · 4 Route Dice on Your 7×7 Grid',
    title: 'Connect Highway & Railway Exits!',
    lines: [
      { label: 'Draw All 4', text: 'Sketch every rolled Highway & Rail tile touching your network', color: '#1D4ED8' },
      { label: 'Special Routes', text: 'Use up to 3 Special Overpass/Junction tiles all game (1/round)', color: '#B45309', highlight: true },
      { label: 'Final Score', text: 'Connected Exits + Longest Road/Rail + Center 3×3 − Dead Ends', color: '#047857' },
    ],
    footnote: 'Keep track of loose dead-end tracks—every open stub costs −1 pt at the end!',
  },
  'say-anything': {
    eyebrow: 'Sample Prompt · "What’s the best superpower for errands?"',
    title: 'Tailor Your Answer to the Judge!',
    lines: [
      { label: 'Maya Writes', text: '"Teleporting straight to the front of checkout lines"', color: '#1D4ED8', highlight: true },
      { label: 'Leo Writes', text: '"Always getting a front-row parking spot"', color: '#047857' },
      { label: 'Betting', text: 'Judge secretly picks Maya → Star tokens on Maya score +1 each!', color: '#B45309', highlight: true },
    ],
    footnote: 'Play to the Judge’s personality—and split or stack your 2 Star Tokens wisely!',
  },
  scattergories: {
    eyebrow: 'Sample Roll · Letter "S" · 3:00 Timer',
    title: 'Unique Answers Score (+1 for Alliteration!)',
    lines: [
      { label: '1. Breakfast', text: 'Sourdough   →   Unique! (+1 pt)', color: '#047857' },
      { label: '2. Animal', text: 'Shark   →   Duplicate with Sam (0 pts)', color: '#BE123C', strikethrough: true },
      { label: '3. Vacation', text: 'Sunny Santorini   →   Alliteration bonus! (+2 pts)', color: '#1D4ED8', highlight: true },
    ],
    footnote: 'Skip articles like "The" or "A"—creative double-letter answers steal the lead!',
  },
  taboo: {
    eyebrow: 'Sample Card · Target: COFFEE (60s Timer)',
    title: 'Describe Without Saying the 5 Forbidden Words!',
    lines: [
      { label: 'FORBIDDEN', text: 'Bean · Morning · Mug · Caffeine · Espresso', color: '#BE123C', strikethrough: true },
      { label: 'Clever Clue', text: '"Hot dark drink baristas pour at Starbucks—latte or decaf!"', color: '#047857', highlight: true },
      { label: 'Rival Buzzer', text: 'Slip up on a forbidden word → BUZZ! Rival team gets +1 pt!', color: '#B45309' },
    ],
    footnote: 'Keep an opponent peeking over your shoulder ready on the buzzer for peak comedy!',
  },
  taskmaster: {
    eyebrow: 'Sample Envelope · Wax-Sealed Living Room Task',
    title: 'Read Every Word Carefully—Impress the Judge!',
    lines: [
      { label: 'The Task', text: '"Build the tallest freestanding tower using 1 sheet of paper."', color: '#B91C1C', highlight: true },
      { label: 'Loophole?', text: 'All information is on the task—creative twists win bonus love!', color: '#B45309' },
      { label: 'Podium Pts', text: 'Taskmaster awards 5 · 4 · 3 · 2 · 1 pts (and dramatic commentary!)', color: '#047857' },
    ],
    footnote: 'Your time starts... NOW! Keep an eye on every technical rule in the prompt.',
  },
  telestrations: {
    eyebrow: 'Sample Chain · Alternate Draw → Guess → Draw!',
    title: 'Watch an Innocent Word Mutate!',
    lines: [
      { label: '1. Start Word', text: '"HOT DOG"', color: '#1D4ED8' },
      { label: '2. Sketch → Guess', text: 'Draws a panting puppy in the sun → Neighbor guesses "SUNBURN PUPPY"', color: '#B45309', highlight: true },
      { label: '3. Final Reveal', text: 'Ends up as "BEACH WOLF" — everyone loses it laughing!', color: '#BE123C' },
    ],
    footnote: 'Pass simultaneously around the circle—awful stick figures are the secret ingredient!',
  },
  'top-ten': {
    eyebrow: 'Sample Prompt · "Gifts to Bring a Host" (1 = Worst · 10 = Best)',
    title: 'Act Out Your Secret Intensity Number!',
    lines: [
      { label: 'Secret #2', text: '"Half-eaten gas-station tuna sandwich"', color: '#BE123C' },
      { label: 'Secret #6', text: '"Nice scented candle from Target"', color: '#B45309' },
      { label: 'Secret #9', text: '"Warm homemade sourdough + fancy olive oil!"', color: '#047857', highlight: true },
    ],
    footnote: 'Cap’ten ranks everyone from lowest (1) to highest (10)—every out-of-order flip costs 1 life!',
  },
  wavelength: {
    eyebrow: 'Sample Spectrum · COLD  ◀━━━━━━▶  HOT (Target ~75%)',
    title: 'Dial Your Clue Right Onto the Bullseye!',
    lines: [
      { label: 'Psychic Clue', text: '"SAUNA"  (hot, but not quite "SURFACE OF THE SUN"!)', color: '#1D4ED8', highlight: true },
      { label: 'Team Spins', text: 'Lands squarely on the narrow 4-pt Bullseye wedge!', color: '#047857', highlight: true },
      { label: 'Rival Bonus', text: 'Opponents guess Left or Right before reveal for +1 steal pt!', color: '#B45309' },
    ],
    footnote: 'Debate the nuance aloud—half the magic is arguing where "Soup" sits vs "Lava"!',
  },
  'wits-and-ventures': {
    eyebrow: 'Sample Question · "How many keys are on a standard piano?"',
    title: 'Line Up Whiteboards Low-to-High & Invest!',
    lines: [
      { label: 'Sorted Boards', text: '64 (3:1)  ·  80 (2:1)  ·  92 (2:1)  ·  120 (3:1)', color: '#1D4ED8' },
      { label: 'Real Answer', text: '88 keys! Closest WITHOUT going over = 80 (pays 2:1!)', color: '#047857', highlight: true },
      { label: 'All Too High?', text: 'The "All Too High" 6:1 slot sweeps the table!', color: '#B45309' },
    ],
    footnote: 'You don’t need to know trivia—just bet your chips on whoever’s estimate looks smartest!',
  },
  'word-bridges': {
    eyebrow: 'Sample Bridge · OCEAN  ⟷  BED',
    title: 'Count 3–2–1 & Reveal Matching Bridge Words!',
    lines: [
      { label: 'Try #1', text: 'Partner A: "WATER"   vs   Partner B: "WAVE"   (Not a match—keep going!)', color: '#B45309' },
      { label: 'New Pair', text: 'Now bridge WATER  ⟷  WAVE...', color: '#1D4ED8' },
      { label: 'Try #2', text: '3–2–1: Both reveal "SURF"!  →  BRIDGE COMPLETE!', color: '#047857', highlight: true },
    ],
    footnote: 'Converge inward step-by-step until both partners write the exact same Golden Keystone!',
  },
};

export function getWhiteboardExample(game: GameDefinition): GameWhiteboardExample {
  return (
    GAME_WHITEBOARD_EXAMPLES[game.id] || {
      eyebrow: `Sample Round · ${game.title}`,
      title: 'Quick Table Walkthrough',
      lines: [
        { label: 'Step 1', text: game.cardRules.howToPlay[0] || game.tagline, color: '#1D4ED8' },
        {
          label: 'Goal',
          text: game.cardRules.scoringAndWin[0] || 'Have fun and rack up points!',
          color: '#047857',
          highlight: true,
        },
      ],
      footnote: game.cardRules.appCompanionTip,
    }
  );
}

/**
 * Splits a rule sentence at its natural lead-in bold prefix or colon
 * so numbered steps have punchy visual rhythm while preserving 100% of text.
 */
export function renderBoldLeadIn(
  step: string,
  renderInline: (text: string) => React.ReactNode[],
  accentColor: string
): React.ReactNode {
  const leadingBold = step.match(/^\*\*([^*]+)\*\*\s*(.*)$/);
  if (leadingBold) {
    return (
      <>
        <span
          className="font-extrabold tracking-tight"
          style={{ color: accentColor }}
        >
          {leadingBold[1]}
        </span>{' '}
        <span>{renderInline(leadingBold[2])}</span>
      </>
    );
  }
  return renderInline(step);
}

interface RulebookCoverHeaderProps {
  game: GameDefinition;
  theme: GameTheme;
}

export function RulebookCoverHeader({ game, theme }: RulebookCoverHeaderProps) {
  const motifClass = getMotifClass(theme.motif);

  return (
    <section
      className="relative overflow-hidden rounded-2xl border-2 shadow-xs"
      style={{
        background: theme.gradient,
        borderColor: theme.primaryDark,
      }}
    >
      {/* Subtle per-game motif + Risograph grain */}
      <div className={`pointer-events-none absolute inset-0 ${motifClass} motif-on-dark`} />
      <div className="pointer-events-none absolute inset-0 riso-grain opacity-75" />

      {/* Sleek compact Rulebook Ribbon Strip (keeps the bespoke illustration right above the fold!) */}
      <div className="relative z-10 px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span
            className="stamp-badge px-2.5 py-0.5 text-[11px] bg-[#FFFDF9] shadow-xs shrink-0"
            style={{ color: theme.primaryDark, borderColor: theme.primary }}
          >
            Rulebook #{String(game.number).padStart(2, '0')}
          </span>
          <span className="inline-flex items-center gap-1.5 text-white font-display text-sm sm:text-base font-extrabold tracking-tight drop-shadow-2xs">
            <BookOpen className="w-4 h-4 shrink-0 text-white/90" />
            <span>Official Tabletop Rulebook</span>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-extrabold bg-[#FFFDF9] text-[#221D1A] shadow-xs">
            <PenTool className="w-3.5 h-3.5 shrink-0" style={{ color: theme.primary }} />
            {game.supplies.whiteboards}
          </span>
          <span
            className="inline-flex items-center px-2.5 py-1 rounded-xl text-xs font-extrabold shadow-xs"
            style={{
              backgroundColor: theme.accent,
              color: theme.accentText,
            }}
          >
            {game.difficulty}
          </span>
          {(game.hasCoopMode || game.mode === 'Cooperative') && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-extrabold bg-[#ECFDF5] text-[#065F46] border border-[#6EE7B7] shadow-xs">
              <Handshake className="w-3.5 h-3.5 shrink-0" />
              {game.mode === 'Cooperative' ? 'Co-op Game' : 'Includes Co-op'}
            </span>
          )}
        </div>
      </div>
    </section>
  );
}

interface RulebookSectionHeaderProps {
  icon: React.ReactNode;
  title: string;
  handNote?: string;
  theme: GameTheme;
  badgeText?: string;
}

export function RulebookSectionHeader({
  icon,
  title,
  handNote,
  theme,
  badgeText,
}: RulebookSectionHeaderProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
      <div className="flex items-center gap-2.5 min-w-0">
        <span
          className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 shadow-xs"
          style={{ backgroundColor: theme.primary, color: theme.primaryText }}
        >
          {icon}
        </span>
        <div className="min-w-0">
          <h3
            className="font-display text-lg sm:text-xl font-extrabold leading-tight"
            style={{ color: theme.ink }}
          >
            {title}
          </h3>
          {handNote && (
            <p
              className="font-hand text-base leading-none mt-0.5"
              style={{ color: theme.primaryDark }}
            >
              {handNote}
            </p>
          )}
        </div>
      </div>
      {badgeText && (
        <span
          className="px-2.5 py-1 rounded-full text-[11px] font-extrabold uppercase tracking-wider border"
          style={{
            backgroundColor: theme.badgeBg,
            color: theme.badgeText,
            borderColor: theme.border,
          }}
        >
          {badgeText}
        </span>
      )}
    </div>
  );
}

interface ScorepadWinningCardProps {
  scoringRules: string[];
  theme: GameTheme;
  renderInline: (text: string) => React.ReactNode[];
}

export function ScorepadWinningCard({
  scoringRules,
  theme,
  renderInline,
}: ScorepadWinningCardProps) {
  return (
    <section
      className="scorepad-paper relative rounded-2xl border-2 overflow-hidden shadow-sm"
      style={{ borderColor: theme.border }}
    >
      {/* Top tally-pad header bar */}
      <div
        className="px-4 sm:px-5 py-3 flex items-center justify-between gap-2 border-b-2"
        style={{
          backgroundColor: theme.badgeBg,
          borderColor: theme.border,
        }}
      >
        <div className="flex items-center gap-2">
          <span
            className="w-7 h-7 rounded-lg flex items-center justify-center shadow-xs"
            style={{ backgroundColor: theme.primary, color: theme.primaryText }}
          >
            <Trophy className="w-4 h-4" />
          </span>
          <div>
            <h3
              className="font-display text-base sm:text-lg font-extrabold leading-none"
              style={{ color: theme.ink }}
            >
              Scorepad &amp; How to Win
            </h3>
            <p className="font-hand text-sm leading-none mt-0.5" style={{ color: theme.badgeText }}>
              Official Tabletop Tally Sheet
            </p>
          </div>
        </div>
        <span
          className="stamp-badge px-2.5 py-0.5 text-[10px]"
          style={{ color: theme.primaryDark, borderColor: theme.primary }}
        >
          Victory Rules
        </span>
      </div>

      {/* Ruled sheet body with red ledger margin */}
      <div className="relative px-4 sm:px-6 py-4">
        <div
          aria-hidden="true"
          className="pointer-events-none hidden sm:block absolute left-10 top-0 bottom-0 w-[1.5px] bg-[#F43F5E]/25"
        />
        <ul className="space-y-3 sm:pl-7">
          {scoringRules.map((rule, idx) => (
            <li
              key={idx}
              className="flex items-start gap-2.5 text-sm sm:text-[15px] leading-relaxed"
              style={{ color: theme.ink }}
            >
              <span
                className="w-5 h-5 rounded-md text-[11px] font-black flex items-center justify-center shrink-0 mt-0.5 shadow-xs"
                style={{
                  backgroundColor: idx === scoringRules.length - 1 ? theme.accent : theme.primary,
                  color: idx === scoringRules.length - 1 ? theme.accentText : theme.primaryText,
                }}
              >
                {idx === scoringRules.length - 1 ? '★' : idx + 1}
              </span>
              <span className="flex-1">{renderInline(rule)}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

interface CoopTwistBannerProps {
  game: GameDefinition;
  renderInline: (text: string) => React.ReactNode[];
}

export function CoopTwistBanner({ game, renderInline }: CoopTwistBannerProps) {
  if (!game.hasCoopMode && game.mode !== 'Cooperative') return null;

  // Pull any Co-op bullet from scoringAndWin if present, otherwise use a friendly team callout
  const coopLine =
    game.cardRules.scoringAndWin.find((line) => /co-op/i.test(line)) ||
    (game.mode === 'Cooperative'
      ? `Everyone plays on **one united team** in ${game.title}—communicate cleanly, celebrate clutch plays, and aim for the top team rank together!`
      : `Want a chill team vibe? Toggle **Co-op Mode** inside the Play tab to team up against the game instead of competing!`);

  return (
    <section className="sticky-note-mint rounded-2xl p-4 sm:p-5 overflow-hidden">
      <div className="flex items-start gap-3">
        <span className="w-10 h-10 rounded-xl bg-[#047857] text-white flex items-center justify-center shrink-0 shadow-xs">
          <Handshake className="w-5 h-5" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <span className="font-display text-base sm:text-lg font-extrabold text-[#064E3B]">
              {game.mode === 'Cooperative' ? 'All-Together Co-op Adventure' : 'Built-In Co-op Twist!'}
            </span>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-[#047857] text-white">
              Team Mode
            </span>
          </div>
          <p className="text-sm text-[#065F46] leading-relaxed">
            {renderInline(coopLine)}
          </p>
        </div>
      </div>
    </section>
  );
}
