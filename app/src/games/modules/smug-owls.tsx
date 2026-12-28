import type React from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Award,
  Check,
  Crown,
  Dices,
  Eye,
  Hand,
  Lightbulb,
  Minus,
  PenLine,
  Plus,
  Radio,
  RotateCcw,
  Send,
  Shuffle,
  Sparkles,
  Timer,
  Trophy,
  Users,
} from 'lucide-react';
import type { GameCompanionProps, MarkerColorId } from '../../types/game';
import {
  ChoicePills,
  CollapsiblePanel,
  CompactScoreStrip,
  ConfirmButton,
  GameStepBar,
  GuestSyncCard,
  InlineTip,
  OptionsDisclosure,
  PrimaryButton,
  RoundEndCard,
  SecondaryButton,
  ShowTableButton,
  StageCard,
} from '../../components/GameFlow';
import { TimerWidget } from '../../components/TimerWidget';
import { useGameSync } from '../../hooks/useGameSync';
import { getMarkerColor } from '../../utils/colors';
import { playChime, playClick } from '../../utils/audio';
import {
  SMUG_OWLS_ANCHORS,
  SMUG_OWLS_CONJUNCTION_CARDS,
  SMUG_OWLS_RIDDLE_CARDS,
  SMUG_OWLS_SAMPLE_ANSWERS,
  formatSmugOwlsRiddle,
  type SmugOwlsConjunctionCard,
  type SmugOwlsRiddleCard,
} from '../data/smug-owls';

const TOTAL_ROUNDS = 8;
const CARDS_PER_ROUND = 3;

type SmugOwlsPlayMode = 'slap' | 'whiteboard';
type SmugOwlsPhase = 'riddle' | 'slapping' | 'sharing' | 'scoring' | 'finished';

interface SmugOwlsParticipant {
  id: string;
  name: string;
  colorId: MarkerColorId;
  isScorekeeperPlayer: boolean;
}

interface SlapRecord {
  memberId: string;
  name: string;
  colorId: MarkerColorId;
  order: number;
}

interface RoundAwardSummary {
  playerId: string;
  playerName: string;
  colorId: MarkerColorId;
  cards: number;
}

interface SmugOwlsRoundHistory {
  round: number;
  riddleText: string;
  smugOwlName: string;
  awards: RoundAwardSummary[];
}

interface SmugOwlsPublicState {
  playMode: SmugOwlsPlayMode;
  roundIndex: number;
  phase: SmugOwlsPhase;
  calmTimerEnabled: boolean;
  leftCard: SmugOwlsRiddleCard | null;
  conjunctionCard: SmugOwlsConjunctionCard | null;
  rightCard: SmugOwlsRiddleCard | null;
  slapOrder: SlapRecord[];
  smugOwlId: string | null;
  smugOwlName: string | null;
  participants: SmugOwlsParticipant[];
  /** STRICTLY null until phase === 'sharing' | 'scoring' | 'finished' */
  revealedAnswers: Array<{
    memberId: string;
    name: string;
    colorId: MarkerColorId;
    text: string;
  }> | null;
  allocations: Record<string, number>;
  scores: Record<string, number>;
  roundHistory: SmugOwlsRoundHistory[];
}

interface SmugOwlsPrivateState {
  isSmugOwl: boolean;
  hasSlapped: boolean;
  slapRank: number | null;
  myAnswer: string | null;
}

interface MatchDeck {
  conjunctions: SmugOwlsConjunctionCard[];
  leftRiddles: SmugOwlsRiddleCard[];
  rightRiddles: SmugOwlsRiddleCard[];
}

function shuffleCards<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildMatchDeck(): MatchDeck {
  const shuffledConj = shuffleCards(SMUG_OWLS_CONJUNCTION_CARDS);
  const shuffledRiddles = shuffleCards(SMUG_OWLS_RIDDLE_CARDS);
  const splitAt = Math.ceil(shuffledRiddles.length / 2); // 45 left, 44 right — zero overlap
  return {
    conjunctions: shuffledConj.slice(0, TOTAL_ROUNDS),
    leftRiddles: shuffledRiddles.slice(0, splitAt),
    rightRiddles: shuffledRiddles.slice(splitAt),
  };
}

const FALLBACK_COLORS: MarkerColorId[] = ['cobalt', 'coral', 'emerald', 'marigold'];

/**
 * Custom bespoke Smug Owl Standee SVG mascot in mid-century Risograph palette
 * (deep indigo feathers, warm burnt-orange crest & beak, amber spectacles/eyes).
 */
