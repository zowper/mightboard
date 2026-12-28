import React from 'react';
import {
  Flag,
  Handshake,
  Trophy,
} from 'lucide-react';
import type {
  CanonicalScoringTable,
  GameDefinition,
} from '../../types/game';
import type { GameTheme } from '../../utils/gameThemes';
import type { WhiteboardExampleLine } from './RuleVignettes';

export type { WhiteboardExampleLine };

export interface GameWhiteboardExample {
  eyebrow: string;
  title?: string;
  lines: WhiteboardExampleLine[];
  footnote: string;
}

/**
 * Fallback dry-erase whiteboard examples for all 34 games (used only when
 * `game.rules.workedExample` is not yet populated). All entries use canonical
 * terminology and semantic `status` + `badge` fields (zero false "★ Winner" stamps).
 */
export const GAME_WHITEBOARD_EXAMPLES: Record<string, GameWhiteboardExample> = {
  'back-to-back': {
    eyebrow: 'Sample Round · Mystery Word: CAMPFIRE',
    title: '5 Shuffled Clue Boards',
    lines: [
      { label: 'Flip #1', text: "S'MORES", color: '#1D4ED8', status: 'neutral' },
      { label: 'Flip #2', text: 'TENT  →  Team shouts "CAMPFIRE!"', status: 'win', badge: '+1 pt' },
      { label: 'Hidden #3', text: 'Bonus guess: "SMOKE?"  →  Match!', status: 'win', badge: '+2 pts total' },
    ],
    footnote: 'Solving early leaves hidden boards for the double-point Back-to-Back bonus!',
  },
  balderdash: {
    eyebrow: 'Sample Round · Obscure Word: AGLET',
    title: 'Shuffled Choices & Votes',
    lines: [
      { label: 'Choice #1', text: 'A tiny ceremonial cheese fork (Bluff · 2 votes)', status: 'callout', badge: '+2 pts bluff' },
      { label: 'Choice #2', text: 'The plastic tip on a shoelace (Real Truth)', status: 'win', badge: 'Real Truth +2' },
      { label: 'Choice #3', text: 'A baby mountain owl (Bluff · 1 vote)', status: 'neutral' },
    ],
    footnote: 'Vote secretly on your whiteboard—never vote for your own bluff!',
  },
  'blank-slate': {
    eyebrow: 'Sample Cue · SNOW _____',
    title: 'Flip Whiteboards & Group Matches',
    lines: [
      { label: 'Maya + Leo', text: 'BALL  +  BALL  →  Exact Pair!', status: 'win', badge: '+3 pts each' },
      { label: 'Sam + Kai + Jo', text: 'MAN  × 3  →  Crowd Match', status: 'callout', badge: '+1 pt each' },
      { label: 'Alex', text: 'CONE  →  Unique word (0 pts)', status: 'cancelled', badge: 'No Match' },
    ],
    footnote: 'Aim to match exactly ONE friend—not everyone and not nobody!',
  },
  boggle: {
    eyebrow: 'Sample 4×4 Shake · 3:00 Timer',
    title: 'Cross Off Duplicates, Score Unique Words',
    lines: [
      { label: '5 letters', text: 'SPARK  →  Unique find!', status: 'win', badge: '+2 pts' },
      { label: '4 letters', text: 'SPOT  →  Shared with Sam', status: 'cancelled', badge: 'Duplicate' },
      { label: '6 letters', text: 'PLANET  →  Unique find!', status: 'win', badge: '+3 pts' },
    ],
    footnote: 'Qu counts as 2 letters. Only words nobody else wrote survive!',
  },
  cartographers: {
    eyebrow: 'Sample Season · Spring (Goals A + B)',
    title: 'Kingdom Whiteboard Tally',
    lines: [
      { label: 'Goal A', text: 'Forests touching edge squares  →  +9 ★', status: 'neutral' },
      { label: 'Goal B', text: 'Farms next to Water squares  →  +8 ★', status: 'neutral' },
      { label: 'Coins / Storms', text: '3 Coins (+3 ★) − 1 Storm gap (−1 ★) = 19 ★', status: 'win', badge: '19 ★ Total' },
    ],
    footnote: 'Coins pay +1 ★ in EVERY remaining season—surround those Mountains early!',
  },
  'catch-phrase': {
    eyebrow: 'Sample Pass · Phrase: ICE CREAM',
    title: 'Rapid Clues Before the Buzzer',
    lines: [
      { label: 'Allowed', text: '"Cold scoop in a waffle cone—vanilla or chocolate!"', status: 'win', badge: 'Legal Clue' },
      { label: 'Forbidden', text: '"Rhymes with nice beam" or "Starts with I"', status: 'cancelled', badge: 'Not Allowed' },
      { label: 'Guessed!', text: 'Tap GOT IT / NEXT and pass phone left fast!', status: 'callout', badge: 'Pass Left' },
    ],
    footnote: 'Hold the phone when the buzzer blares = the other team scores +1 pt!',
  },
  'the-chameleon': {
    eyebrow: 'Sample Grid: ANIMALS · Secret Word: B3 TIGER',
    title: 'Compare 1-Word Clues on Whiteboards',
    lines: [
      { label: 'Player 1', text: 'STRIPES  (specific, not too obvious)', status: 'neutral' },
      { label: 'Player 2', text: 'JUNGLE  (fits Tiger cleanly)', status: 'neutral' },
      { label: 'Chameleon?', text: 'PAWS  (hmm… fits almost any animal!)', status: 'warning', badge: 'Suspicious?' },
    ],
    footnote: 'If the Chameleon gets caught, they still get 1 last shot to guess B3 TIGER!',
  },
  codenames: {
    eyebrow: 'Sample Turn · Red Spymaster Clue',
    title: 'Link Multiple Words With One Clue',
    lines: [
      { label: 'Spymaster', text: 'OCEAN — 3  (linking WHALE, CORAL, SUBMARINE)', status: 'callout', badge: '1 Word + # ' },
      { label: 'Guesses', text: 'WHALE ✓ · CORAL ✓ · SUBMARINE ✓ (+1 optional bonus)', status: 'win', badge: '3 Found' },
      { label: 'Trapdoor!', text: 'Touch the charcoal Trapdoor tile = instant loss!', status: 'warning', badge: 'Instant Loss' },
    ],
    footnote: 'Spymasters keep a total poker face once their 1-word + number clue is given!',
  },
  cranium: {
    eyebrow: 'Sample 60s Card · 4 Clay-Free Decks',
    title: 'Beat the Clock, Roll the Color Die',
    lines: [
      { label: 'Creative Cat', text: 'Sketch "SKATEBOARD" with your eyes closed!', status: 'neutral' },
      { label: 'Word Worm', text: 'Spell "PENGUIN" backwards aloud: N-I-U-G-N-E-P', status: 'win', badge: 'Success!' },
      { label: 'Star Performer', text: 'Hum "Happy Birthday" without saying a single word!', status: 'neutral' },
    ],
    footnote: 'Beat your card → roll the Color Die → race toward Cranium Central!',
  },
  'cross-clues': {
    eyebrow: 'Sample Coordinate · Secret Card: A1',
    title: 'Col A (BEAR) + Row 1 (DOCTOR)',
    lines: [
      { label: 'Your Clue', text: 'Say 1 word: "VET!"', status: 'callout', badge: '1-Word Link' },
      { label: 'Team Guesses', text: '"Animal doctor… Col A BEAR + Row 1 DOCTOR = A1!"', status: 'win', badge: 'A1 Solved!' },
      { label: 'Next', text: 'Place A1 on the grid and draw a fresh coordinate.', status: 'neutral' },
    ],
    footnote: 'Jump in whenever you spot a sharp 1-word intersection between a Column and Row!',
  },
  decrypto: {
    eyebrow: 'Sample Code · Keywords #1 APPLE · #3 TRAIN · #4 PIANO',
    title: 'Secret 3-Digit Code: 4 - 1 - 3',
    lines: [
      { label: 'Clue #1 (4)', text: '"KEYS"  →  Matches #4 PIANO', status: 'neutral' },
      { label: 'Clue #2 (1)', text: '"CIDER"  →  Matches #1 APPLE', status: 'neutral' },
      { label: 'Clue #3 (3)', text: '"CABOOSE"  →  Matches #3 TRAIN  →  4-1-3!', status: 'win', badge: 'Decoded!' },
    ],
    footnote: 'Keep clues fresh each round so rival spies cannot intercept your pattern!',
  },
  drawful: {
    eyebrow: 'Sample Whiteboard · Secret Prompt: SKATER CAT',
    title: 'Spotlight Doodle & Vote for Real Title',
    lines: [
      { label: 'Title A', text: '"FELINE HAWK"  (Fake Title · fooled 2 friends)', status: 'callout', badge: '+1,000 pts' },
      { label: 'Title B', text: '"SKATER CAT"  (Real Prompt · +1,000 + Artist +500/vote)', status: 'win', badge: 'Real Prompt' },
      { label: 'Title C', text: '"BAD HAIR DAY"  (Fake Title)', status: 'neutral' },
    ],
    footnote: 'Goofy drawings make the funniest Fake Titles—no letters or numbers allowed!',
  },
  'fake-artist-goes-to-new-york': {
    eyebrow: 'Sample Canvas · Category: FOOD · Secret: PIZZA',
    title: '1 Marker Stroke Per Turn (2 Rounds)',
    lines: [
      { label: 'Real Artists', text: 'Blue draws triangle · Gold draws crust · Green adds dots', status: 'neutral' },
      { label: 'Fake Artist', text: 'Coral adds a hesitant wavy squiggle off to the side…', status: 'warning', badge: 'Sneaky Stroke?' },
      { label: 'Final Vote', text: 'Caught Coral! Coral gets 1 shot to guess "PIZZA" to escape.', status: 'callout', badge: 'Escape Guess' },
    ],
    footnote: "Don't make the drawing TOO obvious on Round 1 or the Fake Artist will figure it out!",
  },
  fishbowl: {
    eyebrow: 'Same Clue Slip · "PENGUIN" Across 3 Rounds',
    title: 'Watch Inside Jokes Evolve!',
    lines: [
      { label: 'Rd 1 · Describe', text: '"Tuxedo bird that waddles on ice in Antarctica!"', status: 'neutral' },
      { label: 'Rd 2 · Charades', text: '(Tucks arms in and waddles dramatically in silence)', status: 'neutral' },
      { label: 'Rd 3 · One Word', text: '"WADDLE!"  →  Instant team shout: "PENGUIN!"', status: 'win', badge: '+1 pt' },
    ],
    footnote: 'Empty the bowl mid-turn? Carry your leftover seconds straight into the next round!',
  },
  'herd-mentality': {
    eyebrow: 'Sample Prompt · "Best Pizza Topping?"',
    title: 'Think Like the Herd—Dodge the Pink Cow!',
    lines: [
      { label: '4 Players', text: 'PEPPERONI  →  Clear majority!', status: 'win', badge: '+1 Cow each' },
      { label: '2 Players', text: 'MUSHROOMS  →  Matched a buddy (safe, 0 Cows)', status: 'neutral' },
      { label: '1 Lone Player', text: 'ANCHOVIES  →  Sole oddball takes the Pink Cow!', status: 'warning', badge: 'Pink Cow!' },
    ],
    footnote: 'First to 8 Cows WITHOUT holding the Pink Cow wins!',
  },
  'invisible-ink': {
    eyebrow: 'Sample Secret Q · "What color is it?" (Object: BANANA)',
    title: 'Write 1 Letter at a Time Until "Freeze!"',
    lines: [
      { label: 'Scribe Writes', text: 'Y · E · L · L  [teammate yells "FREEZE!"]', status: 'callout', badge: 'Frozen Early!' },
      { label: 'Smart Play', text: 'Stopping early hides the rest of the clue from rivals.', status: 'neutral' },
      { label: 'Guessing', text: 'Spell B-A-N-A-N-A . (period!) aloud letter-by-letter to win!', status: 'win', badge: 'Case Solved!' },
    ],
    footnote: 'Keep your chosen Question secret from rivals—and always finish a winning guess with a period (.)!',
  },
  'just-one': {
    eyebrow: 'Sample Word · VOLCANO (Guesser Looks Away)',
    title: 'Duplicates Cancel Out Before Revealing!',
    lines: [
      { label: 'Players 1 & 2', text: 'LAVA + LAVA  →  Identical! Both hidden!', status: 'cancelled', badge: 'Cancelled' },
      { label: 'Player 3', text: 'POMPEII  →  Unique clue survives!', status: 'win', badge: 'Survives' },
      { label: 'Player 4', text: 'ERUPT  →  Unique clue survives! Guesser nails VOLCANO!', status: 'win', badge: '+1 Card' },
    ],
    footnote: 'Zero table talk while writing—a clever second-tier clue beats the obvious word!',
  },
  'master-word': {
    eyebrow: 'Sample Deduction · 7 Rounds to Crack the Secret',
    title: 'Guide Marks Only How Many Hot Clues—Never Which!',
    lines: [
      { label: 'Round 1 Clues', text: 'OUTDOORS · METAL · ROUND  →  Guide: 2 Hot Clues', status: 'neutral' },
      { label: 'Round 2 Clues', text: 'CAMPING · COOKING · HOT  →  Guide: 3 Hot Clues', status: 'callout', badge: '3 Hot Clues' },
      { label: 'Red Solution', text: '"CAST-IRON SKILLET!"  →  Team cracks the Master Word!', status: 'win', badge: 'Victory!' },
    ],
    footnote: 'Commit a Red Solution to guess—writing the exact Master Word as a normal clue loses instantly!',
  },
  'minute-to-win-it': {
    eyebrow: 'Sample 60s Blueprint · Cup Pyramid Sprint',
    title: 'Beat the Clock With Household Props',
    lines: [
      { label: 'The Stunt', text: 'Stack 10 plastic cups into a pyramid & collapse them back!', status: 'callout', badge: '60s Blueprint' },
      { label: 'The Clock', text: 'Beat the 60-second countdown before the buzzer blares!', status: 'neutral' },
      { label: 'Victory', text: 'Complete in time = +1 pt (enable ×2 Finale in Options!)', status: 'win', badge: '+1 pt' },
    ],
    footnote: 'Clear breakables and test your footing first—steady hands beat rushed spills!',
  },
  monsdrawsity: {
    eyebrow: 'Sample Sketch · 20s Witness Peek + 2:00 Draw',
    title: 'Sketch the Monster From Memory!',
    lines: [
      { label: 'Witness Says', text: '"Round purple polka-dot body, 3 eyes, wearing tiny boots!"', status: 'callout', badge: '20s Memory' },
      { label: 'Artists Draw', text: 'Everyone sketches on whiteboards and asks rapid follow-up Qs.', status: 'neutral' },
      { label: 'Reveal & Vote', text: 'Group Vote leader = +1 pt · Witness Pick = +1 pt!', status: 'win', badge: '+1 / +1 pts' },
    ],
    footnote: 'Matching both Group Vote and Witness Pick scores +2 pts (and gives the Witness +1 pt too)!',
  },
  pictionary: {
    eyebrow: 'Sample Turn · Category: ACTION (60s Timer)',
    title: 'Sketch Fast—Zero Talking or Letters!',
    lines: [
      { label: 'Allowed', text: 'Stick figures, arrows, visual puns, rapid erasing', status: 'win', badge: 'Allowed' },
      { label: 'Not Allowed', text: 'No letters, numbers, dashes, gestures, or sound-alike codes!', status: 'cancelled', badge: 'Forbidden' },
      { label: 'All-Play ▶', text: 'AP / ▶ turn = ALL teams sketch the same prompt at once!', status: 'callout', badge: 'All-Play ▶' },
    ],
    footnote: 'Play Quick Party scoring or expand Board Track & Die in Options for the classic race!',
  },
  'prove-it': {
    eyebrow: 'Sample Dare · "Name US States in 30 Seconds"',
    title: 'Blind Bids on Whiteboards, Then Crowd Backing!',
    lines: [
      { label: 'Blind Bids', text: 'Everyone flips at once: Sam 12 · Maya 18 (High Bidder!)', status: 'callout', badge: 'Secret Pitch' },
      { label: 'Crowd Backing', text: 'Others pick YES or NO (+1 pt if right; ×2 Bold Boost = +2 / −1)', status: 'neutral' },
      { label: 'Showdown', text: 'Maya hits 19 states → Maya +3 pts & YES backers +1 pt (+2 Boost)!', status: 'win', badge: 'Proved It!' },
    ],
    footnote: 'Overbid and fall short? You get 0 pts while every NO backer scores!',
  },
  qwixx: {
    eyebrow: 'Sample Roll · White Dice 4+3=7 · Red 5 · Blue 2',
    title: 'Cross Numbers Left-to-Right (No Going Back!)',
    lines: [
      { label: 'Everyone May', text: 'Cross 7 (sum of the 2 White dice) in ANY single colored row', status: 'neutral' },
      { label: 'Active Roller', text: 'May ALSO cross White + Color (e.g., Red 4+5 = 9!)', status: 'callout', badge: 'Bonus Action' },
      { label: 'Lock a Row', text: '5+ crosses in a row → cross the rightmost end + 🔒 (+1 cross!)', status: 'win', badge: 'Row Locked' },
    ],
    footnote: 'Active roller takes neither action? Mark 1 Penalty (−5 pts). 2 locks or 4 penalties ends the game!',
  },
  'railroad-ink': {
    eyebrow: 'Sample Round · 4 Route Dice on Your 7×7 Grid',
    title: 'Connect Highway & Railway Exits!',
    lines: [
      { label: 'Draw All 4', text: 'Sketch every rolled Highway & Rail tile touching your network', status: 'neutral' },
      { label: 'Special Routes', text: 'Use up to 3 Special 4-Way Junction / Hub tiles all game (1/round)', status: 'callout', badge: 'Max 3/Game' },
      { label: 'Final Score', text: 'Connected Exits + Longest Road/Rail + Center 3×3 − Dead Ends', status: 'win', badge: 'High Score' },
    ],
    footnote: 'Stations join Highways and Railways into one Exit Network—never connect Road straight into Rail!',
  },
  'say-anything': {
    eyebrow: 'Sample Prompt · "Best superpower for errands?"',
    title: 'Tailor Your Answer to the Judge!',
    lines: [
      { label: 'Maya Writes', text: '"Teleporting straight to the front of checkout lines"', status: 'callout', badge: 'Judge Pick' },
      { label: 'Leo Writes', text: '"Always getting a front-row parking spot"', status: 'neutral' },
      { label: 'Star Picks', text: 'Place 2 Star Tokens on answers → each Star on Maya scores +1 pt!', status: 'win', badge: '+1 pt / Star' },
    ],
    footnote: "Play to the Judge's personality—and split or stack your 2 Star Tokens wisely!",
  },
  scattergories: {
    eyebrow: 'Sample Roll · Letter "S" · 3:00 Timer',
    title: 'Unique Answers Score (+1 for Alliteration!)',
    lines: [
      { label: '1. Breakfast', text: 'Sourdough  →  Unique!', status: 'win', badge: '+1 pt' },
      { label: '2. Animal', text: 'Shark  →  Duplicate with Sam', status: 'cancelled', badge: 'Duplicate' },
      { label: '3. World City', text: 'San Salvador  →  Proper-name alliteration!', status: 'win', badge: '+2 pts' },
    ],
    footnote: 'Skip articles like "A", "An", or "The"—legitimate multi-word names & titles earn alliteration bonuses!',
  },
  'smug-owls': {
    eyebrow: 'Sample Riddle · "What has wings yet never flies?"',
    title: 'Slap Race & Smug Owl 3-Card Award',
    lines: [
      { label: 'Slap Order', text: 'Maya, Leo, Sam slap — Kai (last left) is the Smug Owl!', status: 'callout', badge: 'Smug Owl' },
      { label: 'Answers', text: 'Maya: "A Penguin!" · Leo: "A Buffalo!" · Sam: "A Theatre!"', status: 'neutral' },
      { label: 'Award 3 Cards', text: 'Kai gives 2 pts to Sam & 1 pt to Maya (3 pts total)!', status: 'win', badge: '2 + 1 pts' },
    ],
    footnote: '8 rounds total (1 Conjunction card per round) — most cards at the end wins!',
  },
  taboo: {
    eyebrow: 'Sample Card · Target: COFFEE (60s Timer)',
    title: 'Describe Without Saying the 5 Forbidden Words!',
    lines: [
      { label: 'Forbidden', text: 'Bean · Morning · Mug · Caffeine · Espresso', status: 'cancelled', badge: 'Off-Limits' },
      { label: 'Clever Clue', text: '"Hot dark drink baristas pour at Starbucks—latte or decaf!"', status: 'win', badge: '+1 pt' },
      { label: 'Rival Buzzer', text: 'Slip up on a forbidden word → BUZZ! Rival team gets +1 pt!', status: 'warning', badge: 'Buzz −1' },
    ],
    footnote: 'Keep an opponent peeking over your shoulder ready on the buzzer for peak comedy!',
  },
  taskmaster: {
    eyebrow: 'Sample Envelope · Wax-Sealed Living Room Task',
    title: 'Read Every Word Carefully—Impress the Judge!',
    lines: [
      { label: 'The Task', text: '"Build the tallest freestanding tower using 1 sheet of paper."', status: 'callout', badge: '2:00 Clock' },
      { label: 'Loophole?', text: 'All information is on the task—creative twists win bonus love!', status: 'neutral' },
      { label: 'Podium Pts', text: 'Taskmaster awards 5 · 4 · 3 · 2 · 1 pts with dramatic flair!', status: 'win', badge: '5–1 Podium' },
    ],
    footnote: 'Your time starts… NOW! Read every word closely for clever loopholes.',
  },
  telestrations: {
    eyebrow: 'Sample Chain · Alternate Draw → Guess → Draw!',
    title: 'Watch an Innocent Word Mutate!',
    lines: [
      { label: '1. Start Word', text: '"HOT DOG"', status: 'neutral' },
      { label: '2. Sketch → Guess', text: 'Draws a panting puppy in the sun → Neighbor guesses "SUNBURN PUPPY"', status: 'callout', badge: 'Mutating!' },
      { label: '3. Final Reveal', text: 'Ends up as "BEACH WOLF" — everyone loses it laughing!', status: 'win', badge: 'Big Reveal' },
    ],
    footnote: 'Pass simultaneously around the circle—awful stick figures are the secret ingredient!',
  },
  'top-ten': {
    eyebrow: 'Sample Prompt · "Host Gifts" (1 = Worst · 10 = Best)',
    title: 'Act Out Your Secret Intensity Number!',
    lines: [
      { label: 'Secret #2', text: '"Half-eaten gas-station tuna sandwich"', status: 'warning', badge: 'Low (#2)' },
      { label: 'Secret #6', text: '"Nice scented candle from Target"', status: 'neutral' },
      { label: 'Secret #9', text: '"Warm homemade sourdough + fancy olive oil!"', status: 'win', badge: 'High (#9)' },
    ],
    footnote: "Cap'ten ranks everyone low (1) to high (10)—any reveal lower than the previous one flips a Unicorn to Poop!",
  },
  wavelength: {
    eyebrow: 'Sample Spectrum · COLD ◀━━━━▶ HOT (Target: Warm–Hot)',
    title: 'Dial Your Clue Right Onto the Bullseye!',
    lines: [
      { label: 'Broadcaster', text: '"SAUNA"  (hot, but not quite "SURFACE OF THE SUN"!)', status: 'callout', badge: '1 Clue' },
      { label: 'Team Spins', text: 'Lands squarely on the narrow 4-pt Bullseye wedge!', status: 'win', badge: '+4 Bullseye' },
      { label: 'Rival Bonus', text: 'Opponents guess Left or Right before reveal (+1 pt if not a 4-pt hit)', status: 'neutral' },
    ],
    footnote: 'Debate the nuance aloud—half the magic is arguing where "Soup" sits vs "Lava"!',
  },
  'wits-and-ventures': {
    eyebrow: 'Sample Question · "How many keys on a standard piano?"',
    title: 'Sort Whiteboards Low-to-High & Invest Angel Tokens!',
    lines: [
      { label: 'Sorted Boards', text: '64 (4×)  ·  80 (3×)  ·  92 (3×)  ·  120 (4×)', status: 'callout', badge: 'Market Board' },
      { label: 'Real Answer', text: '88 keys! Closest WITHOUT going over = 80 (pays 3×!)', status: 'win', badge: '3× Return!' },
      { label: 'All Too High?', text: 'The "All Too High" 6× slot sweeps the Market Board!', status: 'neutral' },
    ],
    footnote: "You don't need trivia mastery—invest your Angel Tokens & coins on whoever's estimate looks sharpest!",
  },
  'word-bridges': {
    eyebrow: 'Sample Bridge · OCEAN ⟷ BED',
    title: 'Count 3–2–1 & Reveal Matching Bridge Words!',
    lines: [
      { label: 'Attempt 1', text: 'Partner A: "WATER" vs Partner B: "WAVE" (Not a match—keep going!)', status: 'neutral' },
      { label: 'New Pair', text: 'Now bridge WATER ⟷ WAVE…', status: 'callout', badge: 'Converge' },
      { label: 'Attempt 2', text: '3–2–1: Both reveal "SURF"!  →  BRIDGE MATCH!', status: 'win', badge: 'Bridge Match!' },
    ],
    footnote: 'Converge inward until both partners write the exact same Bridge Word (Golden Keystones are the 3 end-of-game cards)!',
  },
};

