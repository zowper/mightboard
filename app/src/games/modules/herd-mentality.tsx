import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookmarkCheck,
  Check,
  ChevronLeft,
  ChevronRight,
  Lock,
  Plus,
  Radio,
  RotateCcw,
  ShieldCheck,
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
import { playBuzzer, playChime, playClick } from '../../utils/audio';
import {
  HERD_CATEGORIES,
  HERD_MENTALITY_QUESTIONS,
  type HerdCategory,
  type HerdQuestion,
} from '../data/herd-mentality';

const BASE_WIN_TARGET = 8;
const COOP_TOTAL_ROUNDS = 10;
const COOP_MAX_STRIKES = 3;

type HerdPlayMode = 'classic' | 'coop';
type HerdCoopOutcome = 'unanimous' | 'majority' | 'straggler';

interface HerdCoopRoundEntry {
  round: number;
  prompt: string;
  outcome: HerdCoopOutcome;
  points: number;
  strikeAdded: boolean;
}

function getHerdCoopRank(
  score: number,
  strikes: number,
  roundsCompleted: number
): { title: string; subtitle: string; victory: boolean } {
  if (strikes >= COOP_MAX_STRIKES) {
    return {
      title: 'Herd Scattered!',
      subtitle: `3 Pink Cows broke the herd on Round ${roundsCompleted}. Regroup and think like one cow!`,
      victory: false,
    };
  }
  if (score >= 17 && strikes === 0) {
    return {
      title: 'Telepathic Hive Mind!',
      subtitle: 'Zero Pink Cows and near-unanimous consensus — unstoppable pasture legends!',
      victory: true,
    };
  }
  if (score >= 14) {
    return {
      title: 'True Herd Legends!',
      subtitle: 'Sharp instincts and strong hive-mind harmony across all 10 rounds!',
      victory: true,
    };
  }
  if (score >= 11) {
    return {
      title: 'Synchronized Pasture!',
      subtitle: 'You protected the herd and survived all 10 rounds together!',
      victory: true,
    };
  }
  return {
    title: 'Herd Survived!',
    subtitle: 'Close calls with the Pink Cow, but you kept the herd standing!',
    victory: true,
  };
}

interface HerdMentalityPublicState {
  playMode: HerdPlayMode;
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
  coopScore: number;
  coopStrikes: number;
  coopHistory: HerdCoopRoundEntry[];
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

  // Play Mode: Classic (to 8 Cows) vs Co-op: Protect the Herd (10 rounds, <3 Pink Cows)
  const [playMode, setPlayMode] = useState<HerdPlayMode>('classic');
  const [coopHistory, setCoopHistory] = useState<HerdCoopRoundEntry[]>([]);
  const [coopSavedToLeaderboard, setCoopSavedToLeaderboard] = useState(false);

