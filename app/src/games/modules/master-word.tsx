import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Eye,
  Plus,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Star,
  ThumbsUp,
  Timer,
  X,
  XCircle,
} from 'lucide-react';
import type { GameCompanionProps } from '../../types/game';
import { PrivacyCurtain } from '../../components/PrivacyCurtain';
import { TimerWidget } from '../../components/TimerWidget';
import { playBuzzer, playChime, playClick } from '../../utils/audio';
import {
  MASTER_WORD_ENTRIES,
  getMasterWordRank,
  type MasterWordEntry,
  type MasterWordTier,
} from '../data/master-word';

const MAX_ROUNDS = 7;
const MAX_SOLUTIONS = 3;

interface ClueChip {
  id: string;
  text: string;
}

interface RoundRowState {
  round: number;
  clues: ClueChip[];
  hotCount: number | null; // null = not scored yet; 0..4 (where 4 represents 4+)
}

interface SolutionAttempt {
  id: string;
  round: number;
  guess: string;
  correct: boolean;
}

type GameOutcome =
  | { status: 'playing' }
  | { status: 'won'; roundSolved: number; winningGuess: string }
  | { status: 'lost'; reason: 'out-of-solutions' | 'out-of-rounds' | 'clue-trap' };

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function createInitialRows(): RoundRowState[] {
  return Array.from({ length: MAX_ROUNDS }, (_, idx) => ({
    round: idx + 1,
    clues: [],
    hotCount: null,
  }));
}

const TIER_STYLES: Record<
  MasterWordTier,
  { bg: string; text: string; border: string; activeBg: string }
> = {
  Easy: {
    bg: '#ECFDF5',
    text: '#065F46',
    border: '#A7F3D0',
    activeBg: '#047857',
  },
  Medium: {
    bg: '#FFFBEB',
    text: '#92400E',
    border: '#FDE68A',
    activeBg: '#B45309',
  },
  Hard: {
    bg: '#EEF2FF',
    text: '#3730A3',
    border: '#C7D2FE',
    activeBg: '#4338CA',
  },
};

