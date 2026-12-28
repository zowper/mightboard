import React from 'react';
import { Eye, Sparkles } from 'lucide-react';
import type { GameTheme } from '../../utils/gameThemes';
import {
  ILLUSTRATIONS_PART_1,
  type RuleIllustrationProps,
} from './illustrationsPart1';
import { ILLUSTRATIONS_PART_2 } from './illustrationsPart2';

export type { RuleIllustrationProps };

export interface RuleIllustrationInfo {
  caption: string;
  callouts: [string, string, string];
}

export const RULE_ILLUSTRATION_MAP: Record<
  string,
  React.ComponentType<RuleIllustrationProps>
> = {
  ...ILLUSTRATIONS_PART_1,
  ...ILLUSTRATIONS_PART_2,
};

export const RULE_ILLUSTRATION_INFO: Record<string, RuleIllustrationInfo> = {
  'back-to-back': {
    caption: 'Reveal shuffled clue boards one by one—solve early to unlock a 2-pt bonus guess on a face-down board!',
    callouts: ['5 Shuffled Clues', 'Solve Early (+1 pt)', 'Hidden Bonus (+2 pts)'],
  },
  balderdash: {
    caption: 'Every bluff is shuffled with the real definition in uniform app text—spot the wild truth and trick your friends!',
    callouts: ['Write Fake Bluffs', 'Uniform App Shuffle', 'Vote on Whiteboards'],
  },
  'blank-slate': {
    caption: 'Fill in the blank trying to match exactly ONE other player—an exact pair scores +3 each!',
    callouts: ['1 Secret Word', 'Exact Pair = +3 pts', 'Crowd Match = +1 pt'],
  },
  boggle: {
    caption: 'Trace adjacent letters in any direction before 3:00 expires—duplicates cancel so only unique words score!',
    callouts: ['Trace Touching Cubes', '3:00 Word Sprint', 'Unique Words Score'],
  },
  cartographers: {
    caption: 'Sketch shared polyomino terrain shapes onto your kingdom whiteboard across four rotating scoring seasons.',
    callouts: ['Rotate & Flip Shapes', 'Surround ▲ = Coins', '4 Rotating Seasons'],
  },
  'catch-phrase': {
    caption: 'Shout rapid clues, tap NEXT, and pass the ticking hot-potato buzzer left before it catches your team!',
    callouts: ['Accelerating Buzzer', 'Pass Left to Rivals', 'First Team to 7'],
  },
  'the-chameleon': {
    caption: 'Detectives know the secret coordinate on the 4×4 grid while one sneaky Chameleon tries to blend in!',
    callouts: ['Shared 4×4 Grid', '1-Word Clues', 'Caught? 1 Escape Guess'],
  },
  codenames: {
    caption: 'Spymasters link multiple words with one word + number—uncover your team first and dodge the Trapdoor!',
    callouts: ['1 Word + 1 Number', 'Up to N+1 Guesses', 'Avoid the Trapdoor!'],
  },
  cranium: {
    caption: 'Beat 60-second sketching, trivia, backwards-spelling, and humming cards to orbit into Cranium Central!',
    callouts: ['4 Clay-Free Decks', '60s Countdown', 'Color Die Orbit'],
  },
  'cross-clues': {
    caption: 'Connect a Column Word and a Row Word with one single clue so your team nails your secret coordinate!',
    callouts: ['No Turn Order', 'Link Col + Row', 'Fill the Whole Grid'],
  },
  decrypto: {
    caption: 'Encode a secret 3-digit sequence using your 4 hidden keywords—clear for teammates, cryptic for rival spies!',
    callouts: ['4 Secret Keywords', '3-Digit Code Clues', 'Intercept Rivals'],
  },
  drawful: {
    caption: 'Sketch a bizarre prompt with zero letters, then invent convincing fake titles to fool the table!',
    callouts: ['60s Goofy Sketch', 'Submit Fake Titles', 'Spot the Real Prompt'],
  },
  'fake-artist-goes-to-new-york': {
    caption: 'Everyone adds one marker stroke at a time to a shared canvas—while one clueless Fake Artist wings it!',
    callouts: ['1 Stroke Per Turn', 'Unique Marker Colors', 'Unmask the Fake'],
  },
  fishbowl: {
    caption: 'Play three escalating rounds using the exact same bowl of clues: Describe It, Charades, and One Word Only!',
    callouts: ['Rd 1: Describe It', 'Rd 2: Charades', 'Rd 3: One Word Only'],
  },
  'herd-mentality': {
    caption: 'Write what the majority will say to collect Cows—being the lone oddball saddles you with the Pink Cow!',
    callouts: ['Match the Majority', 'Dodge the Pink Cow', 'First to 8 Cows'],
  },
  'invisible-ink': {
    caption: 'Scribes answer their team’s secret question 1 letter at a time on the shared Clue Board—yell "Freeze!" early so rival Detectives get fewer hints!',
    callouts: ['Sun vs Star Teams', 'Secret Q · 1 Letter/Turn', 'Yell "Freeze!" Early'],
  },
  'just-one': {
    caption: 'Everyone writes a single secret clue—matching clues cancel out in red before the Guesser opens their eyes!',
    callouts: ['Guesser Looks Away', 'Duplicates Cancel!', '13 Co-op Rounds'],
  },
  'master-word': {
    caption: 'Narrow down the hidden Master Word in 7 rounds—the silent Guide marks how many Hot Clues fit (👍 count only), never which!',
    callouts: ['7 Deduction Rounds', 'Hot Clues (👍 Count Only)', 'Crack the Secret'],
  },
  'minute-to-win-it': {
    caption: 'Beat wild 60-second tabletop balance, stacking, and whiteboard stunts before the studio buzzer sounds!',
    callouts: ['60-Second Clock', 'Household Stunts', 'Beat the Buzzer!'],
  },
  monsdrawsity: {
    caption: 'One Witness memorizes a goofy monster for 20 seconds and describes it while everyone else draws from memory!',
    callouts: ['20s Witness Peek', 'Draw From Memory', 'Vote Best Match'],
  },
  pictionary: {
    caption: 'Sketch frantic 60-second clues with zero talking or letters—guess fast to roll and race to Finish!',
    callouts: ['60s Rapid Sketch', 'No Letters or Talk', 'All-Play ▶ Showdowns'],
  },
  'prove-it': {
    caption: 'Write simultaneous Blind Bids on a countable dare—highest bid performs while the crowd backs YES/NO (+1 pt, or +2/−1 with ×2 Bold Boost)!',
    callouts: ['Secret High Bid', 'Crowd Backs YES/NO', 'Prove It Live!'],
  },
  qwixx: {
    caption: 'Everyone plays on every roll! Cross numbers left-to-right across four colored rows and lock rows for bonuses.',
    callouts: ['Zero Downtime', 'Left-to-Right Only', '5+ Marks to Lock'],
  },
  'railroad-ink': {
    caption: 'Roll four route dice each round and draw connecting highways and railroads across your 7×7 grid map!',
    callouts: ['4 Route Dice/Round', 'Connect Network Exits', 'Watch Dead Ends'],
  },
  'say-anything': {
    caption: 'Tailor a witty answer to the Judge’s personality, then place your 2 Star Tokens on whichever board they pick!',
    callouts: ['Play to the Judge', 'Secret Judge Pick', 'Place 2 Star Tokens'],
  },
  scattergories: {
    caption: 'Race a 3-minute clock to fill 12 categories with one rolled letter—unique answers and alliteration win big!',
    callouts: ['20-Sided Letter Die', '12 Timed Categories', 'Duplicates Cancel'],
  },
  'smug-owls': {
    caption: 'Combine What + two blue Riddle cards + an orange Conjunction, slap the table when ready, and let the slowest player judge as the Smug Owl!',
    callouts: ['5-Card Riddle', 'Slowest = Smug Owl', 'Award 3 Cards/Rd'],
  },
  taboo: {
    caption: 'Get teammates to shout the target word without speaking any of the 5 Forbidden Words—watch that buzzer!',
    callouts: ['5 Forbidden Words', '60s Rapid Streak', 'Rival Buzzer Ready'],
  },
  taskmaster: {
    caption: 'Break the crimson wax seal, read every word for clever loopholes, and impress the whimsical Taskmaster!',
    callouts: ['Wax-Sealed Tasks', 'Spot Clever Loopholes', '5-4-3-2-1 Podium'],
  },
  telestrations: {
    caption: 'Drawing telephone! Pass boards around the circle alternating Draw and Guess until prompts mutate hilariously.',
    callouts: ['Word → Doodle → Guess', 'Pass Simultaneously', 'Hilarious Reveal'],
  },
  'top-ten': {
    caption: 'Match your answer to a secret 1-to-10 intensity so the Cap’ten can rank every player from mildest to wildest!',
    callouts: ['Secret 1–10 Scale', 'Act Out Intensity', 'Rank Low to High'],
  },
  wavelength: {
    caption: 'The Broadcaster gives one clue between two opposites so teammates spin the dial straight into the hidden 4-pt bullseye!',
    callouts: ['Hidden Target Wedge', '1 Spectrum Clue', '4-3-2 Bullseye Dial'],
  },
  'wits-and-ventures': {
    caption: 'Line up everyone’s numeric estimates low-to-high and invest your Angel Tokens & coins on whoever came closest without going over!',
    callouts: ['Estimate Numbers', 'Sort Low to High', '2× to 6× Payouts'],
  },
  'word-bridges': {
    caption: 'Count 3–2–1 with your partner to converge inward from two outer words until you both reveal the same Bridge Word!',
    callouts: ['Two Outer Words', 'Simultaneous 3–2–1', 'Match the Bridge!'],
  },
};