  const coopScore = useMemo(
    () => coopHistory.reduce((sum, item) => sum + item.points, 0),
    [coopHistory]
  );
  const coopStrikes = useMemo(
    () => coopHistory.filter((item) => item.strikeAdded).length,
    [coopHistory]
  );
  const coopLost = coopStrikes >= COOP_MAX_STRIKES;
  const coopWon = !coopLost && coopHistory.length >= COOP_TOTAL_ROUNDS;
  const coopFinished = coopLost || coopWon;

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
      playMode,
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
      coopScore,
      coopStrikes,
      coopHistory,
    });
  }, [
    sync.isLiveRoom,
    sync.isHost,
    sync.publishState,
    sync.members.length,
    playMode,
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
    coopScore,
    coopStrikes,
    coopHistory,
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

  const resetCoopGame = () => {
    setCoopHistory([]);
    setCoopSavedToLeaderboard(false);
    setRound(1);
    reshuffle();
  };

  const handleResolveCoopRound = (outcome: HerdCoopOutcome) => {
    if (coopFinished) return;
    const points = outcome === 'unanimous' ? 2 : outcome === 'majority' ? 1 : 0;
    const strikeAdded = outcome === 'straggler';
    const nextRoundNum = coopHistory.length + 1;
    const nextStrikes = coopStrikes + (strikeAdded ? 1 : 0);
    const willFinish = nextStrikes >= COOP_MAX_STRIKES || nextRoundNum >= COOP_TOTAL_ROUNDS;

    const entry: HerdCoopRoundEntry = {
      round: nextRoundNum,
      prompt: hostQuestion?.prompt ?? `Round ${nextRoundNum}`,
      outcome,
      points,
      strikeAdded,
    };
    setCoopHistory((prev) => [...prev, entry]);

    if (strikeAdded) {
      playBuzzer(soundEnabled);
    } else {
      playChime(soundEnabled);
    }

    if (!willFinish) {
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
      setRound(nextRoundNum + 1);
    }
  };

  const handleUndoCoopRound = () => {
    if (coopHistory.length === 0) return;
    const last = coopHistory[coopHistory.length - 1];
    setCoopHistory((prev) => prev.slice(0, -1));
    setCoopSavedToLeaderboard(false);
    setRound(last.round);
    playClick(soundEnabled);
  };

  const handleSaveCoopToLeaderboard = () => {
    if (coopSavedToLeaderboard || !coopFinished) return;
    const rank = getHerdCoopRank(coopScore, coopStrikes, coopHistory.length);
    const roster =
      players.length > 0
        ? players.map((p) => ({
            name: p.name,
            score: coopScore,
            isWinner: rank.victory,
          }))
        : [{ name: 'The Herd', score: coopScore, isWinner: rank.victory }];
    addEntry({
      gameId: game.id,
      date: new Date().toISOString().slice(0, 10),
      players: roster,
      teamOrGroupScore: coopScore,
      details: {
        mode: 'Co-op: Protect the Herd',
        rounds: coopHistory.length,
        pinkCowStrikes: coopStrikes,
        rank: rank.title,
      },
      comment: rank.victory
        ? `Co-op Protect the Herd Victory: ${coopScore} pts in ${COOP_TOTAL_ROUNDS} rds (${coopStrikes} Pink Cow strikes) — ${rank.title}!`
        : `Co-op Protect the Herd: Herd Scattered on Rd ${coopHistory.length} with ${coopScore} pts (3 Pink Cows).`,
    });
    setCoopSavedToLeaderboard(true);
    playChime(soundEnabled);
  };

  const sortedPlayers = useMemo(
    () => [...players].sort((a, b) => b.score - a.score),
    [players]
  );

  // Display fields (Guest uses synced publicState)
  const displayPlayMode: HerdPlayMode = sync.isGuest
    ? sync.publicState?.playMode ?? 'classic'
    : playMode;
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
  const displayCoopScore = sync.isGuest ? sync.publicState?.coopScore ?? 0 : coopScore;
  const displayCoopStrikes = sync.isGuest ? sync.publicState?.coopStrikes ?? 0 : coopStrikes;
  const displayCoopHistory = sync.isGuest ? sync.publicState?.coopHistory ?? [] : coopHistory;
  const displayCoopLost = displayCoopStrikes >= COOP_MAX_STRIKES;
  const displayCoopWon = !displayCoopLost && displayCoopHistory.length >= COOP_TOTAL_ROUNDS;
  const displayCoopFinished = displayCoopLost || displayCoopWon;
  const displayCoopRank = getHerdCoopRank(
    displayCoopScore,
    displayCoopStrikes,
    displayCoopHistory.length
  );
  const displayCoopRoundNum = Math.min(COOP_TOTAL_ROUNDS, displayCoopHistory.length + 1);

  return (
    <div className="space-y-5">
      {/* Top Play Mode Strip (Host/Solo toggle + Live Co-op status) */}
      <div className="cardstock-card rounded-2xl p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {!sync.isGuest ? (
            <div className="flex items-center gap-1.5 bg-[#FAF7F2] p-1 rounded-xl border border-[#E5DFD3]">
              <button
                type="button"
                onClick={() => {
                  setPlayMode('classic');
                  playClick(soundEnabled);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition ${
                  playMode === 'classic'
                    ? 'bg-[#BE123C] text-white shadow-sm'
                    : 'text-[#525B6E] hover:text-[#1F2430]'
                }`}
              >
                Classic (to {BASE_WIN_TARGET} Cows)
              </button>
              <button
                type="button"
                onClick={() => {
                  setPlayMode('coop');
                  playClick(soundEnabled);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition ${
                  playMode === 'coop'
                    ? 'bg-[#BE123C] text-white shadow-sm'
                    : 'text-[#525B6E] hover:text-[#1F2430]'
                }`}
              >
                Co-op: Protect the Herd
              </button>
            </div>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#BE123C] text-white">
              {displayPlayMode === 'coop' ? 'Co-op: Protect the Herd' : `Classic (to ${displayWinTarget} Cows)`}
            </span>
          )}

          {displayPlayMode === 'coop' ? (
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-[#525B6E]">
                Survive {COOP_TOTAL_ROUNDS} rounds before collecting {COOP_MAX_STRIKES} Pink Cows!
              </span>
              {!sync.isGuest && (
                <button
                  type="button"
                  onClick={resetCoopGame}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  New Run
                </button>
              )}
            </div>
          ) : (
            <span className="text-xs font-semibold text-[#525B6E]">
              Think like the herd • Dodge the Pink Cow
            </span>
          )}
        </div>

        {displayPlayMode === 'coop' && (
          <div className="mt-4 grid grid-cols-3 gap-2.5 text-center">
            <div className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] p-3">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#065F46]">
                Herd Score
              </div>
              <div className="font-display text-3xl font-extrabold text-[#1F2430] tabular-nums">
                {displayCoopScore}
              </div>
            </div>
            <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] p-3">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E]">
                Round Progress
              </div>
              <div className="font-display text-3xl font-extrabold text-[#1F2430] tabular-nums">
                {displayCoopHistory.length} / {COOP_TOTAL_ROUNDS}
              </div>
            </div>
            <div
              className={`rounded-xl border p-3 ${
                displayCoopStrikes >= 2
                  ? 'bg-[#FFF1F2] border-[#FDA4AF]'
                  : 'bg-[#FDF2F8] border-[#FBCFE8]'
              }`}
            >
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#9D174D]">
                Pink Cows
              </div>
              <div className="font-display text-3xl font-extrabold text-[#BE123C] tabular-nums">
                {displayCoopStrikes} / {COOP_MAX_STRIKES}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Co-op End-of-Game Victory / Defeat Rank Banner */}
      {displayPlayMode === 'coop' && displayCoopFinished && (
        <div
          className={`rounded-2xl border-2 p-5 text-center shadow-sm ${
            displayCoopRank.victory
              ? 'bg-[#ECFDF5] border-[#047857]'
              : 'bg-[#FFF1F2] border-[#BE123C]'
          }`}
        >
          <div
            className={`inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider mb-1 ${
              displayCoopRank.victory ? 'text-[#065F46]' : 'text-[#9F1239]'
            }`}
          >
            {displayCoopRank.victory ? (
              <Trophy className="w-4 h-4" />
            ) : (
              <AlertTriangle className="w-4 h-4" />
            )}
            {displayCoopRank.victory
              ? `10-Round Survival Complete • Final Score: ${displayCoopScore} pts`
              : `Game Over • 3 Pink Cows Collected • Final Score: ${displayCoopScore} pts`}
          </div>
          <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1F2430]">
            {displayCoopRank.title}
          </h3>
          <p className="text-sm text-[#525B6E] mt-1">{displayCoopRank.subtitle}</p>
          {!sync.isGuest && (
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={handleSaveCoopToLeaderboard}
                disabled={coopSavedToLeaderboard}
                className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold transition ${
                  coopSavedToLeaderboard
                    ? 'bg-white text-[#065F46] border border-[#A7F3D0] cursor-default'
                    : 'bg-[#047857] hover:bg-[#065F46] text-white shadow-xs'
                }`}
              >
                <BookmarkCheck className="w-3.5 h-3.5" />
                {coopSavedToLeaderboard ? 'Saved to Leaderboard' : 'Save Co-op Run to Leaderboard'}
              </button>
              <button
                type="button"
                onClick={resetCoopGame}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-[#BE123C] hover:bg-[#9F1239] transition"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Play Again (10 Rounds)
              </button>
            </div>
          )}
        </div>
      )}

      {/* Classic Winner Banner */}
      {displayPlayMode === 'classic' && winner && (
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

      {/* Tiebreaker Alert (Classic mode only) */}
      {displayPlayMode === 'classic' && !winner && tiedEligibleLeaders.length > 1 && (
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
                    {displayPlayMode === 'coop'
                      ? `Round ${displayCoopRoundNum} of ${COOP_TOTAL_ROUNDS}`
                      : `Round ${displayRound}`}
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
                  {displayPlayMode === 'coop'
                    ? 'Think as ONE herd — leave nobody stranded alone!'
                    : 'Write what the majority will say'}
                </p>
                <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-[#1F2430] leading-tight">
                  {displayQuestion ? displayQuestion.prompt : 'Waiting for Host question…'}
                </h2>
                {displayPlayMode === 'coop' ? (
                  <p className="mt-5 text-xs text-[#525B6E]">
                    <strong className="text-[#065F46]">Unanimous = +2 pts</strong> •{' '}
                    <strong className="text-[#1E40AF]">Clean Majority (0 lone stragglers) = +1 pt</strong> •{' '}
                    <strong className="text-[#BE185D]">Lone Straggler = +1 Pink Cow Strike!</strong>
                  </p>
                ) : (
                  <p className="mt-5 text-xs text-[#525B6E]">
                    Single clearest majority wins <strong className="text-[#1F2430]">+1 Cow</strong> • Tied majority ={' '}
                    <strong className="text-[#1F2430]">0 Cows</strong> • Sole odd-one-out takes the{' '}
                    <strong className="text-[#BE185D]">Pink Cow!</strong>
                  </p>
                )}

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

          {/* Classic Pink Cow Penalty Card OR Co-op 3-Slot Pink Cow Danger Meter */}
          {displayPlayMode === 'coop' ? (
            <div className="cardstock-card rounded-2xl p-5 border-2 border-[#FBCFE8] bg-[#FDF2F8]/70">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div>
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#9D174D]">
                    Pink Cow Danger Meter
                  </span>
                  <h3 className="font-display text-lg font-extrabold text-[#1F2430]">
                    {displayCoopStrikes === 0
                      ? 'Safe Pasture — 0 Pink Cows Collected!'
                      : displayCoopStrikes === 1
                        ? '1 Pink Cow Strike — 2 Strikes Remaining'
                        : displayCoopStrikes === 2
                          ? 'DANGER! 2 Pink Cows — 1 More Scatters the Herd!'
                          : '3 Pink Cows Collected — Herd Scattered!'}
                  </h3>
                </div>
                <span className="px-2.5 py-1 rounded-full text-xs font-extrabold bg-white text-[#9D174D] border border-[#FBCFE8] tabular-nums">
                  {displayCoopStrikes} / {COOP_MAX_STRIKES} Strikes
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                {[1, 2, 3].map((slot) => {
                  const triggered = displayCoopStrikes >= slot;
                  return (
                    <div
                      key={slot}
                      className={`rounded-xl py-3 px-2 border-2 text-center transition ${
                        triggered
                          ? 'bg-[#DB2777] border-[#9D174D] text-white shadow-xs'
                          : 'bg-white border-dashed border-[#F472B6] text-[#9D174D]'
                      }`}
                    >
                      <div className="text-2xl leading-none mb-1" aria-hidden="true">
                        {triggered ? '🐄' : '🛡️'}
                      </div>
                      <div className="text-[11px] font-extrabold uppercase tracking-wider">
                        {triggered ? `Pink Cow #${slot}` : `Safe Slot ${slot}`}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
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
          )}
        </div>

        {/* Right: Co-op Hive Mind Resolution Panel OR Classic Herd Scoreboard */}
        {displayPlayMode === 'coop' ? (
          <div className="lg:col-span-5 cardstock-card rounded-2xl p-5 flex flex-col space-y-4">
            <div>
              <h3 className="font-display text-lg font-bold text-[#1F2430] flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-[#047857]" />
                {displayCoopFinished
                  ? 'Protect the Herd Summary'
                  : `Resolve Round ${displayCoopRoundNum} of ${COOP_TOTAL_ROUNDS}`}
              </h3>
              <p className="text-xs text-[#525B6E] mt-0.5">
                {sync.isGuest
                  ? 'Live Co-op Hive Mind results synced from Host.'
                  : 'Flip all whiteboards, check for any lone straggler, and tap the round outcome!'}
              </p>
            </div>

            {!sync.isGuest && !displayCoopFinished && (
              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => handleResolveCoopRound('unanimous')}
                  className="w-full rounded-xl p-4 text-left bg-[#047857] hover:bg-[#065F46] text-white shadow-sm transition flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-display text-base font-extrabold">
                      Unanimous Match!
                    </div>
                    <div className="text-xs text-emerald-50">
                      Every single player wrote the exact same answer
                    </div>
                  </div>
                  <span className="shrink-0 px-3 py-1 rounded-full bg-white text-[#065F46] text-xs font-extrabold">
                    +2 pts
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleResolveCoopRound('majority')}
                  className="w-full rounded-xl p-4 text-left bg-[#1D4ED8] hover:bg-[#1E40AF] text-white shadow-sm transition flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-display text-base font-extrabold">
                      Clean Majority
                    </div>
                    <div className="text-xs text-blue-50">
                      Clear majority matched &amp; ZERO lone stragglers
                    </div>
                  </div>
                  <span className="shrink-0 px-3 py-1 rounded-full bg-white text-[#1E40AF] text-xs font-extrabold">
                    +1 pt
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleResolveCoopRound('straggler')}
                  className="w-full rounded-xl p-4 text-left bg-[#BE123C] hover:bg-[#9F1239] text-white shadow-sm transition flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-display text-base font-extrabold">
                      Pink Cow Straggler!
                    </div>
                    <div className="text-xs text-rose-50">
                      Someone got stranded alone — take a Pink Cow Strike
                    </div>
                  </div>
                  <span className="shrink-0 px-3 py-1 rounded-full bg-white text-[#9F1239] text-xs font-extrabold">
                    0 pts • +1 🐄
                  </span>
                </button>
              </div>
            )}

            {/* Co-op Round History Log */}
            <div className="pt-3 border-t border-[#E5DFD3] flex-1 flex flex-col">
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E]">
                  Round History ({displayCoopHistory.length} / {COOP_TOTAL_ROUNDS})
                </span>
                {!sync.isGuest && displayCoopHistory.length > 0 && (
                  <button
                    type="button"
                    onClick={handleUndoCoopRound}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#BE123C] hover:underline"
                  >
                    <Undo2 className="w-3 h-3" />
                    Undo Last
                  </button>
                )}
              </div>

              {displayCoopHistory.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#D3C9B8] bg-[#FAF7F2] p-4 text-center text-xs text-[#525B6E]">
                  No rounds resolved yet. Read Round 1 aloud and sync your herd!
                </div>
              ) : (
                <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
                  {displayCoopHistory.map((item) => (
                    <div
                      key={item.round}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#FAF7F2] border border-[#EDE7DC] text-xs"
                    >
                      <div className="min-w-0">
                        <span className="font-extrabold text-[#BE123C] mr-1.5">R{item.round}</span>
                        <span className="font-semibold text-[#1F2430] truncate inline-block max-w-[180px] align-bottom">
                          {item.prompt}
                        </span>
                      </div>
                      <span
                        className={`shrink-0 px-2 py-0.5 rounded-full font-extrabold ${
                          item.outcome === 'unanimous'
                            ? 'bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]'
                            : item.outcome === 'majority'
                              ? 'bg-[#EFF6FF] text-[#1E40AF] border border-[#BFDBFE]'
                              : 'bg-[#FFF1F2] text-[#9F1239] border border-[#FECDD3]'
                        }`}
                      >
                        {item.outcome === 'unanimous'
                          ? 'Unanimous +2'
                          : item.outcome === 'majority'
                            ? 'Majority +1'
                            : 'Pink Cow 🐄'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : (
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
        )}
      </div>
    </div>
  );
};

export default HerdMentalityCompanion;