export function getWhiteboardExample(game: GameDefinition): GameWhiteboardExample {
  if (game.rules?.workedExample) {
    const ex = game.rules.workedExample;
    return {
      eyebrow: `Worked Example · ${ex.scenario}`,
      lines: ex.lines.map((l) => ({
        label: l.label,
        text: l.text,
        status: l.status ?? 'neutral',
        badge: l.badge,
      })),
      footnote: ex.takeaway,
    };
  }

  return (
    GAME_WHITEBOARD_EXAMPLES[game.id] || {
      eyebrow: `Worked Example · ${game.title}`,
      title: 'Quick Table Walkthrough',
      lines: [
        { label: 'Step 1', text: game.cardRules.howToPlay[0] || game.tagline, status: 'neutral' },
        {
          label: 'Goal',
          text: game.cardRules.scoringAndWin[0] || 'Have fun and rack up points!',
          status: 'win',
          badge: 'Goal',
        },
      ],
      footnote: game.cardRules.appCompanionTip,
    }
  );
}

/**
 * Splits a rule sentence at its natural lead-in bold prefix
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
        <span className="font-extrabold tracking-tight" style={{ color: accentColor }}>
          {leadingBold[1]}
        </span>{' '}
        <span>{renderInline(leadingBold[2])}</span>
      </>
    );
  }
  return renderInline(step);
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
    <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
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

export function CanonicalScoringTableView({
  table,
  theme,
  renderInline,
  compact = false,
}: {
  table: CanonicalScoringTable;
  theme: GameTheme;
  renderInline: (text: string) => React.ReactNode[];
  compact?: boolean;
}) {
  return (
    <div
      className={`rounded-xl border overflow-hidden ${compact ? 'mt-2.5' : 'mt-3.5'}`}
      style={{ borderColor: theme.border }}
    >
      <div
        className="px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-wider border-b"
        style={{
          backgroundColor: theme.badgeBg,
          color: theme.badgeText,
          borderColor: theme.border,
        }}
      >
        {table.title}
      </div>
      <div className="overflow-x-auto bg-[#FFFDF9]">
        <table className={`w-full text-left border-collapse ${compact ? 'text-xs' : 'text-xs sm:text-sm'}`}>
          <thead>
            <tr className="border-b" style={{ borderColor: theme.border, backgroundColor: theme.pageBg }}>
              {table.columns.map((col, idx) => (
                <th
                  key={idx}
                  className={`${compact ? 'py-1.5 px-2.5' : 'py-2 px-3'} text-[11px] font-extrabold uppercase tracking-wider`}
                  style={{ color: theme.ink }}
                >
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EDE4D5]">
            {table.rows.map((row, rIdx) => (
              <tr key={rIdx} className={rIdx % 2 === 1 ? 'bg-[#FBF6EC]/55' : ''}>
                {row.map((cell, cIdx) => (
                  <td
                    key={cIdx}
                    className={`${compact ? 'py-1.5 px-2.5' : 'py-2 px-3'} ${
                      cIdx === 0 ? 'font-bold' : ''
                    } text-[#221D1A]`}
                  >
                    {renderInline(cell)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

interface ScorepadWinningCardProps {
  endTrigger?: string;
  winCondition?: string;
  scoringRules: string[];
  inlineScoringTable?: CanonicalScoringTable;
  theme: GameTheme;
  renderInline: (text: string) => React.ReactNode[];
}

export function ScorepadWinningCard({
  endTrigger,
  winCondition,
  scoringRules,
  inlineScoringTable,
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
              Scoring &amp; How to Win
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

      {/* Ruled sheet body with ledger margin */}
      <div className="relative px-4 sm:px-6 py-4">
        <div
          aria-hidden="true"
          className="pointer-events-none hidden sm:block absolute left-10 top-0 bottom-0 w-[1.5px] bg-[#F43F5E]/25"
        />

        <div className="sm:pl-7 space-y-3">
          {/* Win Condition + Optional End Trigger Crown */}
          {(winCondition || endTrigger) && (
            <div
              className="rounded-xl p-3 border-2 space-y-1.5"
              style={{
                backgroundColor: '#FFFDF9',
                borderColor: theme.primary,
              }}
            >
              {winCondition && (
                <div className="flex items-start gap-2.5">
                  <span
                    className="w-6 h-6 rounded-lg text-xs font-black flex items-center justify-center shrink-0 mt-0.5 shadow-xs"
                    style={{
                      backgroundColor: theme.accent,
                      color: theme.accentText,
                    }}
                    aria-hidden="true"
                  >
                    ★
                  </span>
                  <p className="text-sm sm:text-[15px] font-bold leading-snug" style={{ color: theme.ink }}>
                    {renderInline(winCondition)}
                  </p>
                </div>
              )}
              {endTrigger && (
                <div className="flex items-start gap-2 text-xs sm:text-[13px] font-semibold text-[#5C5249] pl-8">
                  <Flag className="w-3.5 h-3.5 shrink-0 mt-0.5" style={{ color: theme.primary }} />
                  <span>
                    <strong className="font-extrabold text-[#221D1A]">Game Ends:</strong>{' '}
                    {renderInline(endTrigger)}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Scoring Bullets (never putting a fake ★ on Co-op bullets) */}
          {scoringRules.length > 0 && (
            <ul className="space-y-2.5">
              {scoringRules.map((rule, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2.5 text-sm sm:text-[15px] leading-relaxed"
                  style={{ color: theme.ink }}
                >
                  <span
                    className="w-5 h-5 rounded-md text-[11px] font-black flex items-center justify-center shrink-0 mt-0.5 shadow-xs tabular-nums"
                    style={{
                      backgroundColor: theme.primary,
                      color: theme.primaryText,
                    }}
                  >
                    {idx + 1}
                  </span>
                  <span className="flex-1">{renderInline(rule)}</span>
                </li>
              ))}
            </ul>
          )}

          {/* Inline Core Scoring Table (e.g., Boggle, Qwixx, Wits & Ventures) */}
          {inlineScoringTable && (
            <CanonicalScoringTableView
              table={inlineScoringTable}
              theme={theme}
              renderInline={renderInline}
            />
          )}
        </div>
      </div>
    </section>
  );
}

interface CoopTwistBannerProps {
  game: GameDefinition;
  renderInline: (text: string) => React.ReactNode[];
}

export function CoopTwistBanner({ game, renderInline }: CoopTwistBannerProps) {
  // Canonical path: ONLY render when `rules.coopMode` is explicitly defined (the 13 toggle games)
  if (game.rules) {
    const coop = game.rules.coopMode;
    if (!coop) return null;

    return (
      <section className="sticky-note-mint rounded-2xl p-4 sm:p-5 overflow-hidden">
        <div className="flex items-start gap-3">
          <span className="w-9 h-9 rounded-xl bg-[#047857] text-white flex items-center justify-center shrink-0 shadow-xs">
            <Handshake className="w-5 h-5" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span className="font-display text-base sm:text-lg font-extrabold text-[#064E3B]">
                Co-op Mode: {coop.name}
              </span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-[#047857] text-white">
                Toggle in Play
              </span>
            </div>
            <p className="text-sm text-[#065F46] font-medium leading-relaxed">
              {renderInline(coop.cardSummary)}
            </p>
            {coop.fullRules && coop.fullRules.length > 0 && (
              <ul className="mt-2.5 pt-2 border-t border-[#86EFAC]/80 space-y-1.5 text-xs sm:text-[13px] text-[#065F46]">
                {coop.fullRules.map((line, idx) => (
                  <li key={idx} className="flex items-start gap-2 leading-snug">
                    <span className="font-black text-[#047857] shrink-0" aria-hidden="true">
                      •
                    </span>
                    <span>{renderInline(line)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>
    );
  }

  // Graceful fallback when `game.rules` is absent: ONLY for hasCoopMode toggle games (never filler on native Co-op)
  if (!game.hasCoopMode) return null;
  const coopLine =
    game.cardRules.scoringAndWin.find((line) => /co-op/i.test(line)) ||
    'Toggle **Co-op Mode** inside the Play tab to team up together instead of competing!';

  return (
    <section className="sticky-note-mint rounded-2xl p-4 sm:p-5 overflow-hidden">
      <div className="flex items-start gap-3">
        <span className="w-9 h-9 rounded-xl bg-[#047857] text-white flex items-center justify-center shrink-0 shadow-xs">
          <Handshake className="w-5 h-5" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <span className="font-display text-base sm:text-lg font-extrabold text-[#064E3B]">
              Built-In Co-op Mode
            </span>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-[#047857] text-white">
              Toggle in Play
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
