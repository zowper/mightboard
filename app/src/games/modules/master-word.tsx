import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  BookmarkCheck,
  CheckCircle2,
  Eye,
  EyeOff,
  Info,
  Pause,
  Play,
  Plus,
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
import {
  ChoicePills,
  CollapsiblePanel,
  CompactScoreStrip,
  ConfirmButton,
  GameStepBar,
  InlineTip,
  OptionsDisclosure,
  PassPhoneCard,
  PrimaryButton,
  RoundEndCard,
  SecondaryButton,
  StageCard,
} from '../../components/GameFlow';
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
  hotCount: number | null;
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

const MasterWordCompanion: React.FC<GameCompanionProps> = ({
  game,
  players,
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

  // 3-Step Round Loop: 0 = Guide Peek, 1 = Active Round N Clues & Hot Count, 2 = Solution Guess (Rd 2+)
  const [wizardStep, setWizardStep] = useState<0 | 1 | 2>(0);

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

  const effectiveLiveGuide = useMemo(() => {
    if (!sync.isLiveRoom || sync.members.length === 0) return null;
    const found = sync.members.find((m) => m.id === guideMemberId);
    return found ?? sync.members[0];
  }, [sync.isLiveRoom, sync.members, guideMemberId]);

  useEffect(() => {
    if (
      sync.isLiveRoom &&
      sync.isHost &&
      effectiveLiveGuide &&
      effectiveLiveGuide.id !== guideMemberId
    ) {
      setGuideMemberId(effectiveLiveGuide.id);
    }
  }, [sync.isLiveRoom, sync.isHost, effectiveLiveGuide, guideMemberId]);

  // Host inline synced timer tick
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
        } else {
          setWizardStep(1);
        }
        playBuzzer(soundRef.current);
      }
    },
    [outcome.status, solutions, currentWord.word, activeRound]
  );

  // Host listens for Guest actions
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
        if (outcome.status === 'playing') applyAddClue(data.round, data.text);
        return;
      }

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
        const secs =
          data.durationSeconds === 60 ? 60 : data.durationSeconds === 90 ? 90 : timerPresetSec;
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

  // Host publishes strictly isolated publicState + privateByMemberId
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
  const myLivePrivate = sync.myPrivate;
  const amLiveGuide = sync.isLiveRoom && myLivePrivate?.role === 'guide';
  const canOperateGuideControls = !sync.isLiveRoom || amLiveGuide;
  const effectivePlayerCount = sync.isLiveRoom ? sync.members.length : players.length;
  const isThreePlayerRule = effectivePlayerCount === 3;
  const round7Scored = viewRows[MAX_ROUNDS - 1]?.hotCount !== null;
  const solutionsUnlocked = viewActiveRound >= 2;

  const victoryRank = useMemo(
    () => (viewOutcome.status === 'won' ? getMasterWordRank(viewOutcome.roundSolved) : null),
    [viewOutcome]
  );

  // If Guest Seeker in Live Room, default directly to Step 1 (Clues) so they don't sit on Guide Peek
  const effectiveStep: 0 | 1 | 2 =
    sync.isLiveRoom && !amLiveGuide && wizardStep === 0 ? 1 : wizardStep;

  const activeRowObj = viewRows[viewActiveRound - 1] ?? viewRows[0];
  const previousRounds = viewRows.filter(
    (r) => r.round !== viewActiveRound && (r.hotCount !== null || r.clues.length > 0)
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
    setWizardStep(0);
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
    if (!isPlaying || solutionsRemaining <= 0 || !canOperateGuideControls || !solutionsUnlocked) {
      return;
    }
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
    <div className="space-y-2.5">
      {/* Compact Score Strip */}
      <CompactScoreStrip
        left={`Rd ${viewActiveRound}/${MAX_ROUNDS}`}
        items={[
          {
            label: 'Solutions',
            value: `${solutionsRemaining}/${MAX_SOLUTIONS}`,
            tone: solutionsRemaining === 1 ? 'coral' : 'cobalt',
          },
          { label: 'Tier', value: viewTier },
        ]}
        right={
          sync.isLiveRoom && viewTimer.running ? (
            <span className="px-2 py-0.5 rounded-full text-xs font-extrabold bg-[#4338CA] text-white tabular-nums">
              {formatTimerClock(viewTimerSeconds)}
            </span>
          ) : undefined
        }
      />

      {/* 3-Step Round Loop Bar */}
      {isPlaying && (
        <GameStepBar
          steps={[
            'Guide Peek',
            `Round ${viewActiveRound}`,
            solutionsUnlocked ? 'Solution' : 'Solution (Rd 2+)',
          ]}
          currentStep={effectiveStep}
          allowFutureJump
          onStepClick={(idx) => {
            if (idx === 2 && !solutionsUnlocked) return;
            if (idx === 0 && sync.isLiveRoom && !amLiveGuide) return;
            setWizardStep(idx as 0 | 1 | 2);
            playClick(soundEnabled);
          }}
          onBack={
            effectiveStep > (sync.isLiveRoom && !amLiveGuide ? 1 : 0)
              ? () => setWizardStep((s) => (s > 0 ? ((s - 1) as 0 | 1 | 2) : 0))
              : undefined
          }
          accentColor={game.accentColor}
        />
      )}

      {/* Progressive Disclosure Options */}
      {(!sync.isGuest || amLiveGuide) && (
        <OptionsDisclosure
          summary={[
            tierFilter === 'All' ? 'All Tiers' : tierFilter,
            `Guide: ${viewGuideName}`,
            'New Word',
          ]}
        >
          {!sync.isGuest && (
            <ChoicePills
              label="Difficulty Tier"
              size="sm"
              options={(['All', 'Easy', 'Medium', 'Hard'] as const).map((t) => ({
                value: t as MasterWordTier | 'All',
                label:
                  t === 'All'
                    ? `All (${MASTER_WORD_ENTRIES.length})`
                    : `${t} (${MASTER_WORD_ENTRIES.filter((e) => e.tier === t).length})`,
              }))}
              value={tierFilter}
              onChange={handleSelectTier}
              accentColor="#4338CA"
            />
          )}

          {!sync.isGuest && (sync.isLiveRoom || players.length > 0) && (
            <label className="flex items-center justify-between gap-2 text-xs font-bold text-[#1F2430]">
              <span>Guide:</span>
              {sync.isLiveRoom ? (
                <select
                  value={effectiveLiveGuide?.id ?? ''}
                  onChange={(e) => {
                    setGuideMemberId(e.target.value);
                    playClick(soundEnabled);
                  }}
                  className="px-2.5 py-1.5 rounded-lg border border-[#D3C9B8] bg-white text-[#1F2430] text-xs font-bold"
                >
                  {sync.members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} {m.isHost ? '(Host)' : ''}
                    </option>
                  ))}
                </select>
              ) : (
                <select
                  value={guideId}
                  onChange={(e) => setGuideId(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg border border-[#D3C9B8] bg-white text-[#1F2430] text-xs font-bold"
                >
                  <option value="">Any Player</option>
                  {players.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              )}
            </label>
          )}

          {!sync.isLiveRoom && (
            <ChoicePills
              label="Peek Mode"
              size="sm"
              options={[
                { value: 'hold' as 'hold' | 'tap', label: 'Hold to Peek' },
                { value: 'tap' as 'hold' | 'tap', label: 'Tap to Toggle' },
              ]}
              value={curtainMode}
              onChange={(m) => {
                setCurtainMode(m);
                playClick(soundEnabled);
              }}
              accentColor="#4338CA"
            />
          )}

          <div className="flex flex-wrap gap-2 pt-1">
            {!sync.isLiveRoom ? (
              <SecondaryButton
                size="sm"
                icon={<Timer className="w-3.5 h-3.5" />}
                onClick={() => {
                  setShowInlineTimer((v) => !v);
                  playClick(soundEnabled);
                }}
              >
                {showInlineTimer ? 'Hide 90s Timer' : 'Show Inline Timer'}
              </SecondaryButton>
            ) : (
              <div className="flex items-center gap-1.5">
                {([90, 60] as const).map((sec) => (
                  <SecondaryButton
                    key={sec}
                    size="sm"
                    variant={viewTimer.totalSeconds === sec ? 'warm' : 'outline'}
                    onClick={() => resetLiveTimer(sec)}
                  >
                    {sec}s
                  </SecondaryButton>
                ))}
              </div>
            )}

            {!sync.isGuest && (
              <ConfirmButton
                label="New Secret Word"
                confirmLabel="Confirm New Word?"
                icon={<RefreshCw className="w-3.5 h-3.5" />}
                onConfirm={dealNewSecretWord}
              />
            )}

            {isPlaying && canOperateGuideControls && (
              <>
                <ConfirmButton
                  label="Trap! = exact secret word"
                  confirmLabel="Confirm Trap Loss?"
                  onConfirm={() => handleTriggerDefeat('clue-trap')}
                />
                <ConfirmButton
                  label="Give Up & Reveal"
                  confirmLabel="Confirm Give Up?"
                  icon={<Eye className="w-3.5 h-3.5" />}
                  onConfirm={() => handleTriggerDefeat('out-of-rounds')}
                />
              </>
            )}
          </div>
        </OptionsDisclosure>
      )}

      {/* ==================== VICTORY / DEFEAT ==================== */}
      {!isPlaying && (
        <RoundEndCard
          eyebrow={
            viewOutcome.status === 'won'
              ? `Solved Rd ${viewOutcome.roundSolved} · ${victoryRank?.title}`
              : viewOutcome.reason === 'clue-trap'
                ? 'Clue Trap Defeat'
                : viewOutcome.reason === 'out-of-solutions'
                  ? '3 Solutions Spent'
                  : 'Unsolved'
          }
          title={`Secret Word: ${viewRevealedSecretWord ?? '—'}`}
          detail={
            viewOutcome.status === 'won'
              ? victoryRank?.subtitle
              : `Category Hint: "${viewHint}" (${viewTier})`
          }
          tone={viewOutcome.status === 'won' ? 'emerald' : 'coral'}
          hideHallOfFame
          icon={
            viewOutcome.status === 'won' ? (
              <Award className="w-5 h-5" />
            ) : (
              <AlertTriangle className="w-5 h-5" />
            )
          }
          primaryAction={
            !sync.isGuest
              ? {
                  label: 'Deal Next Master Word',
                  onClick: dealNewSecretWord,
                  icon: <Sparkles className="w-4 h-4" />,
                }
              : undefined
          }
          secondaryAction={
            !sync.isGuest
              ? {
                  label: savedToLeaderboard ? 'Saved' : 'Save Score',
                  onClick: handleSaveToLeaderboard,
                  icon: <BookmarkCheck className="w-4 h-4" />,
                  disabled: savedToLeaderboard,
                }
              : undefined
          }
          waitingMessage={
            sync.isGuest ? 'Waiting for Host to deal the next Master Word…' : undefined
          }
        />
      )}

      {/* ==================== STEP 1: PUBLIC HINT & GUIDE PEEK ==================== */}
      {isPlaying && effectiveStep === 0 && (
        <div className="space-y-2.5">
          <StageCard
            eyebrow={`Public Category Hint · ${viewTier}`}
            accentColor={game.accentColor}
            padding="compact"
          >
            <div className="whiteboard-frame rounded-xl py-3.5 sm:py-5 px-4 text-center">
              <div className="font-display text-2xl sm:text-4xl font-extrabold text-[#1F2430]">
                {viewHint}
              </div>
            </div>
            <p className="text-[11px] font-semibold text-[#525B6E] text-center mt-1.5">
              Seekers write clues on whiteboards — Guide rates how many are on track.
            </p>
            {isThreePlayerRule && (
              <InlineTip tone="warm" icon={<Info className="w-3.5 h-3.5" />} className="mt-2">
                3-Player Rule: each Seeker writes 2 clues per round.
              </InlineTip>
            )}
          </StageCard>

          {sync.isLiveRoom ? (
            amLiveGuide && myLivePrivate?.role === 'guide' ? (
              <StageCard
                eyebrow="Guide Eyes Only"
                accentColor="#4338CA"
                padding="compact"
                headerAction={
                  <SecondaryButton
                    size="sm"
                    icon={hideGuideSecret ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                    onClick={() => setHideGuideSecret((v) => !v)}
                  >
                    {hideGuideSecret ? 'Show' : 'Hide'}
                  </SecondaryButton>
                }
                footer={
                  <PrimaryButton
                    fullWidth
                    size="lg"
                    tone="plum"
                    trailingIcon={<ArrowRight className="w-4 h-4" />}
                    onClick={() => {
                      setWizardStep(1);
                      playClick(soundEnabled);
                    }}
                  >
                    Start Round {viewActiveRound}
                  </PrimaryButton>
                }
              >
                {hideGuideSecret ? (
                  <p className="text-xs font-bold text-[#525B6E] text-center py-3">
                    Secret Master Word shielded.
                  </p>
                ) : (
                  <div className="text-center py-2">
                    <div className="font-display text-3xl sm:text-4xl font-extrabold text-[#1F2430] break-words">
                      {myLivePrivate.secretWord}
                    </div>
                  </div>
                )}
              </StageCard>
            ) : null
          ) : (
            <div className="space-y-2.5">
              <PassPhoneCard
                mode={curtainMode}
                markerColorId="indigo"
                playerName={viewGuideName}
                title="Guide: Peek Secret Word"
                hint="Seekers look away!"
                revealLabel="Guide: Peek Secret Word"
                doneLabel={`Hide & Start Round ${viewActiveRound}`}
                onDone={() => {
                  setWizardStep(1);
                  playClick(soundEnabled);
                }}
                resetKey={currentWord.id}
              >
                <div className="text-center py-2">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[#4338CA]">
                    {currentWord.hint}
                  </span>
                  <div className="font-display text-3xl sm:text-5xl font-extrabold text-[#1F2430] mt-1 break-words">
                    {currentWord.word}
                  </div>
                </div>
              </PassPhoneCard>

              <PrimaryButton
                fullWidth
                size="md"
                tone="plum"
                trailingIcon={<ArrowRight className="w-4 h-4" />}
                onClick={() => {
                  setWizardStep(1);
                  playClick(soundEnabled);
                }}
              >
                Start Round {viewActiveRound}
              </PrimaryButton>
            </div>
          )}
        </div>
      )}

      {/* ==================== STEP 2: ACTIVE ROUND N CLUES & HOT COUNT ==================== */}
      {isPlaying && effectiveStep === 1 && (
        <div className="space-y-3">
          {/* Compact Inline Timer (Solo toggle or Live Synced) */}
          {sync.isLiveRoom && (
            <div className="cardstock-card rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Timer className="w-4 h-4 text-[#4338CA]" />
                <span
                  className={`font-display text-xl font-extrabold tabular-nums ${
                    viewTimer.finished || (viewTimerSeconds > 0 && viewTimerSeconds <= 10)
                      ? 'text-[#BE123C]'
                      : 'text-[#1F2430]'
                  }`}
                >
                  {formatTimerClock(viewTimerSeconds)}
                </span>
              </div>
              {(sync.isHost || amLiveGuide) && (
                <div className="flex items-center gap-1.5">
                  <PrimaryButton
                    size="sm"
                    tone={viewTimer.running ? 'amber' : 'plum'}
                    icon={
                      viewTimer.running ? (
                        <Pause className="w-3.5 h-3.5" />
                      ) : (
                        <Play className="w-3.5 h-3.5" />
                      )
                    }
                    onClick={toggleLiveTimer}
                  >
                    {viewTimer.running ? 'Pause' : 'Start'}
                  </PrimaryButton>
                  <SecondaryButton
                    size="sm"
                    icon={<RotateCcw className="w-3.5 h-3.5" />}
                    onClick={() => resetLiveTimer()}
                    aria-label="Reset timer"
                  >
                    Reset
                  </SecondaryButton>
                </div>
              )}
            </div>
          )}

          {!sync.isLiveRoom && showInlineTimer && (
            <TimerWidget
              initialSeconds={90}
              soundEnabled={soundEnabled}
              compact
              label="Seeker Timer (90s)"
            />
          )}

          <StageCard
            eyebrow={`Category: ${viewHint} · ${viewTier}`}
            title={`Round ${viewActiveRound} of ${MAX_ROUNDS}`}
            hint="Seekers write clues on whiteboards (optional: log below)."
            accentColor="#4338CA"
            padding="compact"
            headerAction={
              canOperateGuideControls ? (
                <button
                  type="button"
                  onClick={handleToggleJokerMode}
                  title="Joker (1×): Star 1 hot clue to confirm it's on track"
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-extrabold border transition ${
                    viewJokerUsed
                      ? 'bg-[#FFFBEB] text-[#92400E] border-[#F59E0B]'
                      : jokerSelecting
                        ? 'bg-[#B45309] text-white border-[#B45309]'
                        : 'bg-white text-[#92400E] border-[#FDE68A]'
                  }`}
                >
                  <Star className={`w-3.5 h-3.5 ${viewJokerUsed || jokerSelecting ? 'fill-current' : ''}`} />
                  {viewJokerUsed ? 'Joker Used' : jokerSelecting ? 'Tap Clue' : 'Joker (1×)'}
                </button>
              ) : undefined
            }
            footer={
              solutionsUnlocked ? (
                <PrimaryButton
                  fullWidth
                  tone="coral"
                  icon={<ShieldAlert className="w-4 h-4" />}
                  onClick={() => {
                    setWizardStep(2);
                    playClick(soundEnabled);
                  }}
                >
                  Guess Solution ({solutionsRemaining} Left)
                </PrimaryButton>
              ) : undefined
            }
          >
            <div className="space-y-3.5">
              {jokerSelecting && (
                <InlineTip
                  tone="warm"
                  action={
                    <button
                      type="button"
                      onClick={() => setJokerSelecting(false)}
                      className="underline font-extrabold"
                    >
                      Cancel
                    </button>
                  }
                >
                  Tap any clue chip to mark with the Guide Joker Star.
                </InlineTip>
              )}

              {/* Active Round Clue Input */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleAddClueSubmit(viewActiveRound);
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={clueDraft}
                  onChange={(e) => setClueDraft(e.target.value)}
                  placeholder={`Log Round ${viewActiveRound} clue (optional)…`}
                  className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#4338CA]"
                />
                <PrimaryButton
                  type="submit"
                  size="sm"
                  tone="plum"
                  disabled={!clueDraft.trim()}
                  icon={<Plus className="w-4 h-4" />}
                >
                  Add
                </PrimaryButton>
              </form>

              {/* Active Round Clue Chips */}
              {activeRowObj && activeRowObj.clues.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {activeRowObj.clues.map((clue) => {
                    const isJokerTarget = viewJokerClueId === clue.id;
                    return (
                      <div
                        key={clue.id}
                        onClick={() => handleClueChipClick(clue.id)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold border ${
                          isJokerTarget
                            ? 'bg-[#FFFBEB] text-[#92400E] border-2 border-[#D97706]'
                            : clue.isMissedSolution
                              ? 'bg-[#FFF1F2] text-[#9F1239] border-[#FDA4AF]'
                              : jokerSelecting
                                ? 'bg-white text-[#1F2430] border-[#D97706] cursor-pointer'
                                : 'bg-[#FAF7F2] text-[#1F2430] border-[#D3C9B8]'
                        }`}
                      >
                        {isJokerTarget && (
                          <Star className="w-3 h-3 text-[#D97706] fill-current" />
                        )}
                        <span>{clue.text}</span>
                        {!sync.isGuest && !jokerSelecting && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              removeClue(viewActiveRound, clue.id);
                            }}
                            className="text-[#525B6E] hover:text-[#BE123C]"
                            aria-label={`Remove ${clue.text}`}
                          >
                            <X className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Single Row of Hot Clues (0–7+) for Active Round ONLY */}
              {canOperateGuideControls && activeRowObj && (
                <div className="space-y-1.5 pt-2 border-t border-[#EDE7DC]">
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E]">
                    Hot Clues = how many clues are on track (Rd {viewActiveRound})
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {Array.from(
                      { length: Math.max(8, Math.min(10, activeRowObj.clues.length + 1)) },
                      (_, c) => c
                    ).map((count) => {
                      const selected = activeRowObj.hotCount === count;
                      return (
                        <button
                          key={count}
                          type="button"
                          onClick={() => handleSetHotCount(viewActiveRound, count)}
                          className={`inline-flex items-center justify-center gap-1 min-w-[44px] px-3 py-2 rounded-xl text-xs font-extrabold border-2 transition ${
                            selected
                              ? count === 0
                                ? 'bg-[#475569] text-white border-[#475569]'
                                : 'bg-[#B45309] text-white border-[#B45309]'
                              : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#FFFBEB]'
                          }`}
                        >
                          {count > 0 && <ThumbsUp className="w-3 h-3" />}
                          {count}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {round7Scored && canOperateGuideControls && (
                <InlineTip
                  tone="danger"
                  icon={<AlertTriangle className="w-4 h-4" />}
                  action={
                    <PrimaryButton
                      size="sm"
                      tone="coral"
                      onClick={() => handleTriggerDefeat('out-of-rounds')}
                    >
                      End Unsolved
                    </PrimaryButton>
                  }
                >
                  Round 7 scored! Guess Solution or end game.
                </InlineTip>
              )}
            </div>
          </StageCard>
        </div>
      )}

      {/* ==================== STEP 3: FINAL SOLUTION ATTEMPT (RD 2+) ==================== */}
      {isPlaying && effectiveStep === 2 && solutionsUnlocked && (
        <StageCard
          eyebrow={`Category: ${viewHint} · ${solutionsRemaining} of ${MAX_SOLUTIONS} Left`}
          title="Final Solution Attempt"
          accentColor="#BE123C"
          padding="compact"
          headerAction={
            <div className="flex items-center gap-1">
              {[0, 1, 2].map((slot) => {
                const attempt = viewSolutions[slot];
                return (
                  <span
                    key={slot}
                    className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-extrabold border-2 ${
                      !attempt
                        ? 'bg-[#FFF1F2] border-[#E11D48] text-[#BE123C]'
                        : attempt.correct
                          ? 'bg-[#047857] border-[#047857] text-white'
                          : 'bg-[#E5DFD3] border-[#D3C9B8] text-[#525B6E]'
                    }`}
                  >
                    {!attempt ? slot + 1 : attempt.correct ? '✓' : '✕'}
                  </span>
                );
              })}
            </div>
          }
        >
          <div className="space-y-3">
            {canOperateGuideControls ? (
              <>
                <input
                  type="text"
                  value={solutionDraft}
                  onChange={(e) => setSolutionDraft(e.target.value)}
                  placeholder="Seekers' Solution guess (optional)…"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#4338CA]"
                />
                <div className="grid grid-cols-2 gap-2">
                  <PrimaryButton
                    fullWidth
                    size="lg"
                    tone="emerald"
                    icon={<CheckCircle2 className="w-4 h-4" />}
                    onClick={() => handleSolutionAction(true)}
                  >
                    Correct! Solved
                  </PrimaryButton>
                  <PrimaryButton
                    fullWidth
                    size="lg"
                    tone="coral"
                    icon={<XCircle className="w-4 h-4" />}
                    onClick={() => handleSolutionAction(false)}
                  >
                    Wrong ({solutionsRemaining - 1} left)
                  </PrimaryButton>
                </div>
              </>
            ) : (
              <p className="text-xs font-semibold text-[#525B6E]">
                Guide verifies your Solution guess.
              </p>
            )}

            {viewSolutions.length > 0 && (
              <div className="pt-2 border-t border-[#EDE7DC] space-y-1">
                {viewSolutions.map((sol, i) => (
                  <div
                    key={sol.id}
                    className="flex items-center justify-between text-xs px-2.5 py-1.5 rounded-lg bg-[#FAF7F2]"
                  >
                    <span className="font-bold text-[#1F2430]">
                      #{i + 1} (R{sol.round}): {sol.guess}
                    </span>
                    <span className="font-extrabold text-[#BE123C]">Missed</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </StageCard>
      )}

      {/* Previous Rounds Collapsible Panel */}
      {previousRounds.length > 0 && (
        <CollapsiblePanel
          title="Previous Rounds"
          badge={`${previousRounds.length} logged`}
          icon={<ThumbsUp className="w-4 h-4" />}
        >
          <div className="space-y-1.5">
            {previousRounds.map((row) => (
              <div
                key={row.round}
                className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#EDE7DC] text-xs"
              >
                <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                  <span className="font-extrabold text-[#1F2430]">R{row.round}</span>
                  {row.clues.map((c) => {
                    const isJokerTarget = viewJokerClueId === c.id;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        disabled={!jokerSelecting}
                        onClick={() => handleClueChipClick(c.id)}
                        className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[11px] font-bold border ${
                          isJokerTarget
                            ? 'bg-[#FFFBEB] text-[#92400E] border-[#D97706]'
                            : c.isMissedSolution
                              ? 'bg-[#FFF1F2] text-[#9F1239] border-[#FDA4AF]'
                              : 'bg-white text-[#1F2430] border-[#D3C9B8]'
                        }`}
                      >
                        {isJokerTarget && <Star className="w-2.5 h-2.5 fill-current" />}
                        {c.text}
                      </button>
                    );
                  })}
                  {viewJokerRoundFallback === row.round && (
                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-[#FFFBEB] text-[#92400E] text-[10px] font-extrabold">
                      <Star className="w-2.5 h-2.5 fill-current" /> Joker
                    </span>
                  )}
                </div>
                {row.hotCount !== null && (
                  <span
                    className={`px-2 py-0.5 rounded-lg text-[11px] font-extrabold shrink-0 ${
                      row.hotCount === 0
                        ? 'bg-[#475569] text-white'
                        : 'bg-[#B45309] text-white'
                    }`}
                  >
                    {row.hotCount} Hot
                  </span>
                )}
              </div>
            ))}
          </div>
        </CollapsiblePanel>
      )}
    </div>
  );
};

export default MasterWordCompanion;