const MasterWordCompanion: React.FC<GameCompanionProps> = ({
  players,
  openTimer,
  soundEnabled,
}) => {
  const [tierFilter, setTierFilter] = useState<MasterWordTier | 'All'>('All');
  const [deck, setDeck] = useState<MasterWordEntry[]>(() =>
    shuffleArray(MASTER_WORD_ENTRIES)
  );
  const [deckIndex, setDeckIndex] = useState(0);
  const [guideId, setGuideId] = useState<string>(players[0]?.id ?? '');
  const [curtainMode, setCurtainMode] = useState<'hold' | 'tap'>('hold');
  const [showInlineTimer, setShowInlineTimer] = useState(false);

  // 7-round deduction log state
  const [activeRound, setActiveRound] = useState(1);
  const [rows, setRows] = useState<RoundRowState[]>(() => createInitialRows());
  const [clueDraft, setClueDraft] = useState('');

  // Guide Joker (1x per game)
  const [jokerUsed, setJokerUsed] = useState(false);
  const [jokerSelecting, setJokerSelecting] = useState(false);
  const [jokerClueId, setJokerClueId] = useState<string | null>(null);
  const [jokerRoundFallback, setJokerRoundFallback] = useState<number | null>(null);

  // 3 Solution attempts & Game outcome
  const [solutionDraft, setSolutionDraft] = useState('');
  const [solutions, setSolutions] = useState<SolutionAttempt[]>([]);
  const [outcome, setOutcome] = useState<GameOutcome>({ status: 'playing' });

  const currentWord = deck[deckIndex % deck.length];
  const guidePlayer = players.find((p) => p.id === guideId) ?? null;
  const solutionsRemaining = Math.max(0, MAX_SOLUTIONS - solutions.length);
  const isPlaying = outcome.status === 'playing';
  const tierStyle = TIER_STYLES[currentWord.tier];

  const victoryRank = useMemo(
    () => (outcome.status === 'won' ? getMasterWordRank(outcome.roundSolved) : null),
    [outcome]
  );

  const resetBoardForNewWord = (nextDeck?: MasterWordEntry[], nextIdx?: number) => {
    if (nextDeck) setDeck(nextDeck);
    if (typeof nextIdx === 'number') setDeckIndex(nextIdx);
    setActiveRound(1);
    setRows(createInitialRows());
    setClueDraft('');
    setJokerUsed(false);
    setJokerSelecting(false);
    setJokerClueId(null);
    setJokerRoundFallback(null);
    setSolutionDraft('');
    setSolutions([]);
    setOutcome({ status: 'playing' });
  };

  const handleSelectTier = (tier: MasterWordTier | 'All') => {
    setTierFilter(tier);
    const pool =
      tier === 'All'
        ? MASTER_WORD_ENTRIES
        : MASTER_WORD_ENTRIES.filter((entry) => entry.tier === tier);
    resetBoardForNewWord(shuffleArray(pool), 0);
    playClick(soundEnabled);
  };

  const dealNewSecretWord = () => {
    const nextIdx = deckIndex + 1;
    if (nextIdx >= deck.length) {
      const pool =
        tierFilter === 'All'
          ? MASTER_WORD_ENTRIES
          : MASTER_WORD_ENTRIES.filter((entry) => entry.tier === tierFilter);
      resetBoardForNewWord(shuffleArray(pool), 0);
    } else {
      resetBoardForNewWord(undefined, nextIdx);
    }
    playChime(soundEnabled);
  };

  const addClueToRound = (roundNum: number) => {
    const cleaned = clueDraft.trim();
    if (!cleaned || !isPlaying) return;
    setRows((prev) =>
      prev.map((row) =>
        row.round === roundNum
          ? {
              ...row,
              clues: [
                ...row.clues,
                {
                  id: `clue-${roundNum}-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                  text: cleaned,
                },
              ],
            }
          : row
      )
    );
    setClueDraft('');
    playClick(soundEnabled);
  };

  const removeClue = (roundNum: number, clueId: string) => {
    setRows((prev) =>
      prev.map((row) =>
        row.round === roundNum
          ? { ...row, clues: row.clues.filter((c) => c.id !== clueId) }
          : row
      )
    );
    if (jokerClueId === clueId) {
      setJokerClueId(null);
      setJokerUsed(false);
    }
    playClick(soundEnabled);
  };

  const setRoundHotCount = (roundNum: number, count: number) => {
    if (!isPlaying) return;
    setRows((prev) =>
      prev.map((row) => (row.round === roundNum ? { ...row, hotCount: count } : row))
    );
    playClick(soundEnabled);
    // Smoothly advance highlight to next round if Guide just scored the active round
    if (roundNum === activeRound && roundNum < MAX_ROUNDS) {
      setActiveRound(roundNum + 1);
    }
  };

  const handleClueChipClick = (clueId: string) => {
    if (!jokerSelecting) return;
    setJokerClueId(clueId);
    setJokerRoundFallback(null);
    setJokerUsed(true);
    setJokerSelecting(false);
    playChime(soundEnabled);
  };

  const toggleJokerMode = () => {
    if (jokerUsed) {
      // Allow Guide to reset Joker if tapped accidentally
      setJokerUsed(false);
      setJokerClueId(null);
      setJokerRoundFallback(null);
      setJokerSelecting(false);
      playClick(soundEnabled);
      return;
    }
    const anyTypedClues = rows.some((r) => r.clues.length > 0);
    if (anyTypedClues) {
      setJokerSelecting((v) => !v);
      playClick(soundEnabled);
    } else {
      // Physical whiteboard table play without typed clues: mark Joker spent for current round
      setJokerUsed(true);
      setJokerRoundFallback(activeRound);
      playChime(soundEnabled);
    }
  };

  const submitSolution = (isCorrect: boolean) => {
    if (!isPlaying || solutionsRemaining <= 0) return;
    const guessText = solutionDraft.trim() || (isCorrect ? currentWord.word : `Guess #${solutions.length + 1}`);
    const attempt: SolutionAttempt = {
      id: `sol-${Date.now()}`,
      round: activeRound,
      guess: guessText,
      correct: isCorrect,
    };
    const nextSolutions = [...solutions, attempt];
    setSolutions(nextSolutions);
    setSolutionDraft('');

    if (isCorrect) {
      setOutcome({
        status: 'won',
        roundSolved: activeRound,
        winningGuess: guessText,
      });
      playChime(soundEnabled);
    } else if (nextSolutions.length >= MAX_SOLUTIONS) {
      setOutcome({ status: 'lost', reason: 'out-of-solutions' });
      playBuzzer(soundEnabled);
    } else {
      playBuzzer(soundEnabled);
    }
  };

  const triggerDefeat = (reason: 'out-of-rounds' | 'clue-trap') => {
    setOutcome({ status: 'lost', reason });
    playBuzzer(soundEnabled);
  };

  return (
    <div className="space-y-5">
      {/* Top Difficulty & Guide Bar */}
      <div className="cardstock-card rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(['All', 'Easy', 'Medium', 'Hard'] as const).map((tier) => {
            const active = tierFilter === tier;
            const activeBg =
              tier === 'All' ? '#4338CA' : TIER_STYLES[tier].activeBg;
            return (
              <button
                key={tier}
                type="button"
                onClick={() => handleSelectTier(tier)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold border transition ${
                  active
                    ? 'text-white border-transparent shadow-xs'
                    : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#F5EFE6]'
                }`}
                style={active ? { backgroundColor: activeBg } : undefined}
              >
                {tier === 'All' ? 'All Tiers' : tier}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {players.length > 0 && (
            <label className="inline-flex items-center gap-1.5 text-xs font-bold text-[#525B6E]">
              <span>Guide:</span>
              <select
                value={guideId}
                onChange={(e) => setGuideId(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg border border-[#D3C9B8] bg-white text-[#1F2430] text-xs font-bold focus:outline-none focus:ring-2 focus:ring-[#4338CA]"
              >
                <option value="">Any Player</option>
                {players.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
          )}

          <button
            type="button"
            onClick={() => openTimer(90, true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
          >
            <Timer className="w-3.5 h-3.5 text-[#4338CA]" />
            90s Drawer
          </button>

          <button
            type="button"
            onClick={() => {
              setShowInlineTimer((v) => !v);
              playClick(soundEnabled);
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
              showInlineTimer
                ? 'bg-[#4338CA] text-white border-[#4338CA]'
                : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#F5EFE6]'
            }`}
          >
            <Timer className="w-3.5 h-3.5" />
            {showInlineTimer ? 'Hide Timer' : 'Inline Timer'}
          </button>

          <button
            type="button"
            onClick={dealNewSecretWord}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold text-white bg-[#4338CA] hover:bg-[#3730A3] transition"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            New Secret Word
          </button>
        </div>
      </div>

      {/* Victory / Defeat Final Reveal Banner */}
      {outcome.status !== 'playing' && (
        <div
          className="rounded-2xl border-2 p-6 text-center"
          style={
            outcome.status === 'won' && victoryRank
              ? {
                  backgroundColor: victoryRank.badgeBg,
                  borderColor: victoryRank.borderHex,
                }
              : {
                  backgroundColor: '#FFF1F2',
                  borderColor: '#FECDD3',
                }
          }
        >
          <div className="w-14 h-14 rounded-2xl bg-white border border-[#E5DFD3] flex items-center justify-center mx-auto mb-3 shadow-xs">
            {outcome.status === 'won' ? (
              <Award
                className="w-7 h-7"
                style={{ color: victoryRank?.badgeText ?? '#065F46' }}
              />
            ) : (
              <AlertTriangle className="w-7 h-7 text-[#BE123C]" />
            )}
          </div>

          <span
            className="text-xs font-extrabold uppercase tracking-wider"
            style={{
              color:
                outcome.status === 'won'
                  ? victoryRank?.badgeText ?? '#065F46'
                  : '#9F1239',
            }}
          >
            {outcome.status === 'won'
              ? `Victory! Rank: ${victoryRank?.title}`
              : outcome.reason === 'clue-trap'
                ? 'Instant Defeat — Master Word Written as a Regular Clue!'
                : outcome.reason === 'out-of-solutions'
                  ? 'Defeat — All 3 Solution Attempts Spent'
                  : 'Defeat — Round 7 Ended Unsolved'}
          </span>

          <h3 className="font-display text-3xl sm:text-4xl font-extrabold text-[#1F2430] mt-1">
            Secret Master Word: <span className="text-[#4338CA]">{currentWord.word}</span>
          </h3>

          <p className="text-sm text-[#525B6E] mt-1 mb-5">
            {outcome.status === 'won'
              ? victoryRank?.subtitle
              : `Category Hint was "${currentWord.hint}" (${currentWord.tier}). Shuffle a new word and try again!`}
          </p>

          <button
            type="button"
            onClick={dealNewSecretWord}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl font-bold text-sm text-white bg-[#4338CA] hover:bg-[#3730A3] shadow-sm transition"
          >
            <Sparkles className="w-4 h-4" />
            Deal Next Master Word
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Left Column: Public Hint + Guide PrivacyCurtain + Final Solution Attempts */}
        <div className="xl:col-span-5 space-y-4">
          {/* Public Seeker Hint Card */}
          <div className="cardstock-card rounded-2xl overflow-hidden">
            <div className="h-2 w-full bg-[#4338CA]" />
            <div className="p-5 text-center">
              <div className="flex items-center justify-between gap-2 mb-3">
                <span className="text-xs font-extrabold uppercase tracking-wider text-[#525B6E]">
                  Public Seeker Hint
                </span>
                <span
                  className="px-2.5 py-0.5 rounded-full text-xs font-extrabold border"
                  style={{
                    backgroundColor: tierStyle.bg,
                    color: tierStyle.text,
                    borderColor: tierStyle.border,
                  }}
                >
                  {currentWord.tier}
                </span>
              </div>

              <div className="whiteboard-frame rounded-xl py-5 px-4">
                <span className="text-[11px] font-bold uppercase tracking-widest text-[#6B7280]">
                  Category
                </span>
                <div className="font-display text-3xl sm:text-4xl font-extrabold text-[#1F2430] mt-1">
                  {currentWord.hint}
                </div>
              </div>
              <p className="text-xs text-[#525B6E] mt-3">
                Round <strong className="text-[#1F2430]">{activeRound} of {MAX_ROUNDS}</strong> • Word{' '}
                {deckIndex + 1} of {deck.length}
              </p>
            </div>
          </div>

          {/* Guide-Only Secret Word Vault */}
          <div className="space-y-2">
            <div className="flex items-center justify-between px-1">
              <span className="text-xs font-extrabold uppercase tracking-wider text-[#525B6E]">
                Guide Vault (Secret Word)
              </span>
              <button
                type="button"
                onClick={() => setCurtainMode((m) => (m === 'hold' ? 'tap' : 'hold'))}
                className="text-xs font-bold text-[#4338CA] hover:underline"
              >
                Mode: {curtainMode === 'hold' ? 'Hold to Peek' : 'Tap to Toggle'}
              </button>
            </div>

            <PrivacyCurtain
              mode={curtainMode}
              markerColorId="indigo"
              playerName={guidePlayer?.name ?? 'Guide'}
              title="Guide Eyes Only"
              subtitle="Hold or tap to view the secret Master Word. Seekers must NOT peek!"
              revealLabel="Peek Secret Master Word"
              doneLabel="Hide Secret Word"
              resetKey={currentWord.id}
            >
              <div className="text-center py-2">
                <span className="text-xs font-extrabold uppercase tracking-widest text-[#4338CA]">
                  Secret Master Word ({currentWord.hint})
                </span>
                <div className="font-display text-4xl sm:text-5xl font-extrabold text-[#1F2430] mt-2">
                  {currentWord.word}
                </div>
                <p className="mt-3 text-xs text-[#525B6E] max-w-xs mx-auto">
                  Award thumbs-up tokens for helpful clues (total count only — never reveal which clues!).
                </p>
              </div>
            </PrivacyCurtain>
          </div>

          {/* 3-Attempt Final Solution Reveal Panel */}
          <div className="cardstock-card rounded-2xl p-5">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div>
                <h3 className="font-display text-lg font-bold text-[#1F2430] flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-[#BE123C]" />
                  Final Solution Attempts
                </h3>
                <p className="text-xs text-[#525B6E]">
                  Seekers get 3 total guesses (official rules: starting Round 2+).
                </p>
              </div>
              <div className="flex items-center gap-1.5" aria-label={`${solutionsRemaining} attempts left`}>
                {[0, 1, 2].map((slot) => {
                  const attempt = solutions[slot];
                  const isUsed = Boolean(attempt);
                  return (
                    <span
                      key={slot}
                      className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-extrabold border-2 ${
                        !isUsed
                          ? 'bg-[#FFF1F2] border-[#E11D48] text-[#BE123C]'
                          : attempt.correct
                            ? 'bg-[#047857] border-[#047857] text-white'
                            : 'bg-[#E5DFD3] border-[#D3C9B8] text-[#525B6E] line-through'
                      }`}
                    >
                      {!isUsed ? slot + 1 : attempt.correct ? '✓' : '✕'}
                    </span>
                  );
                })}
              </div>
            </div>

            {isPlaying && (
              <div className="space-y-2.5">
                <input
                  type="text"
                  value={solutionDraft}
                  onChange={(e) => setSolutionDraft(e.target.value)}
                  placeholder="Type Seekers' Solution guess (optional)..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#4338CA]"
                />

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => submitSolution(true)}
                    className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl font-bold text-xs text-white bg-[#047857] hover:bg-[#065F46] shadow-xs transition"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    Correct! Solved!
                  </button>
                  <button
                    type="button"
                    onClick={() => submitSolution(false)}
                    className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl font-bold text-xs text-white bg-[#BE123C] hover:bg-[#9F1239] shadow-xs transition"
                  >
                    <XCircle className="w-4 h-4" />
                    Wrong ({solutionsRemaining - 1} left)
                  </button>
                </div>

                <div className="pt-2 border-t border-[#E5DFD3] flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => triggerDefeat('clue-trap')}
                    className="text-xs font-bold text-[#BE123C] hover:underline"
                    title="Official Trap Rule: writing the exact Master Word as a regular clue ends the game immediately!"
                  >
                    Trap! Written as Regular Clue
                  </button>
                  <button
                    type="button"
                    onClick={() => triggerDefeat('out-of-rounds')}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#525B6E] hover:text-[#1F2430] underline"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    Give Up &amp; Reveal
                  </button>
                </div>
              </div>
            )}

            {solutions.length > 0 && (
              <div className="mt-3 pt-3 border-t border-[#E5DFD3] space-y-1.5">
                {solutions.map((sol, i) => (
                  <div
                    key={sol.id}
                    className="flex items-center justify-between text-xs px-3 py-1.5 rounded-lg bg-[#FAF7F2] border border-[#EDE7DC]"
                  >
                    <span className="font-bold text-[#1F2430]">
                      #{i + 1} (R{sol.round}): {sol.guess}
                    </span>
                    <span
                      className={`font-extrabold ${
                        sol.correct ? 'text-[#047857]' : 'text-[#BE123C]'
                      }`}
                    >
                      {sol.correct ? 'SOLVED!' : 'Missed'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {showInlineTimer && (
            <TimerWidget
              initialSeconds={90}
              soundEnabled={soundEnabled}
              compact
              label="Seeker Phase Timer (90s)"
            />
          )}
        </div>

        {/* Right Column: 7-Round Interactive Clue Log & Thumbs-Up Token Tracker */}
        <div className="xl:col-span-7 cardstock-card rounded-2xl p-5 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="font-display text-xl font-bold text-[#1F2430]">
                7-Round Clue &amp; Hot-Token Log
              </h3>
              <p className="text-xs text-[#525B6E]">
                Log Seekers&apos; clues (optional) and tap how many thumbs-up tokens the Guide awards each round.
              </p>
            </div>

            {/* Guide Joker Tracker (1x per game) */}
            <button
              type="button"
              onClick={toggleJokerMode}
              disabled={!isPlaying}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold border-2 transition disabled:opacity-50 ${
                jokerUsed
                  ? 'bg-[#FFFBEB] text-[#92400E] border-[#F59E0B]'
                  : jokerSelecting
                    ? 'bg-[#D97706] text-white border-[#D97706] shadow-xs'
                    : 'bg-white text-[#92400E] border-[#FDE68A] hover:bg-[#FFFBEB]'
              }`}
              title="1x per game: Guide may confirm ONE specific clue that earned a thumbs-up token"
            >
              <Star className={`w-4 h-4 ${jokerUsed || jokerSelecting ? 'fill-current' : ''}`} />
              {jokerUsed
                ? jokerRoundFallback
                  ? `Joker Used (R${jokerRoundFallback}) • Reset`
                  : 'Joker Used • Reset'
                : jokerSelecting
                  ? 'Tap Any Clue Chip Below!'
                  : 'Guide Joker (1× Ready)'}
            </button>
          </div>

          {jokerSelecting && (
            <div className="mb-3 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] px-3.5 py-2.5 text-xs font-bold text-[#92400E] flex items-center justify-between gap-2">
              <span>
                Tap any clue chip in any round to crown it with the Guide&apos;s Joker Star!
              </span>
              <button
                type="button"
                onClick={() => setJokerSelecting(false)}
                className="underline font-extrabold"
              >
                Cancel
              </button>
            </div>
          )}

          {/* 7-Row Ladder */}
          <div className="space-y-2.5 flex-1">
            {rows.map((row) => {
              const isActive = isPlaying && row.round === activeRound;
              const isScored = row.hotCount !== null;

              return (
                <div
                  key={row.round}
                  onClick={() => isPlaying && setActiveRound(row.round)}
                  className={`rounded-xl p-3.5 border-2 transition ${
                    isActive
                      ? 'bg-[#EEF2FF]/65 border-[#4338CA] shadow-xs'
                      : isScored
                        ? 'bg-white border-[#E5DFD3]'
                        : 'bg-[#FAF7F2] border-[#EDE7DC]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    {/* Round Number Badge + Clues */}
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-extrabold shrink-0 ${
                          isActive
                            ? 'bg-[#4338CA] text-white'
                            : isScored
                              ? 'bg-[#1F2430] text-white'
                              : 'bg-white border border-[#D3C9B8] text-[#525B6E]'
                        }`}
                      >
                        R{row.round}
                      </span>
                      <span className="text-xs font-extrabold text-[#1F2430]">
                        Round {row.round}
                        {row.round === 1 && (
                          <span className="ml-1.5 font-semibold text-[#525B6E]">
                            (Clues only)
                          </span>
                        )}
                        {row.round === 7 && (
                          <span className="ml-1.5 font-semibold text-[#B45309]">
                            (Final Round!)
                          </span>
                        )}
                      </span>
                    </div>

                    {/* Guide Thumbs-Up Token Selector (0, 1, 2, 3, 4+) */}
                    <div
                      className="flex items-center gap-1"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <span className="text-[11px] font-bold text-[#525B6E] mr-1 hidden sm:inline">
                        Hot Clues:
                      </span>
                      {[0, 1, 2, 3, 4].map((count) => {
                        const selected = row.hotCount === count;
                        const label = count === 4 ? '4+' : String(count);
                        return (
                          <button
                            key={count}
                            type="button"
                            disabled={!isPlaying}
                            onClick={() => setRoundHotCount(row.round, count)}
                            className={`inline-flex items-center gap-0.5 px-2.5 py-1 rounded-lg text-xs font-extrabold border transition disabled:opacity-60 ${
                              selected
                                ? count === 0
                                  ? 'bg-[#475569] text-white border-[#475569]'
                                  : 'bg-[#B45309] text-white border-[#B45309] shadow-xs'
                                : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#FFFBEB]'
                            }`}
                            title={`Award ${label} thumbs-up token${count === 1 ? '' : 's'} for Round ${row.round}`}
                          >
                            {count > 0 && <ThumbsUp className="w-3 h-3" />}
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Clue Chips */}
                  {row.clues.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {row.clues.map((clue) => {
                        const isJokerTarget = jokerClueId === clue.id;
                        return (
                          <div
                            key={clue.id}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleClueChipClick(clue.id);
                            }}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border transition ${
                              isJokerTarget
                                ? 'bg-[#FFFBEB] text-[#92400E] border-2 border-[#D97706] shadow-xs'
                                : jokerSelecting
                                  ? 'bg-white text-[#1F2430] border-[#D97706] cursor-pointer hover:bg-[#FFFBEB]'
                                  : 'bg-white text-[#1F2430] border-[#D3C9B8]'
                            }`}
                          >
                            {isJokerTarget && (
                              <Star className="w-3.5 h-3.5 text-[#D97706] fill-current" />
                            )}
                            <span>{clue.text}</span>
                            {isPlaying && !jokerSelecting && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  removeClue(row.round, clue.id);
                                }}
                                className="text-[#6B7280] hover:text-[#BE123C]"
                                aria-label={`Remove clue ${clue.text}`}
                              >
                                <X className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Add Clue Input on Active Row */}
                  {isActive && (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        addClueToRound(row.round);
                      }}
                      onClick={(e) => e.stopPropagation()}
                      className="mt-2.5 flex items-center gap-2"
                    >
                      <input
                        type="text"
                        value={clueDraft}
                        onChange={(e) => setClueDraft(e.target.value)}
                        placeholder={`Add Round ${row.round} clue (e.g. Mammal, Stripes)...`}
                        className="flex-1 px-3 py-1.5 rounded-lg border border-[#D3C9B8] bg-white text-[#1F2430] text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#4338CA]"
                      />
                      <button
                        type="submit"
                        disabled={!clueDraft.trim()}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold text-white bg-[#4338CA] hover:bg-[#3730A3] disabled:opacity-40 transition"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Add
                      </button>
                    </form>
                  )}
                </div>
              );
            })}
          </div>

          {/* Rank Legend Footer */}
          <div className="mt-4 pt-3.5 border-t border-[#E5DFD3] flex flex-wrap items-center justify-between gap-2 text-xs text-[#525B6E]">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-extrabold text-[#1F2430]">Victory Ranks:</span>
              <span className="px-2 py-0.5 rounded-full bg-[#ECFDF5] text-[#065F46] font-bold">
                R1–4 Master Fox
              </span>
              <span className="px-2 py-0.5 rounded-full bg-[#EFF6FF] text-[#1E40AF] font-bold">
                R5–6 Bloodhound
              </span>
              <span className="px-2 py-0.5 rounded-full bg-[#FFFBEB] text-[#92400E] font-bold">
                R7 Eagle Eye
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default MasterWordCompanion;
