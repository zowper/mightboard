import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookmarkCheck,
  Check,
  ChevronLeft,
  ChevronRight,
  Lock,
  Plus,
  Radio,
  RotateCcw,
  Shuffle,
  Sparkles,
  Trophy,
  Undo2,
  UserCheck,
  Users,
  Volume2,
} from 'lucide-react';
import type { GameCompanionProps } from '../../types/game';
import { useLeaderboard } from '../../context/LeaderboardContext';
import { useGameSync } from '../../hooks/useGameSync';
import { getMarkerColor } from '../../utils/colors';
import { playChime, playClick } from '../../utils/audio';
import {
  HERD_CATEGORIES,
  HERD_MENTALITY_QUESTIONS,
  type HerdCategory,
  type HerdQuestion,
} from '../data/herd-mentality';

const BASE_WIN_TARGET = 8;

interface HerdMentalityPublicState {
  question: HerdQuestion;
  round: number;
  cardIndex: number;
  deckLength: number;
  pinkCowHolderId: string | null;
  pinkCowHolderName: string | null;
  winTarget: number;
  awardedThisRound: string[];
  mooPulseId: number;
  wranglerName: string | null;
}

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Playful offline Web Audio "Moooo!" synthesizer for slow writers.
 */
function playMooSound(enabled: boolean): void {
  if (!enabled || typeof window === 'undefined') return;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return;
  try {
    const ctx = new Ctx();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.linearRampToValueAtTime(175, now + 0.22);
    osc.frequency.exponentialRampToValueAtTime(118, now + 0.82);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, now);
    filter.frequency.linearRampToValueAtTime(640, now + 0.25);
    filter.frequency.linearRampToValueAtTime(280, now + 0.82);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.08);
    gain.gain.setValueAtTime(0.13, now + 0.55);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.88);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.9);
    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 1050);
  } catch {
    // AudioContext blocked or unavailable
  }
}