function SmugOwlStandeeSvg({
  className = 'w-14 h-16',
  crowned = false,
}: {
  className?: string;
  crowned?: boolean;
}) {
  return (
    <svg
      viewBox="0 0 88 104"
      className={className}
      role="img"
      aria-label="Smug Owl standee mascot"
    >
      {/* Standee wooden/amber pedestal */}
      <ellipse cx="44" cy="96" rx="28" ry="6" fill="#D97706" stroke="#1E1B4B" strokeWidth="2.2" />
      <rect x="30" y="88" width="28" height="8" rx="3" fill="#F59E0B" stroke="#1E1B4B" strokeWidth="2.2" />

      {/* Tiny crown when Smug Owl is crowned */}
      {crowned && (
        <path
          d="M31 19 L35 8 L44 15 L53 8 L57 19 Z"
          fill="#F59E0B"
          stroke="#1E1B4B"
          strokeWidth="2"
          strokeLinejoin="round"
        />
      )}

      {/* Ear tufts */}
      <path d="M23 29 L17 15 L33 23 Z" fill="#312E81" stroke="#1E1B4B" strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M65 29 L71 15 L55 23 Z" fill="#312E81" stroke="#1E1B4B" strokeWidth="2.2" strokeLinejoin="round" />

      {/* Owl body */}
      <rect x="19" y="21" width="50" height="68" rx="24" fill="#3730A3" stroke="#1E1B4B" strokeWidth="2.4" />

      {/* Cream belly shield with chevron feathers */}
      <path
        d="M27 52 C27 42, 61 42, 61 52 L61 74 C61 84, 27 84, 27 74 Z"
        fill="#FFFBEB"
        stroke="#1E1B4B"
        strokeWidth="2"
      />
      <path d="M35 58 L39 62 L43 58" fill="none" stroke="#EA580C" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M45 58 L49 62 L53 58" fill="none" stroke="#EA580C" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M40 67 L44 71 L48 67" fill="none" stroke="#3730A3" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />

      {/* Folded smug wings */}
      <path d="M19 46 C12 52, 13 69, 22 74" fill="#4338CA" stroke="#1E1B4B" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M69 46 C76 52, 75 69, 66 74" fill="#4338CA" stroke="#1E1B4B" strokeWidth="2.2" strokeLinecap="round" />

      {/* Warm rosy cheeks */}
      <circle cx="25.5" cy="44" r="3.4" fill="#FDBA74" opacity="0.85" />
      <circle cx="62.5" cy="44" r="3.4" fill="#FDBA74" opacity="0.85" />

      {/* Wise golden spectacles & wide-open friendly facial discs */}
      <circle cx="34" cy="36" r="10.5" fill="#FFFDF9" stroke="#F59E0B" strokeWidth="2.4" />
      <circle cx="54" cy="36" r="10.5" fill="#FFFDF9" stroke="#F59E0B" strokeWidth="2.4" />
      <line x1="43.5" y1="36" x2="44.5" y2="36" stroke="#F59E0B" strokeWidth="2.4" />

      {/* Bright, happy, friendly eyes with warm catchlights */}
      <circle cx="34" cy="36" r="4.6" fill="#1E1B4B" />
      <circle cx="54" cy="36" r="4.6" fill="#1E1B4B" />
      <circle cx="32.4" cy="34.2" r="1.7" fill="#FFFDF9" />
      <circle cx="52.4" cy="34.2" r="1.7" fill="#FFFDF9" />
      <circle cx="36" cy="38" r="0.9" fill="#FFFDF9" />
      <circle cx="56" cy="38" r="0.9" fill="#FFFDF9" />

      {/* Gently lifted, wise & welcoming eyebrows */}
      <path d="M25.5 24.5 Q34 21 41.5 24.5" fill="none" stroke="#FCD34D" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M46.5 24.5 Q54 21 62.5 24.5" fill="none" stroke="#FCD34D" strokeWidth="2.2" strokeLinecap="round" />

      {/* Cheerful golden-orange smiling beak */}
      <path d="M39.5 41.5 Q44 43.5 48.5 41.5 L44 48.5 Z" fill="#F59E0B" stroke="#1E1B4B" strokeWidth="2" strokeLinejoin="round" />

      {/* Little talons */}
      <path d="M35 86 L33 91 M38 86 L38 91 M41 86 L43 91" stroke="#EA580C" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M47 86 L45 91 M50 86 L50 91 M53 86 L55 91" stroke="#EA580C" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

/**
 * 5-card visual riddle assembly:
 *   "What" Anchor + Blue Left Riddle + Orange Conjunction + Blue Right Riddle + "?" Anchor
 * Uses responsive 6-column mobile layout (Zero overflow / Zero clipping on 375x812)
 * and 5-card single-sentence horizontal strip on md+ (1440x900).
 */
function RiddleCardStrip({
  leftCard,
  conjunctionCard,
  rightCard,
  revealed,
  roundNumber,
  oversized = false,
}: {
  leftCard: SmugOwlsRiddleCard | null;
  conjunctionCard: SmugOwlsConjunctionCard | null;
  rightCard: SmugOwlsRiddleCard | null;
  revealed: boolean;
  roundNumber: number;
  oversized?: boolean;
}) {
  const cardHeight = oversized ? 'min-h-[144px] sm:min-h-[180px]' : 'min-h-[104px] md:min-h-[128px]';
  const anchorTextSize = oversized ? 'text-3xl sm:text-5xl' : 'text-xl sm:text-2xl';
  const riddleTextSize = oversized ? 'text-lg sm:text-2xl' : 'text-sm sm:text-base';

  return (
    <div
      className={`grid grid-cols-6 md:grid-cols-[90px_minmax(0,1.2fr)_minmax(0,1.05fr)_minmax(0,1.2fr)_90px] gap-2 sm:gap-2.5 items-stretch w-full`}
    >
      {/* 1. "What" Anchor Card */}
      <div
        data-testid="smug-owls-card-what"
        className={`col-span-2 md:col-span-1 relative rounded-2xl border-2 border-[#1E1B4B] bg-[#FFFDF9] p-2.5 flex flex-col justify-between shadow-[0_4px_0_#C5C8F7] ${cardHeight} min-w-0`}
      >
        <div className="flex items-center justify-between gap-1.5 text-[9px] font-extrabold uppercase tracking-wider text-[#4338CA]">
          <span>Anchor</span>
          <span aria-hidden="true">✦</span>
        </div>
        <div className="flex-1 flex items-center justify-center py-1">
          <span className={`font-display font-extrabold text-[#1E1B4B] tracking-tight ${anchorTextSize}`}>
            {SMUG_OWLS_ANCHORS.left}
          </span>
        </div>
        <div className="text-[9px] font-bold text-[#5C5249] text-center uppercase tracking-wider">
          Start
        </div>
      </div>

      {/* 2. Blue Left Riddle Card */}
      <div
        data-testid="smug-owls-card-left"
        className={`col-span-4 md:col-span-1 relative rounded-2xl border-2 p-2.5 sm:p-3 flex flex-col justify-between transition-all min-w-0 overflow-hidden ${cardHeight} ${
          revealed
            ? 'border-[#1E3A8A] bg-[#EFF6FF] shadow-[0_4px_0_#93C5FD]'
            : 'border-[#1E1B4B] bg-[#1E3A8A] shadow-[0_4px_0_#1E1B4B]'
        }`}
      >
        {!revealed ? (
          <>
            <div
              className="pointer-events-none absolute inset-0 opacity-20"
              style={{
                backgroundImage:
                  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='28' height='28' viewBox='0 0 28 28'%3E%3Ccircle cx='14' cy='14' r='9' fill='none' stroke='%23FFFFFF' stroke-width='1.4'/%3E%3Cpath d='M14 5 L14 23 M5 14 L23 14' stroke='%23FFFFFF' stroke-width='0.9'/%3E%3C/svg%3E\")",
                backgroundSize: '28px 28px',
              }}
              aria-hidden="true"
            />
            <div className="relative flex items-center justify-between text-[9px] font-extrabold uppercase tracking-wider text-blue-100">
              <span>Left Deck</span>
              <span>Blue</span>
            </div>
            <div className="relative flex-1 flex flex-col items-center justify-center text-center py-1">
              <span className="font-display text-sm sm:text-base font-extrabold text-white tracking-wide">
                Riddle Card
              </span>
              <span className="text-[10px] font-semibold text-blue-100 mt-0.5">
                Face-down
              </span>
            </div>
            <div className="relative text-[9px] font-bold text-blue-100/90 text-center uppercase tracking-wider">
              Smug Owls
            </div>
          </>
        ) : (
          <>
            <div className="flex items-center justify-between gap-1 text-[10px] font-extrabold uppercase tracking-wider text-[#1E40AF]">
              <span>Left Riddle</span>
              <span className="px-1.5 py-0.5 rounded bg-[#DBEAFE] text-[#1E3A8A] text-[9px]">
                {leftCard?.partType ?? 'clue'}
              </span>
            </div>
            <div className="flex-1 flex items-center justify-center text-center py-1">
              <span
                className={`font-display font-extrabold text-[#1E1B4B] leading-snug break-words ${riddleTextSize}`}
              >
                {leftCard?.text ?? '—'}
              </span>
            </div>
            <div className="text-[9px] font-bold text-[#1E40AF] text-center uppercase tracking-wider">
              1 pt card
            </div>
          </>
        )}
      </div>

      {/* 3. Warm Burnt-Orange Conjunction Card */}
      <div
        data-testid="smug-owls-card-conjunction"
        className={`col-span-6 md:col-span-1 relative rounded-2xl border-2 p-2.5 sm:p-3 flex flex-col justify-between transition-all min-w-0 overflow-hidden ${cardHeight} ${
          revealed
            ? 'border-[#C2410C] bg-[#FFF7ED] shadow-[0_4px_0_#FDBA74]'
            : 'border-[#7C2D12] bg-[#C2410C] shadow-[0_4px_0_#7C2D12]'
        }`}
      >
        {!revealed ? (
          <>
            <div
              className="pointer-events-none absolute inset-0 opacity-20"
              style={{
                backgroundImage:
                  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='32' height='32' viewBox='0 0 32 32'%3E%3Cpath d='M16 2 L30 16 L16 30 L2 16 Z' fill='none' stroke='%23FFFBEB' stroke-width='1.5'/%3E%3Ccircle cx='16' cy='16' r='3.5' fill='%23FFFBEB'/%3E%3C/svg%3E\")",
                backgroundSize: '32px 32px',
              }}
              aria-hidden="true"
            />
            <div className="relative flex items-center justify-between text-[9px] font-extrabold uppercase tracking-wider text-amber-100">
              <span>Round {roundNumber}/8</span>
              <span>Orange</span>
            </div>
            <div className="relative flex-1 flex flex-col items-center justify-center text-center py-1">
              <span className="font-display text-sm sm:text-base font-extrabold text-white tracking-wide">
                Conjunction
              </span>
              <span className="text-[10px] font-semibold text-amber-100 mt-0.5">
                Flip to start round
              </span>
            </div>
            <div className="relative text-[9px] font-bold text-amber-100/90 text-center uppercase tracking-wider">
              Center Bridge
            </div>
          </>
        ) : (
          <>
            <div className="flex items-center justify-between gap-1 text-[10px] font-extrabold uppercase tracking-wider text-[#9A3412]">
              <span>Bridge</span>
              <span className="px-1.5 py-0.5 rounded bg-[#FFEDD5] text-[#9A3412] text-[9px] tabular-nums">
                Rd {roundNumber}/8
              </span>
            </div>
            <div className="flex-1 flex items-center justify-center text-center py-1">
              <span
                className={`font-hand font-extrabold text-[#7C2D12] leading-snug break-words ${
                  oversized ? 'text-xl sm:text-3xl' : 'text-base sm:text-lg'
                }`}
              >
                {conjunctionCard?.text ?? '—'}
              </span>
            </div>
            <div className="text-[9px] font-bold text-[#9A3412] text-center uppercase tracking-wider">
              1 pt card
            </div>
          </>
        )}
      </div>

      {/* 4. Blue Right Riddle Card */}
      <div
        data-testid="smug-owls-card-right"
        className={`col-span-4 md:col-span-1 relative rounded-2xl border-2 p-2.5 sm:p-3 flex flex-col justify-between transition-all min-w-0 overflow-hidden ${cardHeight} ${
          revealed
            ? 'border-[#1E3A8A] bg-[#EFF6FF] shadow-[0_4px_0_#93C5FD]'
            : 'border-[#1E1B4B] bg-[#312E81] shadow-[0_4px_0_#1E1B4B]'
        }`}
      >
        {!revealed ? (
          <>
            <div
              className="pointer-events-none absolute inset-0 opacity-20"
              style={{
                backgroundImage:
                  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='28' height='28' viewBox='0 0 28 28'%3E%3Ccircle cx='14' cy='14' r='9' fill='none' stroke='%23FFFFFF' stroke-width='1.4'/%3E%3Cpath d='M14 5 L14 23 M5 14 L23 14' stroke='%23FFFFFF' stroke-width='0.9'/%3E%3C/svg%3E\")",
                backgroundSize: '28px 28px',
              }}
              aria-hidden="true"
            />
            <div className="relative flex items-center justify-between text-[9px] font-extrabold uppercase tracking-wider text-indigo-100">
              <span>Right Deck</span>
              <span>Blue</span>
            </div>
            <div className="relative flex-1 flex flex-col items-center justify-center text-center py-1">
              <span className="font-display text-sm sm:text-base font-extrabold text-white tracking-wide">
                Riddle Card
              </span>
              <span className="text-[10px] font-semibold text-indigo-100 mt-0.5">
                Face-down
              </span>
            </div>
            <div className="relative text-[9px] font-bold text-indigo-100/90 text-center uppercase tracking-wider">
              Smug Owls
            </div>
          </>
        ) : (
          <>
            <div className="flex items-center justify-between gap-1 text-[10px] font-extrabold uppercase tracking-wider text-[#1E40AF]">
              <span>Right Riddle</span>
              <span className="px-1.5 py-0.5 rounded bg-[#DBEAFE] text-[#1E3A8A] text-[9px]">
                {rightCard?.partType ?? 'clue'}
              </span>
            </div>
            <div className="flex-1 flex items-center justify-center text-center py-1">
              <span
                className={`font-display font-extrabold text-[#1E1B4B] leading-snug break-words ${riddleTextSize}`}
              >
                {rightCard?.text ?? '—'}
              </span>
            </div>
            <div className="text-[9px] font-bold text-[#1E40AF] text-center uppercase tracking-wider">
              1 pt card
            </div>
          </>
        )}
      </div>

      {/* 5. "?" Anchor Card */}
      <div
        data-testid="smug-owls-card-question"
        className={`col-span-2 md:col-span-1 relative rounded-2xl border-2 border-[#1E1B4B] bg-[#FFFDF9] p-2.5 flex flex-col justify-between shadow-[0_4px_0_#C5C8F7] ${cardHeight} min-w-0`}
      >
        <div className="flex items-center justify-between gap-1.5 text-[9px] font-extrabold uppercase tracking-wider text-[#C2410C]">
          <span>Anchor</span>
          <span aria-hidden="true">🦉</span>
        </div>
        <div className="flex-1 flex items-center justify-center py-1">
          <span className={`font-display font-extrabold text-[#C2410C] ${anchorTextSize}`}>
            {SMUG_OWLS_ANCHORS.right}
          </span>
        </div>
        <div className="text-[9px] font-bold text-[#5C5249] text-center uppercase tracking-wider">
          Riddle
        </div>
      </div>
    </div>
  );
}

/**
 * 8-round Conjunction card progress strip.
 */
function RoundProgressPips({
  currentRoundIndex,
  completedRounds,
}: {
  currentRoundIndex: number;
  completedRounds: number;
}) {
  return (
    <div
      className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#C5C8F7] bg-[#F8F9FF] px-3 py-2"
      aria-label={`Round ${Math.min(TOTAL_ROUNDS, currentRoundIndex + 1)} of ${TOTAL_ROUNDS}`}
    >
      <div className="flex items-center gap-1.5">
        <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#312E81]">
          8-Card Conjunction Deck
        </span>
        <span className="px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-[#E0E7FF] text-[#312E81] tabular-nums">
          {Math.min(TOTAL_ROUNDS, currentRoundIndex + 1)}/{TOTAL_ROUNDS}
        </span>
      </div>
      <div className="flex items-center gap-1">
        {Array.from({ length: TOTAL_ROUNDS }, (_, idx) => {
          const isDone = idx < completedRounds;
          const isCurrent = idx === currentRoundIndex && !isDone;
          return (
            <span
              key={idx}
              title={`Round ${idx + 1}`}
              className={`inline-flex items-center justify-center w-6 h-7 rounded-md text-[10px] font-extrabold border tabular-nums transition ${
                isDone
                  ? 'bg-[#047857] text-white border-[#065F46]'
                  : isCurrent
                    ? 'bg-[#C2410C] text-white border-[#9A3412] shadow-2xs scale-105'
                    : 'bg-[#FFFDF9] text-[#5C5249] border-[#C5C8F7]'
              }`}
            >
              {isDone ? '✓' : idx + 1}
            </span>
          );
        })}
      </div>
    </div>
  );
}

const SmugOwlsCompanion: React.FC<GameCompanionProps> = ({
  game,
  players,
  awardPoints,
  openScorekeeper,
  soundEnabled,
}) => {
  const sync = useGameSync<SmugOwlsPublicState, SmugOwlsPrivateState>(game.id);

  // Match deck & round state
  const [matchDeck, setMatchDeck] = useState<MatchDeck>(() => buildMatchDeck());
  const [roundIndex, setRoundIndex] = useState(0);
  const [riddleOffset, setRiddleOffset] = useState(0); // extra draws on redeal without repeating
  const [phase, setPhase] = useState<SmugOwlsPhase>('riddle');
  const [playMode, setPlayMode] = useState<SmugOwlsPlayMode>('slap');
  const [calmTimerEnabled, setCalmTimerEnabled] = useState(true);

  // Slap race & Smug Owl judging
  const [slapOrder, setSlapOrder] = useState<SlapRecord[]>([]);
  const [smugOwlId, setSmugOwlId] = useState<string | null>(null);
  const [calmOwlIndex, setCalmOwlIndex] = useState(0);
  const [rpsCandidates, setRpsCandidates] = useState<string[]>([]);
  const [rpsResultMsg, setRpsResultMsg] = useState<string | null>(null);

  // Private typed answers from Live Table guests (kept strictly private until sharing/scoring)
  const [guestAnswers, setGuestAnswers] = useState<
    Record<string, { name: string; colorId: MarkerColorId; text: string }>
  >({});
  const [guestAnswerDraft, setGuestAnswerDraft] = useState('');
  const [guestAnswerSaved, setGuestAnswerSaved] = useState(false);

  // Ad-hoc fallback names when Solo Scorekeeper has < 3 players
  const [adhocNames, setAdhocNames] = useState<string[]>([
    'Player 1',
    'Player 2',
    'Player 3',
  ]);

  // 3-Card Scoring allocations & match history
  const [allocations, setAllocations] = useState<Record<string, number>>({});
  const [committedRound, setCommittedRound] = useState<number | null>(null);
  const committedRoundRef = useRef<number | null>(null);
  const [localScores, setLocalScores] = useState<Record<string, number>>({});
  const [roundHistory, setRoundHistory] = useState<SmugOwlsRoundHistory[]>([]);

  // Active participants list: Live Table members OR Scorekeeper players (padded gracefully if < 3)
  const participants: SmugOwlsParticipant[] = useMemo(() => {
    if (sync.isLiveRoom && sync.members.length > 0) {
      return sync.members.map((m) => ({
        id: m.id,
        name: m.name,
        colorId: m.colorId,
        isScorekeeperPlayer: players.some((p) => p.id === m.id),
      }));
    }
    if (players.length >= 3) {
      return players.map((p) => ({
        id: p.id,
        name: p.name,
        colorId: p.colorId,
        isScorekeeperPlayer: true,
      }));
    }
    const base: SmugOwlsParticipant[] = players.map((p) => ({
      id: p.id,
      name: p.name,
      colorId: p.colorId,
      isScorekeeperPlayer: true,
    }));
    const needed = 3 - base.length;
    for (let i = 0; i < needed; i += 1) {
      const slotNum = base.length + 1;
      base.push({
        id: `adhoc-${slotNum}`,
        name: adhocNames[slotNum - 1] || `Player ${slotNum}`,
        colorId: FALLBACK_COLORS[(slotNum - 1) % FALLBACK_COLORS.length],
        isScorekeeperPlayer: false,
      });
    }
    return base;
  }, [sync.isLiveRoom, sync.members, players, adhocNames]);

  const usingAdhocFallback = !sync.isLiveRoom && players.length < 3;

  // Keep localScores seeded for all participants
  const getParticipantScore = useCallback(
    (p: SmugOwlsParticipant) => localScores[p.id] ?? 0,
    [localScores]
  );

  // Current round cards (never repeat in a match)
  const conjunctionCard =
    matchDeck.conjunctions[roundIndex % matchDeck.conjunctions.length];
  const riddleCursor = (roundIndex + riddleOffset) % Math.min(matchDeck.leftRiddles.length, matchDeck.rightRiddles.length);
  const leftCard = matchDeck.leftRiddles[riddleCursor];
  const rightCard = matchDeck.rightRiddles[riddleCursor];
  const assembledRiddle = formatSmugOwlsRiddle(
    leftCard.text,
    conjunctionCard.text,
    rightCard.text
  );

  const smugOwl = participants.find((p) => p.id === smugOwlId) ?? null;
  const answeringPlayers = useMemo(
    () =>
      smugOwl
        ? participants.filter((p) => p.id !== smugOwl.id)
        : participants,
    [participants, smugOwl]
  );

  const allocatedTotal = useMemo(
    () => Object.values(allocations).reduce((sum, n) => sum + n, 0),
    [allocations]
  );
  const remainingCards = CARDS_PER_ROUND - allocatedTotal;

  // Ref for latest Host state inside sync.onAction handler
  const hostActionCtxRef = useRef({
    phase,
    playMode,
    roundIndex,
    participants,
    slapOrder,
    smugOwlId,
    allocations,
    committedRound,
    assembledRiddle,
  });
  hostActionCtxRef.current = {
    phase,
    playMode,
    roundIndex,
    participants,
    slapOrder,
    smugOwlId,
    allocations,
    committedRound,
    assembledRiddle,
  };

  const commitRoundScores = useCallback(
    (targetAllocations: Record<string, number>, owlName: string | null) => {
      if (committedRoundRef.current === roundIndex || committedRound === roundIndex) {
        return;
      }
      const total = Object.values(targetAllocations).reduce((s, n) => s + n, 0);
      if (total !== CARDS_PER_ROUND) return;

      committedRoundRef.current = roundIndex;
      setCommittedRound(roundIndex);
      const awards: RoundAwardSummary[] = [];
      const nextLocalScores: Record<string, number> = { ...localScores };

      for (const p of participants) {
        const pts = targetAllocations[p.id] ?? 0;
        if (pts > 0) {
          nextLocalScores[p.id] = (nextLocalScores[p.id] ?? 0) + pts;
          if (p.isScorekeeperPlayer) {
            awardPoints(p.id, pts, `Smug Owls Rd ${roundIndex + 1}`);
          }
          awards.push({
            playerId: p.id,
            playerName: p.name,
            colorId: p.colorId,
            cards: pts,
          });
        }
      }

      setLocalScores(nextLocalScores);
      setRoundHistory((prev) => [
        ...prev,
        {
          round: roundIndex + 1,
          riddleText: assembledRiddle,
          smugOwlName: owlName ?? 'Smug Owl',
          awards,
        },
      ]);
      playChime(soundEnabled);

      if (roundIndex + 1 >= TOTAL_ROUNDS) {
        setPhase('finished');
      } else {
        setRoundIndex((i) => i + 1);
        setPhase('riddle');
        setSlapOrder([]);
        setSmugOwlId(null);
        setRpsCandidates([]);
        setRpsResultMsg(null);
        setGuestAnswers({});
        setAllocations({});
        setCommittedRound(null);
      }
    },
    [
      committedRound,
      roundIndex,
      localScores,
      participants,
      awardPoints,
      assembledRiddle,
      soundEnabled,
    ]
  );

  // Host handles Guest Live Table actions (slaps, private answers, guest Smug Owl awards)
  useEffect(() => {
    if (!sync.isLiveRoom || !sync.isHost) return;
    sync.onAction((from, type, payload) => {
      const ctx = hostActionCtxRef.current;

      if (type === 'slap') {
        if (ctx.phase !== 'slapping' || ctx.playMode !== 'slap') return;
        // Reject duplicate slaps per from.id
        if (ctx.slapOrder.some((s) => s.memberId === from.id)) return;

        const nextOrder: SlapRecord[] = [
          ...ctx.slapOrder,
          {
            memberId: from.id,
            name: from.name,
            colorId: from.colorId,
            order: ctx.slapOrder.length + 1,
          },
        ];
        setSlapOrder(nextOrder);
        playClick(soundEnabled);

        // Guard auto-crowning with members.length >= 3
        if (
          sync.members.length >= 3 &&
          nextOrder.length >= sync.members.length - 1
        ) {
          const slappedIds = new Set(nextOrder.map((s) => s.memberId));
          const remainingMember = sync.members.find((m) => !slappedIds.has(m.id));
          if (remainingMember) {
            setSmugOwlId(remainingMember.id);
            setPhase('sharing');
            playChime(soundEnabled);
          }
        }
        return;
      }

      if (type === 'submit-answer') {
        if (ctx.phase === 'riddle' || ctx.phase === 'finished') return;
        const raw = ((payload as { text?: string } | undefined)?.text ?? '').trim();
        if (!raw) return;
        setGuestAnswers((prev) => ({
          ...prev,
          [from.id]: {
            name: from.name,
            colorId: from.colorId,
            text: raw.slice(0, 140),
          },
        }));
        playClick(soundEnabled);
        return;
      }

      if (type === 'set-allocations' && from.id === ctx.smugOwlId && ctx.phase === 'scoring') {
        const nextMap = (payload as { allocations?: Record<string, number> } | undefined)?.allocations;
        if (!nextMap || typeof nextMap !== 'object') return;
        let sum = 0;
        const sanitized: Record<string, number> = {};
        for (const [pid, val] of Object.entries(nextMap)) {
          if (pid === ctx.smugOwlId) continue;
          const n = Math.max(0, Math.min(CARDS_PER_ROUND, Math.floor(Number(val) || 0)));
          if (n > 0 && sum + n <= CARDS_PER_ROUND) {
            sanitized[pid] = n;
            sum += n;
          }
        }
        setAllocations(sanitized);
        playClick(soundEnabled);
        return;
      }

      if (type === 'commit-scores' && from.id === ctx.smugOwlId && ctx.phase === 'scoring') {
        const owlName =
          ctx.participants.find((p) => p.id === ctx.smugOwlId)?.name ?? 'Smug Owl';
        commitRoundScores(ctx.allocations, owlName);
      }
    });
  }, [sync.isLiveRoom, sync.isHost, sync.members, sync.onAction, soundEnabled, commitRoundScores]);

  // Reset Guest local input draft on new round
  const guestRoundKey = sync.publicState
    ? `${sync.publicState.roundIndex}-${sync.publicState.phase === 'riddle' ? 'riddle' : 'open'}`
    : '';
  useEffect(() => {
    if (!sync.isGuest) return;
    if (sync.publicState?.phase === 'riddle') {
      setGuestAnswerDraft('');
      setGuestAnswerSaved(false);
    }
  }, [sync.isGuest, guestRoundKey, sync.publicState?.phase]);

  // Host publishes Live Table state with strict answer privacy until sharing/scoring!
  useEffect(() => {
    if (!sync.isLiveRoom || !sync.isHost) return;

    const showCards = phase !== 'riddle';
    const revealAnswersNow =
      phase === 'sharing' || phase === 'scoring' || phase === 'finished';

    const publicState: SmugOwlsPublicState = {
      playMode,
      roundIndex,
      phase,
      calmTimerEnabled,
      leftCard: showCards ? leftCard : null,
      conjunctionCard: showCards ? conjunctionCard : null,
      rightCard: showCards ? rightCard : null,
      slapOrder,
      smugOwlId,
      smugOwlName: smugOwl?.name ?? null,
      participants,
      revealedAnswers: revealAnswersNow
        ? Object.entries(guestAnswers).map(([memberId, entry]) => ({
            memberId,
            name: entry.name,
            colorId: entry.colorId,
            text: entry.text,
          }))
        : null,
      allocations,
      scores: localScores,
      roundHistory,
    };

    const privateByMemberId: Record<string, SmugOwlsPrivateState> = {};
    sync.members.forEach((m) => {
      const slapEntry = slapOrder.find((s) => s.memberId === m.id) ?? null;
      privateByMemberId[m.id] = {
        isSmugOwl: Boolean(smugOwlId && m.id === smugOwlId),
        hasSlapped: Boolean(slapEntry),
        slapRank: slapEntry?.order ?? null,
        myAnswer: guestAnswers[m.id]?.text ?? null,
      };
    });

    sync.publishState(publicState, privateByMemberId);
  }, [
    sync.isLiveRoom,
    sync.isHost,
    sync.members,
    sync.publishState,
    playMode,
    roundIndex,
    phase,
    calmTimerEnabled,
    leftCard,
    conjunctionCard,
    rightCard,
    slapOrder,
    smugOwlId,
    smugOwl?.name,
    participants,
    guestAnswers,
    allocations,
    localScores,
    roundHistory,
  ]);

  // Actions
  const handleRevealRiddle = () => {
    setSlapOrder([]);
    setRpsCandidates([]);
    setRpsResultMsg(null);
    setAllocations({});
    committedRoundRef.current = null;
    setCommittedRound(null);
    setGuestAnswers({});
    if (playMode === 'whiteboard') {
      const rotatingOwl = participants[calmOwlIndex % participants.length];
      setSmugOwlId(rotatingOwl?.id ?? null);
      setCalmOwlIndex((i) => i + 1);
      setPhase('slapping');
    } else {
      setSmugOwlId(null);
      setPhase('slapping');
    }
    playChime(soundEnabled);
  };

  const handleHostSlap = () => {
    if (!sync.me || phase !== 'slapping' || playMode !== 'slap') return;
    if (slapOrder.some((s) => s.memberId === sync.me?.id)) return;
    const nextOrder: SlapRecord[] = [
      ...slapOrder,
      {
        memberId: sync.me.id,
        name: sync.me.name,
        colorId: sync.me.colorId,
        order: slapOrder.length + 1,
      },
    ];
    setSlapOrder(nextOrder);
    playClick(soundEnabled);

    if (
      sync.isLiveRoom &&
      sync.members.length >= 3 &&
      nextOrder.length >= sync.members.length - 1
    ) {
      const slappedIds = new Set(nextOrder.map((s) => s.memberId));
      const remainingMember = sync.members.find((m) => !slappedIds.has(m.id));
      if (remainingMember) {
        setSmugOwlId(remainingMember.id);
        setPhase('sharing');
        playChime(soundEnabled);
      }
    }
  };

  const handleCrownSmugOwl = (playerId: string) => {
    setSmugOwlId(playerId);
    setPhase('sharing');
    setAllocations({});
    playChime(soundEnabled);
  };

  const handleRedealRiddle = () => {
    setRiddleOffset((o) => o + 1);
    setSlapOrder([]);
    setRpsCandidates([]);
    setRpsResultMsg(null);
    setGuestAnswers({});
    playClick(soundEnabled);
  };

  const handleRunRpsTiebreak = () => {
    const pool =
      rpsCandidates.length >= 2
        ? participants.filter((p) => rpsCandidates.includes(p.id))
        : participants;
    if (pool.length === 0) return;
    const throws = ['🪨 Rock', '📄 Paper', '✂️ Scissors'];
    const loser = pool[Math.floor(Math.random() * pool.length)];
    const winThrowIdx = Math.floor(Math.random() * 3);
    const loseThrow = throws[(winThrowIdx + 2) % 3];
    setRpsResultMsg(
      `RPS Tiebreak (${throws[winThrowIdx]} beats ${loseThrow}) → ${loser.name} is the Smug Owl!`
    );
    handleCrownSmugOwl(loser.id);
  };

  const adjustAllocation = (playerId: string, delta: number) => {
    if (playerId === smugOwlId) return;
    setAllocations((prev) => {
      const curr = prev[playerId] ?? 0;
      const total = Object.values(prev).reduce((s, n) => s + n, 0);
      if (delta > 0 && total >= CARDS_PER_ROUND) return prev;
      const nextVal = Math.max(0, Math.min(CARDS_PER_ROUND, curr + delta));
      return { ...prev, [playerId]: nextVal };
    });
    playClick(soundEnabled);
  };

  const handleResetMatch = () => {
    setMatchDeck(buildMatchDeck());
    setRoundIndex(0);
    setRiddleOffset(0);
    setPhase('riddle');
    setSlapOrder([]);
    setSmugOwlId(null);
    setCalmOwlIndex(0);
    setRpsCandidates([]);
    setRpsResultMsg(null);
    setGuestAnswers({});
    setAllocations({});
    committedRoundRef.current = null;
    setCommittedRound(null);
    setLocalScores({});
    setRoundHistory([]);
    playChime(soundEnabled);
  };

  // ==================== GUEST LIVE TABLE VIEW ====================
  if (sync.isGuest) {
    const pub = sync.publicState;
    const priv = sync.myPrivate;

    if (!pub) {
      return <GuestSyncCard title="Syncing Smug Owls Table…" />;
    }

    const amOwl = Boolean(priv?.isSmugOwl || (sync.me && pub.smugOwlId === sync.me.id));
    const guestRevealed = pub.phase !== 'riddle';
    const guestRiddleText =
      pub.leftCard && pub.conjunctionCard && pub.rightCard
        ? formatSmugOwlsRiddle(
            pub.leftCard.text,
            pub.conjunctionCard.text,
            pub.rightCard.text
          )
        : null;
    const guestStep =
      pub.phase === 'riddle'
        ? 0
        : pub.phase === 'slapping'
          ? 1
          : pub.phase === 'sharing'
            ? 2
            : 3;

    const handleGuestSendAnswer = (e: React.FormEvent) => {
      e.preventDefault();
      const cleaned = guestAnswerDraft.trim();
      if (!cleaned) return;
      sync.sendAction('submit-answer', { text: cleaned });
      setGuestAnswerSaved(true);
      playClick(soundEnabled);
    };

    const guestSteps =
      pub.playMode === 'whiteboard'
        ? ['Deal Cards', 'Write Answer', 'Share', 'Score 3 Cards']
        : ['Deal Cards', 'Slap Table', 'Share', 'Score 3 Cards'];

    const guestAllocTotal = Object.values(pub.allocations).reduce((s, n) => s + n, 0);
    const guestSortedStandings = [...pub.participants].sort(
      (a, b) => (pub.scores[b.id] ?? 0) - (pub.scores[a.id] ?? 0)
    );

    return (
      <div className="space-y-3">
        <GameStepBar
          steps={guestSteps}
          currentStep={guestStep}
          accentColor={game.accentColor}
          rightSlot={
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
              <Radio className="w-3 h-3" />
              Rd {Math.min(TOTAL_ROUNDS, pub.roundIndex + 1)}/{TOTAL_ROUNDS}
            </span>
          }
        />

        <RoundProgressPips
          currentRoundIndex={pub.roundIndex}
          completedRounds={pub.roundHistory.length}
        />

        <StageCard
          accentColor="#3730A3"
          eyebrow={pub.playMode === 'whiteboard' ? 'Calm Whiteboard Mode' : 'Table Slap Race'}
          title={
            guestRevealed && guestRiddleText
              ? guestRiddleText
              : `Round ${Math.min(TOTAL_ROUNDS, pub.roundIndex + 1)} Cards Ready`
          }
          headerAction={
            <div data-testid="smug-owls-standee" className="flex items-center gap-1.5">
              <SmugOwlStandeeSvg className="w-9 h-10 shrink-0" crowned={Boolean(pub.smugOwlName)} />
              {pub.smugOwlName && (
                <span className="px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-[#FEF3C7] text-[#78350F] border border-[#FCD34D]">
                  🦉 {pub.smugOwlName}{amOwl ? ' (You)' : ''}
                </span>
              )}
            </div>
          }
        >
          <RiddleCardStrip
            leftCard={pub.leftCard}
            conjunctionCard={pub.conjunctionCard}
            rightCard={pub.rightCard}
            revealed={guestRevealed}
            roundNumber={pub.roundIndex + 1}
          />
        </StageCard>

        {/* Guest Slapping Button */}
        {pub.phase === 'slapping' && pub.playMode === 'slap' && (
          <StageCard
            eyebrow="Think Fast!"
            title={
              priv?.hasSlapped
                ? `Slapped! (#${priv.slapRank} in order)`
                : 'Got a Clever Answer? Slap!'
            }
            accentColor="#C2410C"
          >
            {!priv?.hasSlapped ? (
              <PrimaryButton
                fullWidth
                size="lg"
                tone="coral"
                icon={<Hand className="w-5 h-5" />}
                onClick={() => {
                  sync.sendAction('slap');
                  playClick(soundEnabled);
                }}
              >
                SLAP THE TABLE!
              </PrimaryButton>
            ) : (
              <InlineTip tone="success" icon={<Check className="w-4 h-4" />}>
                You slapped #{priv.slapRank}. Waiting for the slowest player to become the Smug Owl…
              </InlineTip>
            )}
          </StageCard>
        )}

        {/* Optional Private Answer Box while thinking/sharing */}
        {(pub.phase === 'slapping' || pub.phase === 'sharing') && !amOwl && (
          <StageCard
            eyebrow="Optional Whiteboard Note"
            title="Type Your Answer (Private Until Share)"
            padding="compact"
          >
            <form onSubmit={handleGuestSendAnswer} className="space-y-2">
              <input
                type="text"
                value={guestAnswerDraft}
                onChange={(e) => {
                  setGuestAnswerDraft(e.target.value);
                  setGuestAnswerSaved(false);
                }}
                placeholder="Write a witty answer (optional)…"
                className="w-full px-3.5 py-2.5 rounded-xl border-2 border-[#CEBFA7] bg-[#FFFDF9] text-[#221D1A] text-sm font-semibold placeholder:text-[#786C61] focus:outline-none focus:ring-2 focus:ring-[#3730A3]"
              />
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#065F46]">
                  {priv?.myAnswer
                    ? `Saved privately: "${priv.myAnswer}"`
                    : guestAnswerSaved
                      ? 'Saved privately!'
                      : 'Hidden from everyone until Share phase'}
                </span>
                <PrimaryButton
                  type="submit"
                  size="sm"
                  tone="cobalt"
                  disabled={!guestAnswerDraft.trim()}
                  icon={<Send className="w-3.5 h-3.5" />}
                >
                  Save Answer
                </PrimaryButton>
              </div>
            </form>
          </StageCard>
        )}

        {/* Sharing Phase */}
        {(pub.phase === 'sharing' || pub.phase === 'scoring') && (
          <StageCard
            eyebrow="Share Answers"
            title={
              pub.smugOwlName
                ? `${pub.smugOwlName} is the Smug Owl!`
                : 'Read Answers Aloud'
            }
            accentColor="#C2410C"
          >
            {pub.slapOrder.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mb-3">
                {pub.slapOrder.map((s) => (
                  <span
                    key={s.memberId}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-extrabold bg-[#FFFDF9] border border-[#C5C8F7] text-[#1E1B4B]"
                  >
                    <span className="text-[#C2410C] tabular-nums">#{s.order}</span>
                    <span>{s.name}</span>
                  </span>
                ))}
              </div>
            )}

            {pub.revealedAnswers && pub.revealedAnswers.length > 0 && (
              <div className="space-y-1.5 mb-3">
                {pub.revealedAnswers.map((ans) => (
                  <div
                    key={ans.memberId}
                    className="rounded-xl bg-[#FFFDF9] border border-[#C5C8F7] px-3 py-2 flex items-center justify-between gap-2"
                  >
                    <span className="text-xs font-extrabold text-[#312E81]">{ans.name}</span>
                    <span className="font-hand text-base font-bold text-[#1E1B4B]">
                      &ldquo;{ans.text}&rdquo;
                    </span>
                  </div>
                ))}
              </div>
            )}

            {pub.phase === 'scoring' && amOwl && (
              <div className="space-y-2.5 pt-2 border-t border-[#E5D9C5]">
                <p className="text-xs font-bold text-[#1E1B4B]">
                  You are the Smug Owl! Award all 3 cards ({guestAllocTotal}/3 assigned):
                </p>
                {pub.participants
                  .filter((p) => p.id !== pub.smugOwlId)
                  .map((p) => {
                    const pts = pub.allocations[p.id] ?? 0;
                    return (
                      <div
                        key={p.id}
                        className="flex items-center justify-between gap-2 rounded-xl bg-[#F8F9FF] border border-[#C5C8F7] px-3 py-2"
                      >
                        <span className="text-sm font-bold text-[#1E1B4B]">{p.name}</span>
                        <div className="flex items-center gap-1.5">
                          <SecondaryButton
                            size="sm"
                            disabled={pts <= 0}
                            onClick={() => {
                              const next = { ...pub.allocations, [p.id]: Math.max(0, pts - 1) };
                              sync.sendAction('set-allocations', { allocations: next });
                            }}
                          >
                            −1
                          </SecondaryButton>
                          <span className="w-7 text-center font-display font-extrabold text-base text-[#1E1B4B] tabular-nums">
                            {pts}
                          </span>
                          <SecondaryButton
                            size="sm"
                            disabled={guestAllocTotal >= CARDS_PER_ROUND}
                            onClick={() => {
                              const next = { ...pub.allocations, [p.id]: pts + 1 };
                              sync.sendAction('set-allocations', { allocations: next });
                            }}
                          >
                            +1
                          </SecondaryButton>
                        </div>
                      </div>
                    );
                  })}
                <PrimaryButton
                  fullWidth
                  tone="emerald"
                  disabled={guestAllocTotal !== CARDS_PER_ROUND}
                  onClick={() => sync.sendAction('commit-scores')}
                >
                  Lock In 3 Cards
                </PrimaryButton>
              </div>
            )}
          </StageCard>
        )}

        {pub.phase === 'finished' && (
          <RoundEndCard
            eyebrow="8 Rounds Complete"
            title={`${guestSortedStandings[0]?.name ?? 'Winner'} Wins Smug Owls!`}
            detail={`Top score: ${pub.scores[guestSortedStandings[0]?.id ?? ''] ?? 0} cards out of 24`}
            waitingMessage="Host can start a fresh 8-round match anytime."
            hideHallOfFame
          />
        )}
      </div>
    );
  }

  // ==================== HOST & SOLO VIEW ====================
  const isRevealed = phase !== 'riddle';
  const stepBarIndex =
    phase === 'riddle'
      ? 0
      : phase === 'slapping'
        ? 1
        : phase === 'sharing'
          ? 2
          : 3;

  const wizardSteps =
    playMode === 'whiteboard'
      ? ['Deal Cards', 'Write Answers', 'Share Answers', 'Award 3 Cards']
      : ['Deal Cards', 'Think & Slap', 'Share Answers', 'Award 3 Cards'];

  const sortedStandings = [...participants].sort(
    (a, b) => getParticipantScore(b) - getParticipantScore(a)
  );
  const topScore = sortedStandings[0] ? getParticipantScore(sortedStandings[0]) : 0;
  const winners = sortedStandings.filter((p) => getParticipantScore(p) === topScore);

  // Quick preset helpers for 3-card scoring
  const applySweepPreset = (playerId: string) => {
    setAllocations({ [playerId]: 3 });
    playClick(soundEnabled);
  };

  const applySplit21Preset = (firstId: string, secondId: string) => {
    setAllocations({ [firstId]: 2, [secondId]: 1 });
    playClick(soundEnabled);
  };

  const applySplit111Preset = () => {
    if (answeringPlayers.length < 3) return;
    setAllocations({
      [answeringPlayers[0].id]: 1,
      [answeringPlayers[1].id]: 1,
      [answeringPlayers[2].id]: 1,
    });
    playClick(soundEnabled);
  };

  return (
    <div className="space-y-3">
      {/* Compact Score & Round Strip */}
      <CompactScoreStrip
        left={`Rd ${Math.min(TOTAL_ROUNDS, roundIndex + 1)}/${TOTAL_ROUNDS}`}
        items={sortedStandings.slice(0, 5).map((p, idx) => ({
          label: p.name,
          value: getParticipantScore(p),
          dotColor: getMarkerColor(p.colorId).hex,
          highlight: p.id === smugOwlId || (idx === 0 && getParticipantScore(p) > 0),
        }))}
        right={
          <ShowTableButton
            title="Smug Owls Riddle"
            subtitle={`Round ${Math.min(TOTAL_ROUNDS, roundIndex + 1)} of ${TOTAL_ROUNDS}`}
            accentColor="#3730A3"
          >
            <div className="space-y-6">
              <RiddleCardStrip
                leftCard={leftCard}
                conjunctionCard={conjunctionCard}
                rightCard={rightCard}
                revealed={isRevealed}
                roundNumber={roundIndex + 1}
                oversized
              />
              {isRevealed && (
                <div className="rounded-2xl bg-[#FFFDF9] border-2 border-[#3730A3] p-5 text-center shadow-sm">
                  <p className="font-display text-2xl sm:text-4xl font-extrabold text-[#1E1B4B]">
                    {assembledRiddle}
                  </p>
                </div>
              )}
            </div>
          </ShowTableButton>
        }
      />

      {/* Step Wizard */}
      {phase !== 'finished' && (
        <GameStepBar
          steps={wizardSteps}
          currentStep={stepBarIndex}
          accentColor="#3730A3"
          onBack={
            phase === 'scoring'
              ? () => setPhase('sharing')
              : phase === 'sharing'
                ? () => setPhase('slapping')
                : undefined
          }
          rightSlot={
            <span className="text-xs font-extrabold text-[#312E81] tabular-nums">
              {roundHistory.length}/{TOTAL_ROUNDS} scored
            </span>
          }
        />
      )}

      {/* Options Disclosure: Mode & Match Reset */}
      <OptionsDisclosure
        summary={[
          playMode === 'slap' ? 'Table Slap Race' : 'Calm Whiteboard Mode',
          playMode === 'whiteboard' && calmTimerEnabled ? '45s Timer' : '',
        ]}
      >
        <ChoicePills
          label="Play Mode"
          value={playMode}
          onChange={(next) => {
            setPlayMode(next);
            if (next === 'whiteboard' && phase === 'slapping' && !smugOwlId) {
              const rotatingOwl = participants[calmOwlIndex % participants.length];
              setSmugOwlId(rotatingOwl?.id ?? null);
            } else if (next === 'slap' && (phase === 'riddle' || phase === 'slapping')) {
              setSmugOwlId(null);
            }
            playClick(soundEnabled);
          }}
          accentColor="#3730A3"
          size="sm"
          options={[
            {
              value: 'slap',
              label: 'Table Slap Race (Default)',
              icon: <Hand className="w-3.5 h-3.5" />,
            },
            {
              value: 'whiteboard',
              label: 'Calm Whiteboard Mode (No-Slap)',
              icon: <PenLine className="w-3.5 h-3.5" />,
            },
          ]}
        />

        {playMode === 'whiteboard' && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#C5C8F7] bg-[#F8F9FF] px-3 py-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1E1B4B]">
              <Timer className="w-3.5 h-3.5 text-[#3730A3]" />
              Optional 45-Second Writing Timer
            </span>
            <ChoicePills
              size="sm"
              value={calmTimerEnabled ? 'on' : 'off'}
              onChange={(v) => setCalmTimerEnabled(v === 'on')}
              accentColor="#3730A3"
              options={[
                { value: 'on', label: '45s Timer On' },
                { value: 'off', label: 'No Timer' },
              ]}
            />
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <ConfirmButton
            label="Reset 8-Round Match"
            confirmLabel="Confirm New Match?"
            icon={<RotateCcw className="w-3.5 h-3.5" />}
            onConfirm={handleResetMatch}
          />
          {roundHistory.length > 0 && phase !== 'finished' && (
            <SecondaryButton
              size="sm"
              icon={<Trophy className="w-3.5 h-3.5" />}
              onClick={() => setPhase('finished')}
            >
              Finish Match Early
            </SecondaryButton>
          )}
        </div>
      </OptionsDisclosure>

      {/* Graceful < 3 Players Quick Roster Prompt (never locks out scoring!) */}
      {usingAdhocFallback && phase !== 'finished' && (
        <InlineTip
          tone="warm"
          icon={<Users className="w-4 h-4" />}
          action={
            <SecondaryButton size="sm" variant="warm" onClick={openScorekeeper}>
              Quick Roster
            </SecondaryButton>
          }
        >
          Smug Owls works best with 3+ players — using quick table labels below, or add your crew in Scorekeeper anytime!
        </InlineTip>
      )}

      {/* 8-Round Conjunction Progress Pips */}
      <RoundProgressPips
        currentRoundIndex={roundIndex}
        completedRounds={roundHistory.length}
      />

      {/* FINISHED PODIUM */}
      {phase === 'finished' ? (
        <RoundEndCard
          eyebrow="8-Round Match Complete"
          tone="plum"
          icon={<Crown className="w-5 h-5" />}
          title={
            winners.length > 1
              ? `Co-Champions: ${winners.map((w) => w.name).join(' & ')}!`
              : `${winners[0]?.name ?? 'Table Champion'} Wins Smug Owls!`
          }
          detail={`Won with ${topScore} card${topScore === 1 ? '' : 's'} out of ${roundHistory.length * CARDS_PER_ROUND} awarded across ${roundHistory.length} rounds.`}
          primaryAction={{
            label: 'Play New 8-Round Match',
            icon: <RotateCcw className="w-4 h-4" />,
            onClick: handleResetMatch,
          }}
        >
          <div className="space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {sortedStandings.slice(0, 3).map((p, idx) => {
                const color = getMarkerColor(p.colorId);
                return (
                  <div
                    key={p.id}
                    className={`rounded-2xl border-2 px-3 py-2.5 flex items-center justify-between gap-2 ${
                      idx === 0
                        ? 'bg-[#FFFBEB] border-[#F59E0B]'
                        : 'bg-[#FFFDF9] border-[#E5D9C5]'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-sm font-extrabold">
                        {idx === 0 ? '🥇' : idx === 1 ? '🥈' : '🥉'}
                      </span>
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: color.hex }}
                      />
                      <span className="text-sm font-extrabold text-[#1E1B4B] truncate">
                        {p.name}
                      </span>
                    </div>
                    <span className="font-display text-lg font-extrabold text-[#1E1B4B] tabular-nums">
                      {getParticipantScore(p)}
                    </span>
                  </div>
                );
              })}
            </div>

            {roundHistory.length > 0 && (
              <CollapsiblePanel
                title="8-Round Riddle Recap"
                badge={`${roundHistory.length} rounds`}
              >
                <div className="space-y-2">
                  {roundHistory.map((item) => (
                    <div
                      key={item.round}
                      className="rounded-xl border border-[#C5C8F7] bg-[#F8F9FF] px-3 py-2 text-xs space-y-1"
                    >
                      <div className="font-extrabold text-[#1E1B4B]">
                        Rd {item.round}: {item.riddleText}
                      </div>
                      <div className="text-[#5C5249] flex flex-wrap gap-2">
                        <span>🦉 Judge: {item.smugOwlName}</span>
                        <span>
                          •{' '}
                          {item.awards
                            .map((a) => `${a.playerName} (+${a.cards})`)
                            .join(', ')}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </CollapsiblePanel>
            )}
          </div>
        </RoundEndCard>
      ) : (
        <>
          {/* MAIN CARD TABLE STAGE */}
          <StageCard
            accentColor="#3730A3"
            ruleAnchor="turn"
            eyebrow={`Round ${roundIndex + 1} of ${TOTAL_ROUNDS}`}
            title={
              isRevealed ? (
                <span className="break-words">{assembledRiddle}</span>
              ) : (
                'Flip the 3 Riddle Cards to Begin!'
              )
            }
            hint={
              isRevealed
                ? 'No wrong grammar — interpret creatively!'
                : '89 unique Riddle cards split into Left & Right decks + 8-card Conjunction deck.'
            }
            headerAction={
              <div
                data-testid="smug-owls-standee"
                className="flex items-center gap-2 rounded-2xl border border-[#C5C8F7] bg-[#F8F9FF] px-2.5 py-1.5"
              >
                <SmugOwlStandeeSvg
                  className="w-10 h-11 shrink-0"
                  crowned={Boolean(smugOwl)}
                />
                <div className="text-left leading-tight">
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#4338CA]">
                    Smug Owl
                  </div>
                  <div className="text-xs font-extrabold text-[#1E1B4B] max-w-[90px] truncate">
                    {smugOwl ? smugOwl.name : 'Unclaimed'}
                  </div>
                </div>
              </div>
            }
            footer={
              phase === 'riddle' ? (
                <PrimaryButton
                  fullWidth
                  size="lg"
                  accentColor="#3730A3"
                  data-testid="smug-owls-reveal-btn"
                  icon={<Eye className="w-5 h-5" />}
                  onClick={handleRevealRiddle}
                >
                  Reveal Round {roundIndex + 1} Riddle
                </PrimaryButton>
              ) : phase === 'slapping' ? (
                <div className="w-full flex flex-wrap items-center justify-between gap-2">
                  <SecondaryButton
                    size="sm"
                    icon={<Shuffle className="w-3.5 h-3.5" />}
                    onClick={handleRedealRiddle}
                  >
                    Redeal Fresh Trio
                  </SecondaryButton>
                  <span className="text-xs font-semibold text-[#5C5249]">
                    {playMode === 'slap'
                      ? 'Slowest player becomes the Smug Owl!'
                      : `Smug Owl (${smugOwl?.name ?? 'Judge'}) sits out & judges.`}
                  </span>
                </div>
              ) : undefined
            }
          >
            <RiddleCardStrip
              leftCard={leftCard}
              conjunctionCard={conjunctionCard}
              rightCard={rightCard}
              revealed={isRevealed}
              roundNumber={roundIndex + 1}
            />
          </StageCard>

          {/* PHASE: SLAPPING / THINKING */}
          {phase === 'slapping' && (
            <StageCard
              accentColor="#C2410C"
              eyebrow={playMode === 'slap' ? 'Table Slap Race' : 'Calm Whiteboard Mode'}
              title={
                playMode === 'slap'
                  ? 'Slap the Table When You Have an Answer!'
                  : 'Write Your Answers on Whiteboards!'
              }
              hint={
                playMode === 'slap'
                  ? 'When only 1 player has not slapped, crown them the Smug Owl.'
                  : `${smugOwl?.name ?? 'Smug Owl'} sits out this round and prepares to judge.`
              }
            >
              <div className="space-y-3">
                {/* Live Table Slap Button for Host */}
                {playMode === 'slap' && sync.isLiveRoom && sync.me && (
                  <div className="space-y-2">
                    {!slapOrder.some((s) => s.memberId === sync.me?.id) ? (
                      <PrimaryButton
                        fullWidth
                        size="lg"
                        tone="coral"
                        icon={<Hand className="w-5 h-5" />}
                        onClick={handleHostSlap}
                      >
                        SLAP THE TABLE!
                      </PrimaryButton>
                    ) : (
                      <InlineTip tone="success" icon={<Check className="w-4 h-4" />}>
                        You slapped! Slap order:{' '}
                        {slapOrder.map((s) => `#${s.order} ${s.name}`).join(' · ')}
                      </InlineTip>
                    )}
                  </div>
                )}

                {/* Calm Whiteboard Mode: Optional 45s Timer + Ready button */}
                {playMode === 'whiteboard' && (
                  <div className="space-y-3">
                    {calmTimerEnabled && (
                      <TimerWidget
                        compact
                        initialSeconds={45}
                        soundEnabled={soundEnabled}
                        label="Whiteboard Thinking Clock"
                      />
                    )}
                    <PrimaryButton
                      fullWidth
                      size="lg"
                      accentColor="#C2410C"
                      data-testid="smug-owls-crown-btn"
                      icon={<ArrowRight className="w-5 h-5" />}
                      onClick={() => {
                        setPhase('sharing');
                        playChime(soundEnabled);
                      }}
                    >
                      Flip Whiteboards &amp; Share Answers
                    </PrimaryButton>
                  </div>
                )}

                {/* Table Slap Mode: Pick Slowest Player (Smug Owl) + Host Override */}
                {playMode === 'slap' && (
                  <div className="space-y-3">
                    <div>
                      <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#5C5249] mb-1.5">
                        {sync.isLiveRoom
                          ? 'Host Override: Crown Smug Owl / End Slapping'
                          : 'Who Was Last to Slap? (Crown as Smug Owl)'}
                      </div>
                      <div className="grid grid-cols-1 min-[420px]:grid-cols-2 sm:grid-cols-3 gap-2">
                        {participants.map((p) => {
                          const color = getMarkerColor(p.colorId);
                          const slapped = slapOrder.find((s) => s.memberId === p.id);
                          return (
                            <button
                              key={p.id}
                              type="button"
                              data-testid={`smug-owls-crown-${p.id}`}
                              onClick={() => handleCrownSmugOwl(p.id)}
                              className="p-2.5 rounded-xl border-2 border-[#C5C8F7] bg-[#FFFDF9] hover:bg-[#EFF1FC] hover:border-[#3730A3] text-left flex items-center justify-between gap-2 transition active:scale-[0.985]"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <span
                                  className="w-3 h-3 rounded-full shrink-0"
                                  style={{ backgroundColor: color.hex }}
                                />
                                <span className="text-sm font-extrabold text-[#1E1B4B] truncate">
                                  {p.name}
                                </span>
                              </div>
                              <span className="text-[11px] font-extrabold text-[#C2410C] shrink-0">
                                {slapped ? `#${slapped.order}` : '🦉 Crown'}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Simultaneous Last Slap / Deadlock RPS Tiebreaker */}
                    <div className="rounded-xl border border-[#FDBA74] bg-[#FFF7ED] p-3 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-[#9A3412]">
                          Simultaneous Last Slap? Run Rock-Paper-Scissors Tiebreaker
                        </span>
                        <SecondaryButton
                          size="sm"
                          variant="warm"
                          icon={<Dices className="w-3.5 h-3.5" />}
                          onClick={handleRunRpsTiebreak}
                        >
                          RPS Tiebreaker
                        </SecondaryButton>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {participants.map((p) => {
                          const picked = rpsCandidates.includes(p.id);
                          return (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() =>
                                setRpsCandidates((prev) =>
                                  picked
                                    ? prev.filter((id) => id !== p.id)
                                    : [...prev, p.id]
                                )
                              }
                              className={`px-2.5 py-1 rounded-full text-xs font-bold border transition ${
                                picked
                                  ? 'bg-[#C2410C] text-white border-[#9A3412]'
                                  : 'bg-[#FFFDF9] text-[#221D1A] border-[#CEBFA7]'
                              }`}
                            >
                              {p.name}
                            </button>
                          );
                        })}
                      </div>
                      {rpsResultMsg && (
                        <p className="text-xs font-bold text-[#9A3412]">{rpsResultMsg}</p>
                      )}
                    </div>
                  </div>
                )}

                {/* Editable ad-hoc names if Solo < 3 players */}
                {usingAdhocFallback && (
                  <div className="rounded-xl border border-[#E5D9C5] bg-[#FAF7F2] p-3 space-y-2">
                    <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#5C5249]">
                      Quick Table Names (Optional)
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {adhocNames.map((name, idx) => (
                        <input
                          key={idx}
                          type="text"
                          value={name}
                          onChange={(e) => {
                            const next = [...adhocNames];
                            next[idx] = e.target.value;
                            setAdhocNames(next);
                          }}
                          aria-label={`Ad-hoc player ${idx + 1} name`}
                          className="w-full px-3 py-1.5 rounded-lg border border-[#CEBFA7] bg-[#FFFDF9] text-[#221D1A] text-xs font-bold focus:outline-none focus:ring-2 focus:ring-[#3730A3]"
                        />
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </StageCard>
          )}

          {/* PHASE: SHARING ANSWERS */}
          {phase === 'sharing' && (
            <StageCard
              accentColor="#C2410C"
              eyebrow="Share Answers Aloud"
              title={`${smugOwl?.name ?? 'Smug Owl'} Holds the Standee!`}
              hint="Read answers in slap order (or clockwise). No wrong grammar!"
              footer={
                <PrimaryButton
                  fullWidth
                  size="lg"
                  accentColor="#3730A3"
                  data-testid="smug-owls-go-score-btn"
                  icon={<Award className="w-5 h-5" />}
                  onClick={() => {
                    setPhase('scoring');
                    playClick(soundEnabled);
                  }}
                >
                  Judge &amp; Award 3 Cards
                </PrimaryButton>
              }
            >
              <div className="space-y-3">
                {rpsResultMsg && (
                  <InlineTip tone="warm" icon={<Dices className="w-4 h-4" />}>
                    {rpsResultMsg}
                  </InlineTip>
                )}

                {slapOrder.length > 0 && (
                  <div>
                    <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#5C5249] mb-1.5">
                      Read-Aloud Order
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {slapOrder.map((s) => (
                        <span
                          key={s.memberId}
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold bg-[#F8F9FF] border border-[#C5C8F7] text-[#1E1B4B]"
                        >
                          <span className="text-[#C2410C] tabular-nums">#{s.order}</span>
                          <span>{s.name}</span>
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {Object.keys(guestAnswers).length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#5C5249]">
                      Submitted Table Answers
                    </div>
                    {Object.entries(guestAnswers).map(([memberId, ans]) => (
                      <div
                        key={memberId}
                        className="rounded-xl border border-[#C5C8F7] bg-[#F8F9FF] px-3 py-2 flex items-center justify-between gap-2"
                      >
                        <span className="text-xs font-extrabold text-[#312E81]">
                          {ans.name}
                        </span>
                        <span className="font-hand text-base font-bold text-[#1E1B4B]">
                          &ldquo;{ans.text}&rdquo;
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <span className="text-xs font-bold text-[#5C5249]">
                    Switch Smug Owl?
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {participants.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setSmugOwlId(p.id);
                          setAllocations({});
                          playClick(soundEnabled);
                        }}
                        className={`px-2.5 py-1 rounded-full text-xs font-bold border transition ${
                          p.id === smugOwlId
                            ? 'bg-[#3730A3] text-white border-[#312E81]'
                            : 'bg-[#FFFDF9] text-[#221D1A] border-[#CEBFA7] hover:bg-[#EFF1FC]'
                        }`}
                      >
                        {p.name}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </StageCard>
          )}

          {/* PHASE: SCORING (AWARD 3 CARDS) */}
          {phase === 'scoring' && (
            <StageCard
              accentColor="#047857"
              ruleAnchor="scoring"
              eyebrow="Smug Owl Judging"
              title={`Award the 3 Riddle Cards (${allocatedTotal}/3 Assigned)`}
              hint={`${smugOwl?.name ?? 'Smug Owl'} awards 3 pts total: 3–0 sweep, 2–1 split, or 1–1–1 share.`}
              footer={
                <PrimaryButton
                  fullWidth
                  size="lg"
                  tone="emerald"
                  data-testid="smug-owls-commit-btn"
                  disabled={allocatedTotal !== CARDS_PER_ROUND || committedRound === roundIndex}
                  icon={<Check className="w-5 h-5" />}
                  onClick={() => commitRoundScores(allocations, smugOwl?.name ?? null)}
                >
                  {allocatedTotal === CARDS_PER_ROUND
                    ? roundIndex + 1 >= TOTAL_ROUNDS
                      ? 'Award 3 Cards & Finish Match!'
                      : `Award 3 Cards & Deal Round ${roundIndex + 2}`
                    : `Assign ${remainingCards} More Card${remainingCards === 1 ? '' : 's'}`}
                </PrimaryButton>
              }
            >
              <div className="space-y-3">
                {/* Visual 3-card token pool */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#C5C8F7] bg-[#F8F9FF] px-3 py-2">
                  <span className="text-xs font-extrabold text-[#1E1B4B]">
                    Round {roundIndex + 1} Prize Cards:
                  </span>
                  <div className="flex items-center gap-1.5">
                    {['Left Riddle', 'Conjunction', 'Right Riddle'].map((label, idx) => {
                      const assigned = idx < allocatedTotal;
                      const isOrange = idx === 1;
                      return (
                        <span
                          key={label}
                          className={`px-2 py-0.5 rounded-lg text-[11px] font-extrabold border transition ${
                            assigned
                              ? 'bg-[#047857] text-white border-[#065F46]'
                              : isOrange
                                ? 'bg-[#FFF7ED] text-[#9A3412] border-[#FDBA74]'
                                : 'bg-[#EFF6FF] text-[#1E40AF] border-[#93C5FD]'
                          }`}
                        >
                          {assigned ? '✓ ' : ''}1 pt
                        </span>
                      );
                    })}
                  </div>
                </div>

                {/* Quick Presets */}
                {answeringPlayers.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#5C5249] mr-1">
                      Quick Presets:
                    </span>
                    {answeringPlayers.length >= 2 && (
                      <SecondaryButton
                        size="sm"
                        onClick={() =>
                          applySplit21Preset(answeringPlayers[0].id, answeringPlayers[1].id)
                        }
                      >
                        2–1 Split
                      </SecondaryButton>
                    )}
                    {answeringPlayers.length >= 3 && (
                      <SecondaryButton size="sm" onClick={applySplit111Preset}>
                        1–1–1 Share
                      </SecondaryButton>
                    )}
                    <SecondaryButton
                      size="sm"
                      variant="ghost"
                      onClick={() => setAllocations({})}
                    >
                      Clear
                    </SecondaryButton>
                  </div>
                )}

                {/* Answering Players Allocation List */}
                <div className="space-y-2">
                  {answeringPlayers.map((p) => {
                    const pts = allocations[p.id] ?? 0;
                    const color = getMarkerColor(p.colorId);
                    return (
                      <div
                        key={p.id}
                        className={`rounded-2xl border-2 px-3 py-2.5 flex flex-wrap items-center justify-between gap-2 transition ${
                          pts > 0
                            ? 'bg-[#ECFDF5] border-[#059669]'
                            : 'bg-[#FFFDF9] border-[#E5D9C5]'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-3 h-3 rounded-full shrink-0"
                            style={{ backgroundColor: color.hex }}
                          />
                          <span className="font-display text-sm sm:text-base font-extrabold text-[#1E1B4B] truncate">
                            {p.name}
                          </span>
                          <span className="text-xs font-bold text-[#5C5249] tabular-nums">
                            ({getParticipantScore(p)} total)
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => applySweepPreset(p.id)}
                            className="px-2.5 py-1 rounded-lg text-[11px] font-extrabold bg-[#E0E7FF] text-[#312E81] border border-[#C5C8F7] hover:bg-[#C7D2FE] transition"
                          >
                            All 3
                          </button>
                          <button
                            type="button"
                            aria-label={`Remove 1 card from ${p.name}`}
                            disabled={pts <= 0}
                            onClick={() => adjustAllocation(p.id, -1)}
                            className="w-8 h-8 rounded-lg border border-[#CEBFA7] bg-[#FFFDF9] text-[#221D1A] flex items-center justify-center disabled:opacity-40 hover:bg-[#F5ECDC] transition"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-7 text-center font-display text-lg font-extrabold text-[#1E1B4B] tabular-nums">
                            {pts}
                          </span>
                          <button
                            type="button"
                            data-testid={`smug-owls-add-${p.id}`}
                            aria-label={`Award 1 card to ${p.name}`}
                            disabled={allocatedTotal >= CARDS_PER_ROUND}
                            onClick={() => adjustAllocation(p.id, 1)}
                            className="w-8 h-8 rounded-lg border border-[#047857] bg-[#047857] text-white flex items-center justify-center disabled:opacity-40 hover:bg-[#065F46] transition"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </StageCard>
          )}
        </>
      )}

      {/* Subtle Collapsible Sample Inspiration Drawer */}
      <CollapsiblePanel
        title="Sample Inspiration"
        badge={`${SMUG_OWLS_SAMPLE_ANSWERS.length} examples`}
        icon={<Lightbulb className="w-4 h-4 text-[#D97706]" />}
      >
        <div className="space-y-2.5">
          <p className="text-xs text-[#5C5249]">
            Need a spark? Look at how clever, literal, or punny answers fit any Smug Owls riddle:
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {SMUG_OWLS_SAMPLE_ANSWERS.map((sample) => (
              <div
                key={sample.riddle}
                className="rounded-xl border border-[#C5C8F7] bg-[#F8F9FF] p-3 space-y-1.5"
              >
                <div className="font-display text-xs sm:text-sm font-extrabold text-[#1E1B4B]">
                  {sample.riddle}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {sample.answers.map((ans) => (
                    <span
                      key={ans}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#FFFDF9] text-[#312E81] border border-[#C5C8F7]"
                    >
                      <Sparkles className="w-2.5 h-2.5 text-[#C2410C]" />
                      {ans}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </CollapsiblePanel>
    </div>
  );
};

export default SmugOwlsCompanion;
