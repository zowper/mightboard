import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  BookmarkCheck,
  CheckCircle2,
  Eye,
  EyeOff,
  Info,
  Pause,
  Play,
  Plus,
  Radio,
  RefreshCw,
  RotateCcw,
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
import { TimerWidget, formatTimerClock } from '../../components/TimerWidget';
import { useLeaderboard } from '../../context/LeaderboardContext';
import { useGameSync } from '../../hooks/useGameSync';
import { playBuzzer, playChime, playClick, playTick } from '../../utils/audio';
import {
  MASTER_WORD_ENTRIES,
  getMasterWordRank,
  type MasterWordEntry,
  type MasterWordTier,
} from '../data/master-word';

const MAX_ROUNDS = 7;
const MAX_SOLUTIONS = 3;
const ROUND_TIMER_SECONDS = 90;

interface ClueChip {
  id: string;
  text: string;
  isMissedSolution?: boolean;
}

interface RoundRowState {
  round: number;
  clues: ClueChip[];
  hotCount: number | null; // null = not scored yet; 0..7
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

interface SyncedInlineTimer {
  running: boolean;
  endAtMs: number | null;
  remainingSeconds: number;
  totalSeconds: number;
  finished: boolean;
}

interface MasterWordPublicState {
  hint: string;
  tier: MasterWordTier;
  guideMemberId: string | null;
  guideName: string | null;
  activeRound: number;
  rows: RoundRowState[];
  jokerUsed: boolean;
  jokerClueId: string | null;
  jokerRoundFallback: number | null;
  solutions: SolutionAttempt[];
  outcome: GameOutcome;
  /** STRICTLY null while outcome.status === 'playing' — zero leak to Seekers! */
  revealedSecretWord: string | null;
  wordIndex: number;
  deckLength: number;
  timer: SyncedInlineTimer;
}

type MasterWordPrivateState =
  | {
      role: 'guide';
      secretWord: string;
      hint: string;
      tier: MasterWordTier;
    }
  | {
      role: 'seeker';
    };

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

function createInitialTimer(durationSeconds = ROUND_TIMER_SECONDS): SyncedInlineTimer {
  return {
    running: false,
    endAtMs: null,
    remainingSeconds: durationSeconds,
    totalSeconds: durationSeconds,
    finished: false,
  };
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
  game,
  players,
  openTimer,
  soundEnabled,
}) => {
  const sync = useGameSync<MasterWordPublicState, MasterWordPrivateState>(game.id);
  const { addEntry } = useLeaderboard();

  const [tierFilter, setTierFilter] = useState<MasterWordTier | 'All'>('All');
  const [deck, setDeck] = useState<MasterWordEntry[]>(() =>
    shuffleArray(MASTER_WORD_ENTRIES)
  );
  const [deckIndex, setDeckIndex] = useState(0);
  const [guideId, setGuideId] = useState<string>(players[0]?.id ?? '');
  const [guideMemberId, setGuideMemberId] = useState<string>('');
  const [curtainMode, setCurtainMode] = useState<'hold' | 'tap'>('hold');
  const [showInlineTimer, setShowInlineTimer] = useState(false);
  const [hideGuideSecret, setHideGuideSecret] = useState(false);
  const [timerPresetSec, setTimerPresetSec] = useState<60 | 90>(90);
  const [savedToLeaderboard, setSavedToLeaderboard] = useState(false);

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

  // Synchronized 90s timer for Live Table mode
  const [liveTimer, setLiveTimer] = useState<SyncedInlineTimer>(() => createInitialTimer());
  const [guestDisplaySeconds, setGuestDisplaySeconds] = useState<number>(ROUND_TIMER_SECONDS);
  const guestTimerAnchorRef = useRef<{ remaining: number; receivedAt: number; running: boolean }>({
    remaining: ROUND_TIMER_SECONDS,
    receivedAt: Date.now(),
    running: false,
  });
  const soundRef = useRef(soundEnabled);
  soundRef.current = soundEnabled;

  const currentWord = deck[deckIndex % deck.length];
  const guidePlayer = players.find((p) => p.id === guideId) ?? null;

  // Resolve active Guide in Live Table mode (defaults to Host)
  const effectiveLiveGuide = useMemo(() => {
    if (!sync.isLiveRoom || sync.members.length === 0) return null;
    const found = sync.members.find((m) => m.id === guideMemberId);
    return found ?? sync.members[0];
  }, [sync.isLiveRoom, sync.members, guideMemberId]);

  useEffect(() => {
    if (sync.isLiveRoom && sync.isHost && effectiveLiveGuide && effectiveLiveGuide.id !== guideMemberId) {
      setGuideMemberId(effectiveLiveGuide.id);
    }
  }, [sync.isLiveRoom, sync.isHost, effectiveLiveGuide, guideMemberId]);

  // Host inline synced timer tick (pure state updates; side effects outside updater)
  useEffect(() => {
    if (!sync.isLiveRoom || !sync.isHost || !liveTimer.running || !liveTimer.endAtMs) return;
    const endAt = liveTimer.endAtMs;
    let lastSec = liveTimer.remainingSeconds;
    const id = window.setInterval(() => {
      const rem = Math.max(0, Math.ceil((endAt - Date.now()) / 1000));
      if (rem <= 0) {
        window.clearInterval(id);
        setLiveTimer((prev) =>
          prev.running
            ? { ...prev, running: false, endAtMs: null, remainingSeconds: 0, finished: true }
            : prev
        );
        if (lastSec > 0) {
          lastSec = 0;
          playBuzzer(soundRef.current);
        }
        return;
      }
      if (rem !== lastSec) {
        lastSec = rem;
        setLiveTimer((prev) =>
          prev.running && prev.remainingSeconds !== rem ? { ...prev, remainingSeconds: rem } : prev
        );
        if (rem <= 5) playTick(true, soundRef.current);
        else if (rem <= 10) playTick(false, soundRef.current);
      }
    }, 250);
    return () => window.clearInterval(id);
  }, [sync.isLiveRoom, sync.isHost, liveTimer.running, liveTimer.endAtMs]);

  // Guest synced timer anchor & local tick
  useEffect(() => {
    if (!sync.isGuest || !sync.publicState?.timer) return;
    const t = sync.publicState.timer;
    guestTimerAnchorRef.current = {
      remaining: t.remainingSeconds,
      receivedAt: Date.now(),
      running: t.running,
    };
    setGuestDisplaySeconds(t.remainingSeconds);

    if (!t.running) return;
    const id = window.setInterval(() => {
      const anchor = guestTimerAnchorRef.current;
      if (!anchor.running) return;
      const elapsed = Math.floor((Date.now() - anchor.receivedAt) / 1000);
      setGuestDisplaySeconds(Math.max(0, anchor.remaining - elapsed));
    }, 250);
    return () => window.clearInterval(id);
  }, [
    sync.isGuest,
    sync.publicState?.timer?.running,
    sync.publicState?.timer?.remainingSeconds,
    sync.publicState?.timer?.endAtMs,
  ]);

  const applyAddClue = useCallback((roundNum: number, text: string) => {
    const cleaned = text.trim();
    if (!cleaned) return;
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
    playClick(soundRef.current);
  }, []);

  const applySetHotCount = useCallback((roundNum: number, count: number) => {
    setRows((prev) =>
      prev.map((row) => (row.round === roundNum ? { ...row, hotCount: count } : row))
    );
    playClick(soundRef.current);
    setActiveRound((curr) => (roundNum === curr && roundNum < MAX_ROUNDS ? roundNum + 1 : curr));
  }, []);

  const applySubmitSolution = useCallback(
    (isCorrect: boolean, rawGuess?: string) => {
      if (outcome.status !== 'playing' || solutions.length >= MAX_SOLUTIONS || activeRound < 2) {
        return;
      }

      const guessText =
        rawGuess?.trim() || (isCorrect ? currentWord.word : `Guess #${solutions.length + 1}`);
      const attempt: SolutionAttempt = {
        id: `sol-${Date.now()}`,
        round: activeRound,
        guess: guessText,
        correct: isCorrect,
      };
      const nextSolutions = [...solutions, attempt];
      setSolutions(nextSolutions);

      if (isCorrect) {
        setOutcome({
          status: 'won',
          roundSolved: activeRound,
          winningGuess: guessText,
        });
        playChime(soundRef.current);
      } else {
        // Official Rule: An incorrect Solution Card is treated as a normal Clue in that round's row!
        setRows((prev) =>
          prev.map((row) =>
            row.round === activeRound
              ? {
                  ...row,
                  clues: [
                    ...row.clues,
                    {
                      id: `sol-clue-${activeRound}-${Date.now()}`,
                      text: guessText,
                      isMissedSolution: true,
                    },
                  ],
                }
              : row
          )
        );
        if (nextSolutions.length >= MAX_SOLUTIONS) {
          setOutcome({ status: 'lost', reason: 'out-of-solutions' });
        }
        playBuzzer(soundRef.current);
      }
    },
    [outcome.status, solutions, currentWord.word, activeRound]
  );

  // Host: Listen for Guest actions (Seekers adding clues; Guest Guide tapping Hot Clues / Joker / Solutions / Timer!)
  useEffect(() => {
    if (!sync.isLiveRoom || !sync.isHost) return;
    sync.onAction((from, type, payload) => {
      const data = (payload ?? {}) as {
        round?: number;
        text?: string;
        count?: number;
        clueId?: string | null;
        reset?: boolean;
        correct?: boolean;
        guess?: string;
        durationSeconds?: number;
        reason?: 'out-of-rounds' | 'clue-trap';
      };

      if (type === 'add-clue' && typeof data.round === 'number' && typeof data.text === 'string') {
        if (outcome.status === 'playing') {
          applyAddClue(data.round, data.text);
        }
        return;
      }

      // Only the designated Guide may score hot clues, use Joker, resolve solutions, or control Guide timer
      const isAuthorizedGuide = from.id === effectiveLiveGuide?.id;
      if (!isAuthorizedGuide || outcome.status !== 'playing') return;

      if (type === 'set-hot-count' && typeof data.round === 'number' && typeof data.count === 'number') {
        applySetHotCount(data.round, data.count);
      } else if (type === 'timer-toggle') {
        if (liveTimer.running) {
          setLiveTimer((prev) => ({ ...prev, running: false, endAtMs: null }));
          playClick(soundRef.current);
        } else {
          const startFrom =
            liveTimer.remainingSeconds > 0 ? liveTimer.remainingSeconds : liveTimer.totalSeconds;
          setLiveTimer((prev) => ({
            ...prev,
            running: true,
            finished: false,
            remainingSeconds: startFrom,
            endAtMs: Date.now() + startFrom * 1000,
          }));
          playChime(soundRef.current);
        }
      } else if (type === 'timer-reset') {
        const secs = data.durationSeconds === 60 ? 60 : data.durationSeconds === 90 ? 90 : timerPresetSec;
        if (data.durationSeconds === 60 || data.durationSeconds === 90) {
          setTimerPresetSec(data.durationSeconds);
        }
        setLiveTimer(createInitialTimer(secs));
        playClick(soundRef.current);
      } else if (type === 'use-joker') {
        if (data.reset) {
          setJokerUsed(false);
          setJokerClueId(null);
          setJokerRoundFallback(null);
          playClick(soundRef.current);
        } else if (data.clueId) {
          setJokerClueId(data.clueId);
          setJokerRoundFallback(null);
          setJokerUsed(true);
          playChime(soundRef.current);
        } else {
          setJokerUsed(true);
          setJokerRoundFallback(data.round ?? activeRound);
          playChime(soundRef.current);
        }
      } else if (type === 'resolve-solution' && typeof data.correct === 'boolean') {
        applySubmitSolution(data.correct, data.guess);
      } else if (type === 'trigger-defeat' && data.reason) {
        setOutcome({ status: 'lost', reason: data.reason });
        playBuzzer(soundRef.current);
      }
    });
  }, [
    sync.isLiveRoom,
    sync.isHost,
    sync.onAction,
    effectiveLiveGuide,
    outcome.status,
    activeRound,
    applyAddClue,
    applySetHotCount,
    applySubmitSolution,
    timerPresetSec,
    liveTimer.running,
    liveTimer.remainingSeconds,
    liveTimer.totalSeconds,
  ]);

  // Host: Publish strictly isolated publicState + privateByMemberId
  useEffect(() => {
    if (!sync.isLiveRoom || !sync.isHost) return;
    const activeGuideId = effectiveLiveGuide?.id ?? null;

    const publicState: MasterWordPublicState = {
      hint: currentWord.hint,
      tier: currentWord.tier,
      guideMemberId: activeGuideId,
      guideName: effectiveLiveGuide?.name ?? null,
      activeRound,
      rows,
      jokerUsed,
      jokerClueId,
      jokerRoundFallback,
      solutions,
      outcome,
      // STRICT ZERO-LEAK: Secret word NEVER enters publicState until solved or game lost!
      revealedSecretWord: outcome.status !== 'playing' ? currentWord.word : null,
      wordIndex: deckIndex,
      deckLength: deck.length,
      timer: liveTimer,
    };

    const privateMap: Record<string, MasterWordPrivateState | null> = {};
    sync.members.forEach((m) => {
      if (m.id === activeGuideId) {
        privateMap[m.id] = {
          role: 'guide',
          secretWord: currentWord.word,
          hint: currentWord.hint,
          tier: currentWord.tier,
        };
      } else {
        privateMap[m.id] = { role: 'seeker' };
      }
    });

    sync.publishState(publicState, privateMap);
  }, [
    sync.isLiveRoom,
    sync.isHost,
    sync.members,
    sync.publishState,
    effectiveLiveGuide,
    currentWord,
    activeRound,
    rows,
    jokerUsed,
    jokerClueId,
    jokerRoundFallback,
    solutions,
    outcome,
    deckIndex,
    deck.length,
    liveTimer,
  ]);

  // Unified view values
  const viewHint = sync.isGuest ? sync.publicState?.hint ?? '…' : currentWord.hint;
  const viewTier: MasterWordTier = sync.isGuest
    ? sync.publicState?.tier ?? 'Medium'
    : currentWord.tier;
  const viewActiveRound = sync.isGuest ? sync.publicState?.activeRound ?? 1 : activeRound;
  const viewRows = sync.isGuest ? sync.publicState?.rows ?? createInitialRows() : rows;
  const viewJokerUsed = sync.isGuest ? sync.publicState?.jokerUsed ?? false : jokerUsed;
  const viewJokerClueId = sync.isGuest ? sync.publicState?.jokerClueId ?? null : jokerClueId;
  const viewJokerRoundFallback = sync.isGuest
    ? sync.publicState?.jokerRoundFallback ?? null
    : jokerRoundFallback;
  const viewSolutions = sync.isGuest ? sync.publicState?.solutions ?? [] : solutions;
  const viewOutcome: GameOutcome = sync.isGuest
    ? sync.publicState?.outcome ?? { status: 'playing' }
    : outcome;
  const viewRevealedSecretWord = sync.isGuest
    ? sync.publicState?.revealedSecretWord ?? null
    : outcome.status !== 'playing'
      ? currentWord.word
      : null;
  const viewWordIndex = sync.isGuest ? sync.publicState?.wordIndex ?? 0 : deckIndex;
  const viewDeckLength = sync.isGuest ? sync.publicState?.deckLength ?? deck.length : deck.length;
  const viewGuideName = sync.isLiveRoom
    ? sync.isGuest
      ? sync.publicState?.guideName ?? 'Guide'
      : effectiveLiveGuide?.name ?? 'Guide'
    : guidePlayer?.name ?? 'Guide';
  const viewTimer = sync.isGuest
    ? sync.publicState?.timer ?? createInitialTimer()
    : liveTimer;
  const viewTimerSeconds = sync.isGuest ? guestDisplaySeconds : liveTimer.remainingSeconds;

  const solutionsRemaining = Math.max(0, MAX_SOLUTIONS - viewSolutions.length);
  const isPlaying = viewOutcome.status === 'playing';
  const tierStyle = TIER_STYLES[viewTier];

  const myLivePrivate = sync.myPrivate;
  const amLiveGuide = sync.isLiveRoom && myLivePrivate?.role === 'guide';
  // Can operate Guide controls: Solo mode, OR Live Table when I am the designated Guide (even if I'm a Guest!)
  const canOperateGuideControls = !sync.isLiveRoom || amLiveGuide;
  const effectivePlayerCount = sync.isLiveRoom ? sync.members.length : players.length;
  const isThreePlayerRule = effectivePlayerCount === 3;
  const round7Scored = viewRows[MAX_ROUNDS - 1]?.hotCount !== null;
  const solutionsUnlocked = viewActiveRound >= 2;

  const victoryRank = useMemo(
    () => (viewOutcome.status === 'won' ? getMasterWordRank(viewOutcome.roundSolved) : null),
    [viewOutcome]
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
    setSavedToLeaderboard(false);
    setLiveTimer(createInitialTimer(timerPresetSec));
  };

  const handleSaveToLeaderboard = () => {
    if (savedToLeaderboard || viewOutcome.status === 'playing') return;
    const isWon = viewOutcome.status === 'won';
    const solveRound = isWon ? viewOutcome.roundSolved : MAX_ROUNDS;
    addEntry({
      gameId: game.id,
      date: new Date().toISOString().slice(0, 10),
      players: players.map((p) => ({
        name: p.name,
        score: solveRound,
        isWinner: isWon,
      })),
      teamOrGroupScore: solveRound,
      details: {
        difficulty: viewTier,
        outcome: isWon ? 'Solved' : 'Unsolved',
        secretWord: viewRevealedSecretWord ?? '',
      },
      comment: isWon
        ? `Solved "${viewRevealedSecretWord}" in Round ${solveRound} (${victoryRank?.title ?? ''})!`
        : `Unsolved "${viewRevealedSecretWord}" (${viewTier} • ${viewHint}).`,
    });
    setSavedToLeaderboard(true);
    playChime(soundEnabled);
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

  const toggleLiveTimer = () => {
    if (sync.isGuest) {
      if (amLiveGuide) {
        sync.sendAction('timer-toggle');
        playClick(soundEnabled);
      }
      return;
    }
    if (liveTimer.running) {
      setLiveTimer((prev) => ({ ...prev, running: false, endAtMs: null }));
      playClick(soundEnabled);
    } else {
      const startFrom =
        liveTimer.remainingSeconds > 0 ? liveTimer.remainingSeconds : liveTimer.totalSeconds;
      setLiveTimer((prev) => ({
        ...prev,
        running: true,
        finished: false,
        remainingSeconds: startFrom,
        endAtMs: Date.now() + startFrom * 1000,
      }));
      playChime(soundEnabled);
    }
  };

  const resetLiveTimer = (overrideSec?: 60 | 90) => {
    const secs = overrideSec ?? timerPresetSec;
    if (overrideSec) setTimerPresetSec(overrideSec);
    if (sync.isGuest) {
      if (amLiveGuide) {
        sync.sendAction('timer-reset', { durationSeconds: secs });
        playClick(soundEnabled);
      }
      return;
    }
    setLiveTimer(createInitialTimer(secs));
    playClick(soundEnabled);
  };

  const handleAddClueSubmit = (roundNum: number) => {
    const cleaned = clueDraft.trim();
    if (!cleaned || !isPlaying) return;
    if (sync.isGuest) {
      sync.sendAction('add-clue', { round: roundNum, text: cleaned });
      setClueDraft('');
      playClick(soundEnabled);
      return;
    }
    applyAddClue(roundNum, cleaned);
    setClueDraft('');
  };

  const removeClue = (roundNum: number, clueId: string) => {
    if (sync.isGuest) return;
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

  const handleSetHotCount = (roundNum: number, count: number) => {
    if (!isPlaying || !canOperateGuideControls) return;
    if (sync.isGuest) {
      sync.sendAction('set-hot-count', { round: roundNum, count });
      playClick(soundEnabled);
      return;
    }
    applySetHotCount(roundNum, count);
  };

  const handleClueChipClick = (clueId: string) => {
    if (!jokerSelecting || !canOperateGuideControls) return;
    if (sync.isGuest) {
      sync.sendAction('use-joker', { clueId });
      setJokerSelecting(false);
      playChime(soundEnabled);
      return;
    }
    setJokerClueId(clueId);
    setJokerRoundFallback(null);
    setJokerUsed(true);
    setJokerSelecting(false);
    playChime(soundEnabled);
  };

  const handleToggleJokerMode = () => {
    if (!canOperateGuideControls) return;
    if (viewJokerUsed) {
      if (sync.isGuest) {
        sync.sendAction('use-joker', { reset: true });
        setJokerSelecting(false);
        playClick(soundEnabled);
        return;
      }
      setJokerUsed(false);
      setJokerClueId(null);
      setJokerRoundFallback(null);
      setJokerSelecting(false);
      playClick(soundEnabled);
      return;
    }
    const anyTypedClues = viewRows.some((r) => r.clues.length > 0);
    if (anyTypedClues) {
      setJokerSelecting((v) => !v);
      playClick(soundEnabled);
    } else {
      if (sync.isGuest) {
        sync.sendAction('use-joker', { round: viewActiveRound });
        playChime(soundEnabled);
        return;
      }
      setJokerUsed(true);
      setJokerRoundFallback(activeRound);
      playChime(soundEnabled);
    }
  };

  const handleSolutionAction = (isCorrect: boolean) => {
    if (!isPlaying || solutionsRemaining <= 0 || !canOperateGuideControls || !solutionsUnlocked) return;
    if (sync.isGuest) {
      sync.sendAction('resolve-solution', {
        correct: isCorrect,
        guess: solutionDraft.trim() || undefined,
      });
      setSolutionDraft('');
      playClick(soundEnabled);
      return;
    }
    applySubmitSolution(isCorrect, solutionDraft);
    setSolutionDraft('');
  };

  const handleTriggerDefeat = (reason: 'out-of-rounds' | 'clue-trap') => {
    if (!canOperateGuideControls) return;
    if (sync.isGuest) {
      sync.sendAction('trigger-defeat', { reason });
      playBuzzer(soundEnabled);
      return;
    }
    setOutcome({ status: 'lost', reason });
    playBuzzer(soundEnabled);
  };

  return (
    <div className="space-y-5">
      {/* Top Difficulty & Guide Bar */}
      <div className="cardstock-card rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        {sync.isGuest ? (
          <div className="flex flex-wrap items-center gap-2.5">
            <span
              className="px-3 py-1 rounded-xl text-xs font-extrabold border"
              style={{
                backgroundColor: tierStyle.bg,
                color: tierStyle.text,
                borderColor: tierStyle.border,
              }}
            >
              {viewTier} Tier
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
              <Radio className="w-3.5 h-3.5 animate-pulse" />
              {amLiveGuide ? 'You Are the Guide' : `Guide: ${viewGuideName}`}
            </span>
          </div>
        ) : (
          <>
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
              {sync.isLiveRoom ? (
                <label className="inline-flex items-center gap-1.5 text-xs font-bold text-[#525B6E]">
                  <span>Guide:</span>
                  <select
                    value={effectiveLiveGuide?.id ?? ''}
                    onChange={(e) => {
                      setGuideMemberId(e.target.value);
                      playClick(soundEnabled);
                    }}
                    className="px-2.5 py-1.5 rounded-lg border border-[#D3C9B8] bg-white text-[#1F2430] text-xs font-bold focus:outline-none focus:ring-2 focus:ring-[#4338CA]"
                  >
                    {sync.members.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} {m.isHost ? '(Host)' : ''}
                      </option>
                    ))}
                  </select>
                </label>
              ) : (
                players.length > 0 && (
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
                )
              )}

              <button
                type="button"
                onClick={() => openTimer(90, true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
              >
                <Timer className="w-3.5 h-3.5 text-[#4338CA]" />
                90s Drawer
              </button>

              {!sync.isLiveRoom && (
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
              )}

              <button
                type="button"
                onClick={dealNewSecretWord}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold text-white bg-[#4338CA] hover:bg-[#3730A3] transition"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                New Secret Word
              </button>
            </div>
          </>
        )}
      </div>

      {/* Victory / Defeat Final Reveal Banner */}
      {viewOutcome.status !== 'playing' && (
        <div
          className="rounded-2xl border-2 p-6 text-center"
          style={
            viewOutcome.status === 'won' && victoryRank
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
            {viewOutcome.status === 'won' ? (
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
                viewOutcome.status === 'won'
                  ? victoryRank?.badgeText ?? '#065F46'
                  : '#9F1239',
            }}
          >
            {viewOutcome.status === 'won'
              ? `Victory! Rank: ${victoryRank?.title}`
              : viewOutcome.reason === 'clue-trap'
                ? 'Instant Defeat — Master Word Written as a Regular Clue!'
                : viewOutcome.reason === 'out-of-solutions'
                  ? 'Defeat — All 3 Solution Attempts Spent'
                  : 'Defeat — Round 7 Ended Unsolved'}
          </span>

          <h3 className="font-display text-3xl sm:text-4xl font-extrabold text-[#1F2430] mt-1">
            Secret Master Word:{' '}
            <span className="text-[#4338CA]">{viewRevealedSecretWord ?? '—'}</span>
          </h3>

          <p className="text-sm text-[#525B6E] mt-1 mb-5">
            {viewOutcome.status === 'won'
              ? victoryRank?.subtitle
              : `Category Hint was "${viewHint}" (${viewTier}). Shuffle a new word and try again!`}
          </p>

          {!sync.isGuest && (
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={handleSaveToLeaderboard}
                disabled={savedToLeaderboard}
                className={`inline-flex items-center gap-1.5 px-5 py-3 rounded-xl font-bold text-sm transition ${
                  savedToLeaderboard
                    ? 'bg-white text-[#065F46] border border-[#A7F3D0] cursor-default'
                    : 'bg-[#047857] hover:bg-[#065F46] text-white shadow-sm'
                }`}
              >
                <BookmarkCheck className="w-4 h-4" />
                {savedToLeaderboard ? 'Saved to Leaderboard' : 'Save to Leaderboard'}
              </button>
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
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Left Column: Public Hint + Role/Vault + Final Solution Attempts + Synced Timer */}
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
                  {viewTier}
                </span>
              </div>

              <div className="whiteboard-frame rounded-xl py-5 px-4">
                <span className="text-[11px] font-bold uppercase tracking-widest text-[#525B6E]">
                  Category
                </span>
                <div className="font-display text-3xl sm:text-4xl font-extrabold text-[#1F2430] mt-1">
                  {viewHint}
                </div>
              </div>
              <p className="text-xs text-[#525B6E] mt-3">
                Round <strong className="text-[#1F2430]">{viewActiveRound} of {MAX_ROUNDS}</strong> • Word{' '}
                {viewWordIndex + 1} of {viewDeckLength}
              </p>
              {isThreePlayerRule && (
                <div className="mt-2.5 inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-extrabold bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]">
                  <Info className="w-3 h-3" />
                  3-Player Rule: Each Seeker writes 2 clues per round!
                </div>
              )}
            </div>
          </div>

          {/* Guide Secret Word Vault (Live Table Role Isolation vs Solo PrivacyCurtain) */}
          {sync.isLiveRoom ? (
            amLiveGuide && myLivePrivate?.role === 'guide' ? (
              <div className="cardstock-card rounded-2xl overflow-hidden border-2 border-[#C7D2FE]">
                <div className="h-2 w-full bg-[#4338CA]" />
                <div className="p-5 text-center">
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#EEF2FF] text-[#3730A3] border border-[#C7D2FE]">
                      <ShieldAlert className="w-3.5 h-3.5" />
                      Guide Eyes Only
                    </span>
                    <button
                      type="button"
                      onClick={() => setHideGuideSecret((v) => !v)}
                      className="inline-flex items-center gap-1 text-xs font-bold text-[#525B6E] hover:text-[#1F2430]"
                    >
                      {hideGuideSecret ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                      {hideGuideSecret ? 'Show' : 'Shield'}
                    </button>
                  </div>

                  {hideGuideSecret ? (
                    <div className="rounded-xl border-2 border-dashed border-[#D3C9B8] bg-[#FAF7F2] py-6 px-4">
                      <p className="text-xs font-bold text-[#525B6E] mb-2.5">
                        Secret Master Word shielded
                      </p>
                      <button
                        type="button"
                        onClick={() => setHideGuideSecret(false)}
                        className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#4338CA] hover:bg-[#3730A3] transition"
                      >
                        Show Secret Word
                      </button>
                    </div>
                  ) : (
                    <>
                      <span className="text-xs font-extrabold uppercase tracking-widest text-[#4338CA]">
                        Secret Master Word ({myLivePrivate.hint})
                      </span>
                      <div className="font-display text-4xl sm:text-5xl font-extrabold text-[#1F2430] mt-2">
                        {myLivePrivate.secretWord}
                      </div>
                      <p className="mt-2.5 text-xs text-[#525B6E]">
                        Only your phone sees this word. Tap Hot Clues (0–4+) on each round!
                      </p>
                    </>
                  )}
                </div>
              </div>
            ) : (
              /* SEEKER PHONE (including Host when a Guest is Guide!): Zero Secret Word Leak! */
              <div className="cardstock-card rounded-2xl p-5 bg-[#EEF2FF]/50 border border-[#C7D2FE] text-center">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#4338CA] text-white mb-2">
                  Seeker View
                </span>
                <p className="font-display text-lg font-extrabold text-[#1F2430]">
                  Deduce {viewGuideName}&apos;s Secret Word!
                </p>
                <p className="text-xs text-[#525B6E] mt-1">
                  Coordinate clues about <strong>{viewHint}</strong> and watch the thumbs-up totals appear live.
                </p>
              </div>
            )
          ) : (
            /* SOLO MODE: Classic Guide PrivacyCurtain */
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
          )}

          {/* Synchronized Seeker Timer in Live Table Mode (Host OR Guest Guide can operate!) */}
          {sync.isLiveRoom && (
            <div className="cardstock-card rounded-2xl p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#525B6E]">
                  <Timer className="w-4 h-4 text-[#4338CA]" />
                  Synced Seeker Timer ({viewTimer.totalSeconds}s)
                </span>
                <div className="flex items-center gap-1.5">
                  {(sync.isHost || amLiveGuide) && (
                    <div className="inline-flex rounded-lg border border-[#D3C9B8] bg-white p-0.5 text-[11px] font-extrabold">
                      {([90, 60] as const).map((sec) => (
                        <button
                          key={sec}
                          type="button"
                          onClick={() => resetLiveTimer(sec)}
                          className={`px-2 py-0.5 rounded-md transition ${
                            viewTimer.totalSeconds === sec
                              ? 'bg-[#4338CA] text-white'
                              : 'text-[#525B6E] hover:text-[#1F2430]'
                          }`}
                        >
                          {sec}s
                        </button>
                      ))}
                    </div>
                  )}
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#3730A3]">
                    <Radio className="w-3 h-3 animate-pulse" />
                    {viewTimer.running ? 'Running' : viewTimer.finished ? "Time's Up!" : 'Ready'}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 whiteboard-frame rounded-xl px-4 py-3">
                <span
                  className={`font-display text-3xl font-extrabold tabular-nums ${
                    viewTimer.finished || (viewTimerSeconds > 0 && viewTimerSeconds <= 10)
                      ? 'text-[#BE123C]'
                      : 'text-[#1F2430]'
                  }`}
                >
                  {formatTimerClock(viewTimerSeconds)}
                </span>

                {(sync.isHost || amLiveGuide) && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={toggleLiveTimer}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-white transition ${
                        viewTimer.running
                          ? 'bg-[#B45309] hover:bg-[#92400E]'
                          : 'bg-[#4338CA] hover:bg-[#3730A3]'
                      }`}
                    >
                      {viewTimer.running ? (
                        <>
                          <Pause className="w-3.5 h-3.5 fill-current" />
                          Pause
                        </>
                      ) : (
                        <>
                          <Play className="w-3.5 h-3.5 fill-current" />
                          Start
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => resetLiveTimer()}
                      className="p-2 rounded-xl text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
                      title="Reset Seeker timer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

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
              <div
                className="flex items-center gap-1.5"
                aria-label={`${solutionsRemaining} attempts left`}
              >
                {[0, 1, 2].map((slot) => {
                  const attempt = viewSolutions[slot];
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

            {isPlaying && canOperateGuideControls && (
              <div className="space-y-2.5">
                {!solutionsUnlocked && (
                  <div className="rounded-xl bg-[#FFFBEB] border border-[#FDE68A] px-3 py-2 text-xs font-bold text-[#92400E]">
                    Round 1 is Clues Only — Solution Cards unlock in Round 2 (score Round 1&apos;s Hot Clues first).
                  </div>
                )}
                <input
                  type="text"
                  value={solutionDraft}
                  disabled={!solutionsUnlocked}
                  onChange={(e) => setSolutionDraft(e.target.value)}
                  placeholder={
                    solutionsUnlocked
                      ? "Type Seekers' Solution guess (optional)..."
                      : 'Unlocks in Round 2...'
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#4338CA] disabled:opacity-60"
                />

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={!solutionsUnlocked}
                    onClick={() => handleSolutionAction(true)}
                    className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl font-bold text-xs text-white bg-[#047857] hover:bg-[#065F46] shadow-xs transition disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    Correct! Solved!
                  </button>
                  <button
                    type="button"
                    disabled={!solutionsUnlocked}
                    onClick={() => handleSolutionAction(false)}
                    className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl font-bold text-xs text-white bg-[#BE123C] hover:bg-[#9F1239] shadow-xs transition disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <XCircle className="w-4 h-4" />
                    Wrong ({solutionsRemaining - 1} left)
                  </button>
                </div>

                <div className="pt-2 border-t border-[#E5DFD3] flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => handleTriggerDefeat('clue-trap')}
                    className="text-xs font-bold text-[#BE123C] hover:underline"
                    title="Official Trap Rule: writing the exact Master Word as a regular clue ends the game immediately!"
                  >
                    Trap! Written as Regular Clue
                  </button>
                  <button
                    type="button"
                    onClick={() => handleTriggerDefeat('out-of-rounds')}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#525B6E] hover:text-[#1F2430] underline"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    Give Up &amp; Reveal
                  </button>
                </div>
              </div>
            )}

            {viewSolutions.length > 0 && (
              <div className="mt-3 pt-3 border-t border-[#E5DFD3] space-y-1.5">
                {viewSolutions.map((sol, i) => (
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

          {!sync.isLiveRoom && showInlineTimer && (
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
                {canOperateGuideControls
                  ? "Log Seekers' clues (optional) and tap how many thumbs-up tokens earn credit each round."
                  : 'Watch live clues & thumbs-up token counts from the Guide, or add your own clue below!'}
              </p>
            </div>

            {/* Guide Joker Tracker (1x per game) */}
            {canOperateGuideControls ? (
              <button
                type="button"
                onClick={handleToggleJokerMode}
                disabled={!isPlaying}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold border-2 transition disabled:opacity-50 ${
                  viewJokerUsed
                    ? 'bg-[#FFFBEB] text-[#92400E] border-[#F59E0B]'
                    : jokerSelecting
                      ? 'bg-[#B45309] text-white border-[#B45309] shadow-xs'
                      : 'bg-white text-[#92400E] border-[#FDE68A] hover:bg-[#FFFBEB]'
                }`}
                title="1x per game: Guide may confirm ONE specific clue that earned a thumbs-up token"
              >
                <Star className={`w-4 h-4 ${viewJokerUsed || jokerSelecting ? 'fill-current' : ''}`} />
                {viewJokerUsed
                  ? viewJokerRoundFallback
                    ? `Joker Used (R${viewJokerRoundFallback}) • Reset`
                    : 'Joker Used • Reset'
                  : jokerSelecting
                    ? 'Tap Any Clue Chip Below!'
                    : 'Guide Joker (1× Ready)'}
              </button>
            ) : (
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold border ${
                  viewJokerUsed
                    ? 'bg-[#FFFBEB] text-[#92400E] border-[#F59E0B]'
                    : 'bg-[#FAF7F2] text-[#525B6E] border-[#E5DFD3]'
                }`}
              >
                <Star className={`w-3.5 h-3.5 ${viewJokerUsed ? 'fill-current text-[#D97706]' : ''}`} />
                {viewJokerUsed
                  ? viewJokerRoundFallback
                    ? `Guide Joker Used (R${viewJokerRoundFallback})`
                    : 'Guide Joker Used'
                  : 'Guide Joker Unused'}
              </span>
            )}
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
            {viewRows.map((row) => {
              const isActive = isPlaying && row.round === viewActiveRound;
              const isScored = row.hotCount !== null;

              return (
                <div
                  key={row.round}
                  onClick={() => !sync.isGuest && isPlaying && setActiveRound(row.round)}
                  className={`rounded-xl p-3.5 border-2 transition ${
                    isActive
                      ? 'bg-[#EEF2FF]/65 border-[#4338CA] shadow-xs'
                      : isScored
                        ? 'bg-white border-[#E5DFD3]'
                        : 'bg-[#FAF7F2] border-[#EDE7DC]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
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

                    {/* Guide Thumbs-Up Token Selector (Guide) OR Read-only Badge (Seekers) */}
                    {canOperateGuideControls ? (
                      <div
                        className="flex flex-wrap items-center gap-1"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <span className="text-[11px] font-bold text-[#525B6E] mr-1 hidden sm:inline">
                          Hot Clues:
                        </span>
                        {Array.from(
                          { length: Math.max(6, Math.min(8, row.clues.length + 1)) },
                          (_, c) => c
                        ).map((count) => {
                          const selected = row.hotCount === count;
                          const label = String(count);
                          return (
                            <button
                              key={count}
                              type="button"
                              disabled={!isPlaying}
                              onClick={() => handleSetHotCount(row.round, count)}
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
                    ) : (
                      row.hotCount !== null && (
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-extrabold ${
                            row.hotCount === 0
                              ? 'bg-[#475569] text-white'
                              : 'bg-[#B45309] text-white'
                          }`}
                        >
                          {row.hotCount > 0 && <ThumbsUp className="w-3 h-3" />}
                          {row.hotCount} Hot
                        </span>
                      )
                    )}
                  </div>

                  {/* Clue Chips */}
                  {row.clues.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {row.clues.map((clue) => {
                        const isJokerTarget = viewJokerClueId === clue.id;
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
                                : clue.isMissedSolution
                                  ? 'bg-[#FFF1F2] text-[#9F1239] border-[#FDA4AF]'
                                  : jokerSelecting
                                    ? 'bg-white text-[#1F2430] border-[#D97706] cursor-pointer hover:bg-[#FFFBEB]'
                                    : 'bg-white text-[#1F2430] border-[#D3C9B8]'
                            }`}
                          >
                            {isJokerTarget && (
                              <Star className="w-3.5 h-3.5 text-[#D97706] fill-current" />
                            )}
                            <span>{clue.text}</span>
                            {clue.isMissedSolution && (
                              <span className="text-[10px] font-extrabold uppercase px-1.5 py-0.2 rounded-full bg-[#BE123C] text-white">
                                Sol
                              </span>
                            )}
                            {!sync.isGuest && isPlaying && !jokerSelecting && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  removeClue(row.round, clue.id);
                                }}
                                className="text-[#525B6E] hover:text-[#BE123C]"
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

                  {/* Add Clue Input on Active Row (works for both Host and Guest Seekers!) */}
                  {isActive && (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        handleAddClueSubmit(row.round);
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

          {/* Round 7 Completion Alert */}
          {isPlaying && round7Scored && canOperateGuideControls && (
            <div className="mt-3 rounded-xl bg-[#FFF1F2] border-2 border-[#FECDD3] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs font-bold text-[#9F1239]">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>
                  Round 7 complete! Did Seekers solve it on a Solution Card, or did Round 7 end unsolved?
                </span>
              </div>
              <button
                type="button"
                onClick={() => handleTriggerDefeat('out-of-rounds')}
                className="px-3.5 py-1.5 rounded-lg text-xs font-extrabold text-white bg-[#BE123C] hover:bg-[#9F1239] transition shrink-0"
              >
                End Game (Round 7 Unsolved)
              </button>
            </div>
          )}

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