const FallbackIllustration: React.FC<RuleIllustrationProps> = ({
  primary,
  secondary,
  accent,
  surface,
  ink,
}) => (
  <svg
    viewBox="0 0 480 240"
    className="w-full h-auto block"
    role="img"
    aria-label="Tabletop dry-erase whiteboard game diagram"
  >
    <rect x="0" y="0" width="480" height="240" rx="18" fill={surface} />
    <rect
      x="10"
      y="10"
      width="460"
      height="220"
      rx="12"
      fill="none"
      stroke={primary}
      strokeOpacity="0.25"
      strokeWidth="2"
      strokeDasharray="6 5"
    />
    <rect x="115" y="48" width="250" height="144" rx="14" fill="#FFFFFF" stroke={ink} strokeWidth="2.4" />
    <circle cx="155" cy="94" r="16" fill={primary} />
    <circle cx="240" cy="94" r="16" fill={secondary} />
    <circle cx="325" cy="94" r="16" fill={accent} />
    <text
      x="240"
      y="152"
      textAnchor="middle"
      fill={ink}
      fontSize="16"
      fontWeight="800"
      fontFamily='"Plus Jakarta Sans", sans-serif'
    >
      GRAB A WHITEBOARD &amp; PLAY!
    </text>
  </svg>
);