const HerdMentalityCompanion: React.FC<GameCompanionProps> = ({
  game,
  players,
  awardPoints,
  openScorekeeper,
  soundEnabled,
}) => {
  const sync = useGameSync<HerdMentalityPublicState>(game.id);
  const { addEntry } = useLeaderboard();

  const [selectedCategory, setSelectedCategory] = useState<HerdCategory | 'All'>('All');
  const [deck, setDeck] = useState<HerdQuestion[]>(() =>
    shuffleArray(HERD_MENTALITY_QUESTIONS)
  );
  const [index, setIndex] = useState(0);
  const [round, setRound] = useState(1);
  const [wranglerIndex, setWranglerIndex] = useState(0);
  const [savedToLeaderboard, setSavedToLeaderboard] = useState(false);

  // Pink Cow ownership state
  const [pinkCowHolderId, setPinkCowHolderId] = useState<string | null>(null);
  // Track who already received +1 Majority Cow this round
  const [awardedThisRound, setAwardedThisRound] = useState<string[]>([]);
  // Fun MOO! nudge banner state with proper unmount/overlap cleanup
  const [mooActive, setMooActive] = useState(false);
  const [mooPulseId, setMooPulseId] = useState(0);
  const lastSeenMooPulseRef = useRef(0);
  const mooTimeoutRef = useRef<number | null>(null);

  const flashMooBanner = useCallback(() => {
    setMooActive(true);
    if (mooTimeoutRef.current !== null) {
      window.clearTimeout(mooTimeoutRef.current);
    }
    mooTimeoutRef.current = window.setTimeout(() => {
      setMooActive(false);
      mooTimeoutRef.current = null;
    }, 1800);
  }, []);

  useEffect(() => {
    return () => {
      if (mooTimeoutRef.current !== null) {
        window.clearTimeout(mooTimeoutRef.current);
      }
    };
  }, []);

  const hostQuestion = deck[index];
  const activeWrangler = players.length > 0 ? players[wranglerIndex % players.length] : null;

  // Effective Pink Cow holder ID (Guest follows Host's publicState)
  const effectivePinkCowId = sync.isGuest
    ? sync.publicState?.pinkCowHolderId ?? null
    : pinkCowHolderId;

  // Compute dynamic winning target (8 Cows, auto-bumps to 9, 10... on ties among eligible players)
  const { winTarget, winner, tiedEligibleLeaders, blockedHighScorer } = useMemo(() => {
    const eligible = players.filter((p) => p.id !== effectivePinkCowId);
    const maxEligible = eligible.reduce((max, p) => Math.max(max, p.score), 0);
    const eligibleAtTop = eligible.filter((p) => p.score === maxEligible);

    const pinkHolder = players.find((p) => p.id === effectivePinkCowId) ?? null;
    const blocked =
      pinkHolder && pinkHolder.score >= BASE_WIN_TARGET ? pinkHolder : null;

    if (maxEligible >= BASE_WIN_TARGET) {
      if (eligibleAtTop.length === 1) {
        return {
          winTarget: maxEligible,
          winner: eligibleAtTop[0],
          tiedEligibleLeaders: [],
          blockedHighScorer: blocked,
        };
      }
      return {
        winTarget: maxEligible + 1,
        winner: null,
        tiedEligibleLeaders: eligibleAtTop,
        blockedHighScorer: blocked,
      };
    }

    return {
      winTarget: BASE_WIN_TARGET,
      winner: null,
      tiedEligibleLeaders: [],
      blockedHighScorer: blocked,
    };
  }, [players, effectivePinkCowId]);

  const effectivePinkCowHolder = players.find((p) => p.id === effectivePinkCowId) ?? null;

  // Host: Broadcast live question, category, Pink Cow owner, wrangler, and dynamic win target
  useEffect(() => {
    if (!sync.isLiveRoom || !sync.isHost) return;
    const holderName =
      players.find((p) => p.id === pinkCowHolderId)?.name ?? null;
    sync.publishState({
      question: hostQuestion,
      round,
      cardIndex: index,
      deckLength: deck.length,
      pinkCowHolderId,
      pinkCowHolderName: holderName,
      winTarget,
      awardedThisRound,
      mooPulseId,
      wranglerName: activeWrangler?.name ?? null,
    });
  }, [
    sync.isLiveRoom,
    sync.isHost,
    sync.publishState,
    sync.members.length,
    hostQuestion,
    round,
    index,
    deck.length,
    pinkCowHolderId,
    players,
    winTarget,
    awardedThisRound,
    mooPulseId,
    activeWrangler?.name,
  ]);

  // Host: Listen for Guest MOO! nudge button
  useEffect(() => {
    if (!sync.isLiveRoom || !sync.isHost) return;
    sync.onAction((_from, type) => {
      if (type === 'moo') {
        playMooSound(soundEnabled);
        flashMooBanner();
        setMooPulseId((n) => n + 1);
      }
    });
  }, [sync.isLiveRoom, sync.isHost, sync.onAction, soundEnabled, flashMooBanner]);

  // Guest: Flash MOO! banner when Host broadcasts a new mooPulseId
  useEffect(() => {
    if (!sync.isGuest || !sync.publicState) return;
    const pulse = sync.publicState.mooPulseId;
    if (pulse > lastSeenMooPulseRef.current) {
      lastSeenMooPulseRef.current = pulse;
      playMooSound(soundEnabled);
      flashMooBanner();
    }
  }, [sync.isGuest, sync.publicState?.mooPulseId, soundEnabled, flashMooBanner]);

  const handleSelectCategory = (cat: HerdCategory | 'All') => {
    setSelectedCategory(cat);
    const pool =
      cat === 'All'
        ? HERD_MENTALITY_QUESTIONS
        : HERD_MENTALITY_QUESTIONS.filter((q) => q.category === cat);
    setDeck(shuffleArray(pool));
    setIndex(0);
    playClick(soundEnabled);
  };

  const nextQuestion = () => {
    if (index + 1 >= deck.length) {
      const pool =
        selectedCategory === 'All'
          ? HERD_MENTALITY_QUESTIONS
          : HERD_MENTALITY_QUESTIONS.filter((q) => q.category === selectedCategory);
      setDeck(shuffleArray(pool));
      setIndex(0);
    } else {
      setIndex((i) => i + 1);
    }
    setRound((r) => r + 1);
    setAwardedThisRound([]);
    playClick(soundEnabled);
  };

  const prevQuestion = () => {
    if (index <= 0) return;
    setIndex((i) => i - 1);
    setRound((r) => Math.max(1, r - 1));
    setAwardedThisRound([]);
    playClick(soundEnabled);
  };

  const reshuffle = () => {
    const pool =
      selectedCategory === 'All'
        ? HERD_MENTALITY_QUESTIONS
        : HERD_MENTALITY_QUESTIONS.filter((q) => q.category === selectedCategory);
    setDeck(shuffleArray(pool));
    setIndex(0);
    setAwardedThisRound([]);
    playChime(soundEnabled);
  };

  const triggerMoo = () => {
    if (sync.isGuest) {
      sync.sendAction('moo');
      playMooSound(soundEnabled);
      flashMooBanner();
      return;
    }
    playMooSound(soundEnabled);
    flashMooBanner();
    setMooPulseId((n) => n + 1);
  };

  const handleSaveToLeaderboard = () => {
    if (savedToLeaderboard || !winner || players.length === 0) return;
    addEntry({
      gameId: game.id,
      date: new Date().toISOString().slice(0, 10),
      players: sortedPlayers.map((p) => ({
        name: p.name,
        score: p.score,
        isWinner: p.id === winner.id,
      })),
      teamOrGroupScore: winner.score,
      details: {
        pinkCowHolder: effectivePinkCowHolder?.name ?? '',
        rounds: round,
      },
      comment: effectivePinkCowHolder
        ? `${winner.name} won with ${winner.score} Cows (${effectivePinkCowHolder.name} ended with the Pink Cow!).`
        : `${winner.name} won the herd with ${winner.score} Cows in ${round} rounds!`,
    });
    setSavedToLeaderboard(true);
    playChime(soundEnabled);
  };

  const toggleMajorityAward = (playerId: string) => {
    const alreadyAwarded = awardedThisRound.includes(playerId);
    if (alreadyAwarded) {
      awardPoints(playerId, -1, `Undo Herd Mentality R${round}`);
      setAwardedThisRound((prev) => prev.filter((id) => id !== playerId));
      playClick(soundEnabled);
    } else {
      awardPoints(playerId, 1, `Herd Mentality R${round} Majority`);
      setAwardedThisRound((prev) => [...prev, playerId]);
      playChime(soundEnabled);
    }
  };

  const togglePinkCow = (playerId: string) => {
    setPinkCowHolderId((prev) => (prev === playerId ? null : playerId));
    playClick(soundEnabled);
  };

  const sortedPlayers = useMemo(
    () => [...players].sort((a, b) => b.score - a.score),
    [players]
  );

  // Display fields (Guest uses synced publicState)
  const displayQuestion = sync.isGuest ? sync.publicState?.question ?? null : hostQuestion;
  const displayRound = sync.isGuest ? sync.publicState?.round ?? 1 : round;
  const displayIndex = sync.isGuest ? sync.publicState?.cardIndex ?? 0 : index;
  const displayDeckLen = sync.isGuest
    ? sync.publicState?.deckLength ?? HERD_MENTALITY_QUESTIONS.length
    : deck.length;
  const displayWinTarget = sync.isGuest ? sync.publicState?.winTarget ?? winTarget : winTarget;
  const displayAwarded = sync.isGuest
    ? sync.publicState?.awardedThisRound ?? []
    : awardedThisRound;
  const displayPinkHolderName = sync.isGuest
    ? sync.publicState?.pinkCowHolderName ?? effectivePinkCowHolder?.name ?? null
    : effectivePinkCowHolder?.name ?? null;
  const displayWranglerName = sync.isGuest
    ? sync.publicState?.wranglerName ?? null
    : activeWrangler?.name ?? null;

  return (
    <div className="space-y-5">
      {/* Winner Banner */}
      {winner && (
        <div className="rounded-2xl border-2 border-[#A7F3D0] bg-[#ECFDF5] p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-[#047857] text-white flex items-center justify-center shrink-0">
              <Trophy className="w-6 h-6" />
            </div>
            <div>
              <span className="text-xs font-extrabold uppercase tracking-wider text-[#065F46]">
                Champion of the Herd!
              </span>
              <h3 className="font-display text-2xl font-extrabold text-[#1F2430]">
                {winner.name} Wins with {winner.score} Cows!
              </h3>
              {!sync.isGuest && awardedThisRound.length > 0 && (
                <p className="text-xs text-[#065F46] mt-0.5">
                  Still scoring Round {displayRound}? Finish tapping any tied majority players or Pink Cow — winner updates live.
                </p>
              )}
            </div>
          </div>
          {!sync.isGuest && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleSaveToLeaderboard}
                disabled={savedToLeaderboard}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition ${
                  savedToLeaderboard
                    ? 'bg-white text-[#065F46] border border-[#A7F3D0] cursor-default'
                    : 'bg-[#047857] hover:bg-[#065F46] text-white shadow-xs'
                }`}
              >
                <BookmarkCheck className="w-3.5 h-3.5" />
                {savedToLeaderboard ? 'Saved to Leaderboard' : 'Save to Leaderboard'}
              </button>
              <button
                type="button"
                onClick={openScorekeeper}
                className="px-4 py-2 rounded-xl text-xs font-bold text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
              >
                Reset Scores
              </button>
              <button
                type="button"
                onClick={() => {
                  setPinkCowHolderId(null);
                  setAwardedThisRound([]);
                  setRound(1);
                  setSavedToLeaderboard(false);
                  reshuffle();
                }}
                className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#BE123C] hover:bg-[#9F1239] transition"
              >
                New Herd Game
              </button>
            </div>
          )}
        </div>
      )}

      {/* Tiebreaker Alert */}
      {!winner && tiedEligibleLeaders.length > 1 && (
        <div className="rounded-2xl border-2 border-[#FDE68A] bg-[#FFFBEB] px-5 py-3.5 flex items-center gap-3">
          <Sparkles className="w-5 h-5 text-[#B45309] shrink-0" />
          <p className="text-sm font-bold text-[#92400E]">
            Overtime Tiebreaker! {tiedEligibleLeaders.map((p) => p.name).join(' & ')} are tied — winning target rises to{' '}
            <span className="underline">{displayWinTarget} Cows</span>!
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Question Deck + Moo Button + Pink Cow Showcase */}
        <div className="lg:col-span-7 space-y-4">
          <div className="cardstock-card rounded-2xl overflow-hidden">
            <div className="h-2 w-full bg-[#E11D48]" />
            <div className="p-5 sm:p-7">
              {/* Category Filter Pills (Host/Solo only) */}
              {!sync.isGuest && (
                <div className="flex flex-wrap items-center gap-1.5 mb-5">
                  {(['All', ...HERD_CATEGORIES] as const).map((cat) => {
                    const active = selectedCategory === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => handleSelectCategory(cat)}
                        className={`px-3 py-1.5 rounded-full text-xs font-bold border transition ${
                          active
                            ? 'bg-[#BE123C] text-white border-[#BE123C]'
                            : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#F5EFE6]'
                        }`}
                      >
                        {cat}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Meta Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <div className="flex items-center gap-2">
                  <span className="px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#FFF1F2] text-[#9F1239] border border-[#FECDD3]">
                    Round {displayRound}
                    {displayQuestion ? ` • ${displayQuestion.category}` : ''}
                  </span>
                  <span className="text-xs font-semibold text-[#525B6E] tabular-nums">
                    {displayIndex + 1} / {displayDeckLen}
                  </span>
                  {sync.isLiveRoom && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
                      <Radio className="w-3 h-3 animate-pulse" />
                      Live
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={triggerMoo}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-extrabold border transition ${
                      mooActive
                        ? 'bg-[#BE185D] text-white border-[#BE185D] scale-105'
                        : 'bg-[#FDF2F8] text-[#9D174D] border-[#FBCFE8] hover:bg-[#FCE7F3]'
                    }`}
                    title="Official Rule: Moo at slow writers!"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    {mooActive ? 'MOOOOOO!' : 'MOO!'}
                  </button>
                  {!sync.isGuest && (
                    <button
                      type="button"
                      onClick={reshuffle}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
                    >
                      <Shuffle className="w-3.5 h-3.5" />
                      Shuffle
                    </button>
                  )}
                </div>
              </div>

              {/* Big Question Card */}
              <div className="whiteboard-frame rounded-2xl px-6 py-11 sm:py-14 text-center relative">
                {mooActive && (
                  <div className="mb-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FDF2F8] border border-[#F472B6] text-[#9D174D] text-xs font-extrabold uppercase tracking-wider">
                    Hurry up and write your answer — MOOO!
                  </div>
                )}
                <p className="text-xs font-bold uppercase tracking-widest text-[#525B6E] mb-3">
                  Write what the majority will say
                </p>
                <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-[#1F2430] leading-tight">
                  {displayQuestion ? displayQuestion.prompt : 'Waiting for Host question…'}
                </h2>
                <p className="mt-5 text-xs text-[#525B6E]">
                  Single clearest majority wins <strong className="text-[#1F2430]">+1 Cow</strong> • Tied majority ={' '}
                  <strong className="text-[#1F2430]">0 Cows</strong> • Sole odd-one-out takes the{' '}
                  <strong className="text-[#BE185D]">Pink Cow!</strong>
                </p>

                {displayWranglerName && (
                  <div className="mt-4 pt-3 border-t border-[#EDE7DC] flex items-center justify-center">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#FAF7F2] text-[#1F2430] border border-[#E5DFD3]">
                      Question Wrangler:{' '}
                      <span className="text-[#BE123C]">{displayWranglerName}</span>
                      {!sync.isGuest && players.length > 1 && (
                        <button
                          type="button"
                          onClick={() => {
                            setWranglerIndex((w) => (w + 1) % players.length);
                            playClick(soundEnabled);
                          }}
                          className="ml-1 inline-flex items-center gap-0.5 text-[11px] font-bold text-[#525B6E] hover:text-[#1F2430] underline"
                        >
                          <UserCheck className="w-3 h-3" />
                          Switch
                        </button>
                      )}
                    </span>
                  </div>
                )}
              </div>

              {/* Navigation Footer (Host/Solo only) */}
              {!sync.isGuest && (
                <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={prevQuestion}
                    disabled={index === 0}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl font-bold text-sm text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] disabled:opacity-40 disabled:cursor-not-allowed transition"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    Previous
                  </button>

                  <button
                    type="button"
                    onClick={nextQuestion}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-xl font-bold text-sm text-white bg-[#BE123C] hover:bg-[#9F1239] shadow-sm transition"
                  >
                    Next Question
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Pink Cow Penalty Status Card */}
          <div className="cardstock-card rounded-2xl p-5 border-2 border-[#FBCFE8] bg-[#FDF2F8]/60">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3.5">
                <div
                  className="w-12 h-12 rounded-2xl bg-[#DB2777] text-white flex items-center justify-center text-2xl shadow-xs shrink-0"
                  aria-hidden="true"
                >
                  🐄
                </div>
                <div>
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#9D174D]">
                    Pink Cow Penalty
                  </span>
                  <h3 className="font-display text-lg font-extrabold text-[#1F2430]">
                    {displayPinkHolderName
                      ? `${displayPinkHolderName} holds the Pink Cow!`
                      : 'Nobody holds the Pink Cow yet'}
                  </h3>
                  <p className="text-xs text-[#525B6E]">
                    {blockedHighScorer
                      ? `${blockedHighScorer.name} has ${blockedHighScorer.score} Cows, but CANNOT WIN until they pass the Pink Cow!`
                      : 'Assign to the sole odd-one-out. Blocks winning until passed.'}
                  </p>
                </div>
              </div>

              {!sync.isGuest && effectivePinkCowHolder && (
                <button
                  type="button"
                  onClick={() => setPinkCowHolderId(null)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-[#9D174D] bg-white border border-[#FBCFE8] hover:bg-[#FCE7F3] transition"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Clear Pink Cow
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Right: Quick Majority Scorer (Host/Solo) or Live Herd Scoreboard (Guest) */}
        <div className="lg:col-span-5 cardstock-card rounded-2xl p-5 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-1">
            <div>
              <h3 className="font-display text-lg font-bold text-[#1F2430]">
                Herd Scoreboard (Target: {displayWinTarget})
              </h3>
              <p className="text-xs text-[#525B6E]">
                {sync.isGuest
                  ? 'Live Cow counts & Pink Cow status synced from Host.'
                  : 'Tap +1 Majority for every player in the winning herd, or pass the Pink Cow.'}
              </p>
            </div>
            {!sync.isGuest && (
              <button
                type="button"
                onClick={openScorekeeper}
                className="inline-flex items-center gap-1 text-xs font-bold text-[#BE123C] hover:underline shrink-0"
              >
                <Trophy className="w-3.5 h-3.5" />
                Roster
              </button>
            )}
          </div>

          {players.length === 0 ? (
            <div className="rounded-xl border-2 border-dashed border-[#D3C9B8] bg-[#FAF7F2] p-6 text-center my-auto mt-4">
              <Users className="w-7 h-7 text-[#525B6E] mx-auto mb-2" />
              <p className="text-sm font-bold text-[#1F2430] mb-1">Add players to track Cows</p>
              <p className="text-xs text-[#525B6E] mb-4">
                Add your table players in the Scorekeeper to award Majority Cows and pass the Pink Cow.
              </p>
              {!sync.isGuest && (
                <button
                  type="button"
                  onClick={openScorekeeper}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#BE123C] hover:bg-[#9F1239] transition"
                >
                  Open Scorekeeper
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-2.5 mt-4 flex-1">
              {sortedPlayers.map((p) => {
                const color = getMarkerColor(p.colorId);
                const hasPinkCow = effectivePinkCowId === p.id;
                const wonThisRound = displayAwarded.includes(p.id);
                const isBlocked = hasPinkCow && p.score >= displayWinTarget;
                const pct = Math.min(100, Math.round((p.score / displayWinTarget) * 100));

                return (
                  <div
                    key={p.id}
                    className={`rounded-xl p-3 border-2 transition ${
                      hasPinkCow
                        ? 'bg-[#FDF2F8] border-[#F472B6]'
                        : wonThisRound
                          ? 'bg-[#ECFDF5] border-[#A7F3D0]'
                          : 'bg-[#FAF7F2] border-[#EDE7DC]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-3 h-3 rounded-full shrink-0"
                          style={{ backgroundColor: color.hex }}
                        />
                        <span className="text-sm font-bold text-[#1F2430] truncate">
                          {p.name}
                        </span>
                        {hasPinkCow && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-[#DB2777] text-white shrink-0">
                            {isBlocked && <Lock className="w-2.5 h-2.5" />}
                            Pink Cow
                          </span>
                        )}
                        {sync.isGuest && wonThisRound && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0] shrink-0">
                            +1 R{displayRound}
                          </span>
                        )}
                      </div>

                      <span className="text-sm font-extrabold text-[#1F2430] tabular-nums shrink-0">
                        {p.score}{' '}
                        <span className="text-xs font-semibold text-[#525B6E]">
                          / {displayWinTarget}
                        </span>
                      </span>
                    </div>

                    {/* Progress bar */}
                    <div className="h-2 w-full rounded-full bg-white/80 border border-[#E5DFD3] overflow-hidden mb-2">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: hasPinkCow ? '#DB2777' : color.hex,
                        }}
                      />
                    </div>

                    {/* Host/Solo Actions */}
                    {!sync.isGuest && (
                      <div className="flex items-center justify-between gap-2 pt-0.5">
                        <button
                          type="button"
                          onClick={() => togglePinkCow(p.id)}
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border transition ${
                            hasPinkCow
                              ? 'bg-[#DB2777] text-white border-[#DB2777] hover:bg-[#BE185D]'
                              : 'bg-white text-[#9D174D] border-[#FBCFE8] hover:bg-[#FDF2F8]'
                          }`}
                        >
                          {hasPinkCow ? 'Remove Pink Cow' : 'Give Pink Cow'}
                        </button>

                        <button
                          type="button"
                          onClick={() => toggleMajorityAward(p.id)}
                          className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                            wonThisRound
                              ? 'bg-white text-[#065F46] border border-[#059669] hover:bg-[#ECFDF5]'
                              : 'bg-[#047857] text-white hover:bg-[#065F46]'
                          }`}
                        >
                          {wonThisRound ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              +1 Awarded
                              <Undo2 className="w-3 h-3 ml-0.5 opacity-75" />
                            </>
                          ) : (
                            <>
                              <Plus className="w-3.5 h-3.5" />
                              +1 Majority
                            </>
                          )}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default HerdMentalityCompanion;