export function getRuleIllustration(
  slug: string
): React.ComponentType<RuleIllustrationProps> {
  return RULE_ILLUSTRATION_MAP[slug] || FallbackIllustration;
}

interface GameRuleIllustrationCardProps {
  slug: string;
  gameTitle: string;
  theme: GameTheme;
}

export function GameRuleIllustrationCard({
  slug,
  gameTitle,
  theme,
}: GameRuleIllustrationCardProps) {
  const Illustration = getRuleIllustration(slug);
  const info = RULE_ILLUSTRATION_INFO[slug] || {
    caption: `A quick visual snapshot of how a round of ${gameTitle} unfolds on the table.`,
    callouts: ['Quick Setup', 'Play Together', 'Score & Celebrate'] as [string, string, string],
  };

  return (
    <section
      className="relative rounded-3xl border-2 overflow-hidden shadow-sm"
      style={{
        backgroundColor: theme.surface,
        borderColor: theme.border,
      }}
    >
      {/* Top Illustrated Diagram Header Strip */}
      <div
        className="px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-2 border-b"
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
            <Eye className="w-4 h-4" />
          </span>
          <div>
            <h3
              className="font-display text-base sm:text-lg font-extrabold leading-none"
              style={{ color: theme.ink }}
            >
              How a Round Looks
            </h3>
            <p
              className="font-hand text-sm leading-none mt-0.5"
              style={{ color: theme.badgeText }}
            >
              Tabletop Diagram · Learn in 10 Seconds
            </p>
          </div>
        </div>

        <span
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-extrabold shadow-xs"
          style={{ backgroundColor: theme.primary, color: theme.primaryText }}
        >
          <Sparkles className="w-3 h-3 shrink-0" />
          Visual Guide
        </span>
      </div>

      {/* Bespoke Tabletop SVG Illustration */}
      <div className="p-3 sm:p-4 bg-[#FFFDF9]">
        <div
          className="rounded-2xl overflow-hidden border shadow-inner"
          style={{ borderColor: theme.border, backgroundColor: theme.pageBg }}
        >
          <Illustration
            primary={theme.primary}
            secondary={theme.secondary}
            accent={theme.accent}
            surface={theme.pageBg}
            ink={theme.ink}
          />
        </div>

        {/* Friendly Caption & 3 Visual Callout Chips */}
        <div className="mt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-1">
          <p
            className="text-sm font-medium leading-snug flex-1"
            style={{ color: theme.ink }}
          >
            {info.caption}
          </p>
          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {info.callouts.map((callout, idx) => (
              <span
                key={callout}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-extrabold border"
                style={{
                  backgroundColor: idx === 0 ? theme.badgeBg : '#FFFDF9',
                  color: idx === 0 ? theme.badgeText : theme.ink,
                  borderColor: theme.border,
                }}
              >
                <span
                  className="w-1.5 h-1.5 rounded-full shrink-0"
                  style={{
                    backgroundColor:
                      idx === 0
                        ? theme.primary
                        : idx === 1
                          ? theme.secondary
                          : theme.accent,
                  }}
                />
                {callout}
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
