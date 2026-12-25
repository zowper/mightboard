import React, { useEffect, useRef, useState } from 'react';
import {
  Dices,
  Shuffle,
  Check,
  X,
  RotateCcw,
  Trophy,
  Sparkles,
  ListChecks,
  ChevronLeft,
  ChevronRight,
  Play,
  Pause,
  Timer as TimerIcon,
  BellRing,
  Radio,
  Send,
  ArrowRight,
  Info,
  Minus,
  Plus,
  BookmarkCheck,
  ShieldCheck,
} from 'lucide-react';
import type { GameCompanionProps } from '../../types/game';
import { formatTimerClock } from '../../components/TimerWidget';
import { useLeaderboard } from '../../context/LeaderboardContext';
import { useGameSync } from '../../hooks/useGameSync';
import {
  SCATTERGORIES_DIE_LETTERS,
  SCATTERGORIES_LISTS,
} from '../data/scattergories';
import { getMarkerColor } from '../../utils/colors';
import { playBuzzer, playChime, playClick, playTick } from '../../utils/audio';

type RoundSlot = 1 | 2 | 3 | 'TB';
type ScattergoriesPlayMode = 'classic' | 'coop';
type CoopRowStatus = 'idle' | 'clean' | 'duplicate' | 'skipped';

interface CoopCategoryRow {
  status: CoopRowStatus;
  uniqueCount: number;
}

interface CoopRoundSummary {
  round: 1 | 2 | 3;
  letter: string;
  cleanCategories: number;
  uniqueAnswers: number;
  duplicates: number;
  skipped: number;
}

function createInitialCoopRows(): CoopCategoryRow[] {
  return Array.from({ length: 12 }, () => ({ status: 'idle', uniqueCount: 1 }));
}

function getScattergoriesCoopRank(
  totalClean: number,
  perfectSweeps: number
): { title: string; subtitle: string } {
  if (totalClean >= 36) {
    return {
      title: 'Flawless Zero-Duplicate Legends!',
      subtitle: '36/36 categories swept clean across all 3 rounds — pure divergent genius!',
    };
  }
  if (totalClean >= 30 || perfectSweeps >= 2) {
    return {
      title: 'Divergent Masterminds!',
      subtitle: 'Outrageous creativity and almost zero collisions across the whole table!',
    };
  }
  if (totalClean >= 24) {
    return {
      title: 'Original Thinkers!',
      subtitle: 'Strong variety and nimble dodging — well clear of the duplicate trap!',
    };
  }
  if (totalClean >= 18) {
    return {
      title: 'Collision Dodgers',
      subtitle: 'Good brainstorm — zig when your friends zag to push past 24/36!',
    };
  }
  return {
    title: 'Great Minds Collide!',
    subtitle: 'Too many shared wavelengths this time — get wilder on the next 3 rounds!',
  };
}

interface SyncedRoundClock {
  running: boolean;
  endAtMs: number | null;
  remainingSeconds: number;
  totalSeconds: number;
  finished: boolean;
  syncedAtMs: number;
}

interface ScattergoriesPublicState {
  playMode: ScattergoriesPlayMode;
  currentLetter: string;
  rolling: boolean;
  usedLetters: string[];
  listIndex: number;
  listId: number;
  listTitle: string;
  categories: string[];
  roundNumber: RoundSlot;
  timer: SyncedRoundClock;
  coopRows: CoopCategoryRow[];
  coopRoundHistory: Partial<Record<1 | 2 | 3, CoopRoundSummary>>;
}

function pickRandomDieLetter(): string {
  return SCATTERGORIES_DIE_LETTERS[Math.floor(Math.random() * SCATTERGORIES_DIE_LETTERS.length)];
}

function ScattergoriesClockCard({
  totalSeconds,
  remainingSeconds,
  running,
  finished,
  label,
  canControl,
  onStart,
  onPause,
  onReset,
}: {
  totalSeconds: number;
  remainingSeconds: number;
  running: boolean;
  finished: boolean;
  label: string;
  canControl: boolean;
  onStart?: () => void;
  onPause?: () => void;
  onReset?: () => void;
}) {
  const progress = totalSeconds > 0 ? remainingSeconds / totalSeconds : 0;
  const isUrgent = remainingSeconds > 0 && remainingSeconds <= 10;
  const ringRadius = 80;
  const circumference = 2 * Math.PI * ringRadius;
  const dashOffset = circumference * (1 - Math.max(0, Math.min(1, progress)));

  const ringColor =
    finished || isUrgent
      ? '#E11D48'
      : remainingSeconds <= Math.min(30, totalSeconds * 0.25)
        ? '#D97706'
        : '#047857';

  return (
    <div className="cardstock-card rounded-2xl p-5 flex flex-col items-center">
      <div className="w-full flex items-center justify-between mb-3">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#525B6E]">
          <TimerIcon className="w-4 h-4 text-[#047857]" />
          {label}
        </span>
        {!canControl && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
            <Radio className="w-2.5 h-2.5" />
            Live Synced
          </span>
        )}
      </div>

      <div className="relative w-48 h-48 flex items-center justify-center">
        <svg className="w-full h-full -rotate-90" viewBox="0 0 192 192">
          <circle cx={96} cy={96} r={ringRadius} fill="none" stroke="#EDE7DC" strokeWidth={12} />
          <circle
            cx={96}
            cy={96}
            r={ringRadius}
            fill="none"
            stroke={ringColor}
            strokeWidth={12}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            className="transition-all duration-300 ease-linear"
          />
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span
            className={`font-display text-5xl font-bold tabular-nums tracking-tight ${
              finished || isUrgent ? 'text-[#BE123C]' : 'text-[#1F2430]'
            }`}
          >
            {formatTimerClock(remainingSeconds)}
          </span>
          <span className="mt-1 text-xs font-semibold uppercase tracking-wider text-[#525B6E]">
            {finished ? (
              <span className="inline-flex items-center gap-1 text-[#BE123C]">
                <BellRing className="w-3.5 h-3.5" /> Markers Down!
              </span>
            ) : running ? (
              'Brainstorming!'
            ) : remainingSeconds === totalSeconds ? (
              'Ready'
            ) : (
              'Paused'
            )}
          </span>
        </div>
      </div>

      {canControl && (
        <div className="mt-4 flex items-center gap-2.5 w-full justify-center">
          {!running ? (
            <button
              type="button"
              onClick={onStart}
              className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl font-bold text-sm text-white bg-[#047857] hover:bg-[#065F46] shadow-sm transition min-w-[138px]"
            >
              <Play className="w-4 h-4 fill-current" />
              {finished ? 'Restart' : remainingSeconds < totalSeconds ? 'Resume' : 'Start Timer'}
            </button>
          ) : (
            <button
              type="button"
              onClick={onPause}
              className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl font-bold text-sm text-white bg-[#B45309] hover:bg-[#92400E] shadow-sm transition min-w-[138px]"
            >
              <Pause className="w-4 h-4 fill-current" />
              Pause
            </button>
          )}
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl font-semibold text-sm text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
          >
            <RotateCcw className="w-4 h-4" />
            Reset
          </button>
        </div>
      )}
    </div>
  );
}

const ScattergoriesCompanion: React.FC<GameCompanionProps> = ({
  game,
  players,
  awardPoints,
  openScorekeeper,
  soundEnabled,
}) => {
  const sync = useGameSync<ScattergoriesPublicState>(game.id);
  const { addEntry } = useLeaderboard();

  // Play Mode: Classic Competitive vs Co-op: Zero-Duplicate Sweep
  const [playMode, setPlayMode] = useState<ScattergoriesPlayMode>('classic');
  const [coopRows, setCoopRows] = useState<CoopCategoryRow[]>(createInitialCoopRows);
  const [coopRoundHistory, setCoopRoundHistory] = useState<
    Partial<Record<1 | 2 | 3, CoopRoundSummary>>
  >({});
  const [coopSavedToLeaderboard, setCoopSavedToLeaderboard] = useState(false);

  // Official 20-sided Letter Die State (random initial letter from exact 20-letter die)
  const [initialLetter] = useState<string>(pickRandomDieLetter);
  const [currentLetter, setCurrentLetter] = useState<string>(initialLetter);
  const [usedLetters, setUsedLetters] = useState<string[]>([initialLetter]);
  const [rolling, setRolling] = useState(false);
  const [avoidRepeats, setAvoidRepeats] = useState(true);
  const rollIntervalRef = useRef<number | null>(null);

  // 18 Category Lists State
  const [listIndex, setListIndex] = useState(0); // 0..17 (Lists 1..18)
  const [roundNumber, setRoundNumber] = useState<RoundSlot>(1);

  // Synchronized 3:00 / 2:30 / 2:00 Timer State (Host-authoritative)
  const [timerPresetSeconds, setTimerPresetSeconds] = useState<number>(180);
  const [timerRemaining, setTimerRemaining] = useState<number>(180);
  const [timerRunning, setTimerRunning] = useState<boolean>(false);
  const [timerFinished, setTimerFinished] = useState<boolean>(false);
  const [timerEndAtMs, setTimerEndAtMs] = useState<number | null>(null);
  const soundRef = useRef(soundEnabled);
  soundRef.current = soundEnabled;

  // Guest Lockstep Clock Display
  const [guestRemaining, setGuestRemaining] = useState<number>(180);
  const [guestFinished, setGuestFinished] = useState<boolean>(false);
  const guestLocalEndRef = useRef<number | null>(null);
  const lastGuestListRoundRef = useRef<string>('');
  const [guestLastSentScore, setGuestLastSentScore] = useState<number | null>(null);

  // Interactive Local Row Tally per Round (12 categories) — independent on every phone!
  // rowStatus: 'idle' | 'unique' | 'duplicate'
  const [rowStatus, setRowStatus] = useState<('idle' | 'unique' | 'duplicate')[]>(() =>
    Array(12).fill('idle')
  );
  // Multi-word alliteration bonus per row: 0, +1 (e.g. Ronald Reagan), or +2 (e.g. Hubert Horatio Humphrey)
  const [alliterationBonus, setAlliterationBonus] = useState<number[]>(() => Array(12).fill(0));
  const [selectedPlayerId, setSelectedPlayerId] = useState<string>(() => players[0]?.id ?? '');
  const [awardedBanner, setAwardedBanner] = useState<string | null>(null);
  const [showRulesHint, setShowRulesHint] = useState(false);

  // Session 3-Round Score Sheet (playerId -> { 1?: number, 2?: number, 3?: number, TB?: number })
  const [sessionScores, setSessionScores] = useState<
    Record<string, Partial<Record<RoundSlot, number>>>
  >({});

  useEffect(() => {
    if (players.length > 0 && !players.some((p) => p.id === selectedPlayerId)) {
      setSelectedPlayerId(players[0].id);
    }
  }, [players, selectedPlayerId]);

  useEffect(() => {
    return () => {
      if (rollIntervalRef.current !== null) {
        window.clearInterval(rollIntervalRef.current);
      }
    };
  }, []);

  // Host Timer Ticker
  useEffect(() => {
    if (!timerRunning || !timerEndAtMs) return;
    const id = window.setInterval(() => {
      const secs = Math.max(0, Math.ceil((timerEndAtMs - Date.now()) / 1000));
      setTimerRemaining((prev) => {
        if (secs !== prev) {
          if (secs === 0) playBuzzer(soundRef.current);
          else if (secs <= 5) playTick(true, soundRef.current);
          else if (secs <= 10) playTick(false, soundRef.current);
        }
        return secs;
      });
      if (secs <= 0) {
        setTimerRunning(false);
        setTimerFinished(true);
        setTimerEndAtMs(null);
      }
    }, 250);
    return () => window.clearInterval(id);
  }, [timerRunning, timerEndAtMs]);

  // Guest Lockstep Timer Sync
  useEffect(() => {
    if (!sync.isGuest) return;
    const t = sync.publicState?.timer;
    if (!t) return;
    if (t.running && t.endAtMs !== null) {
      const remMs = Math.max(0, t.endAtMs - t.syncedAtMs);
      guestLocalEndRef.current = Date.now() + remMs;
      setGuestRemaining(Math.ceil(remMs / 1000));
      setGuestFinished(false);
    } else {
      guestLocalEndRef.current = null;
      setGuestRemaining(t.remainingSeconds);
      setGuestFinished(t.finished);
    }
  }, [
    sync.isGuest,
    sync.publicState?.timer?.running,
    sync.publicState?.timer?.endAtMs,
    sync.publicState?.timer?.syncedAtMs,
    sync.publicState?.timer?.remainingSeconds,
    sync.publicState?.timer?.finished,
  ]);

  useEffect(() => {
    if (!sync.isGuest || !sync.publicState?.timer?.running) return;
    const id = window.setInterval(() => {
      const endAt = guestLocalEndRef.current;
      if (!endAt) return;
      const secs = Math.max(0, Math.ceil((endAt - Date.now()) / 1000));
      setGuestRemaining((prev) => {
        if (secs !== prev) {
          if (secs === 0) playBuzzer(soundRef.current);
          else if (secs <= 5) playTick(true, soundRef.current);
        }
        return secs;
      });
      if (secs <= 0) {
        setGuestFinished(true);
        guestLocalEndRef.current = null;
      }
    }, 250);
    return () => window.clearInterval(id);
  }, [sync.isGuest, sync.publicState?.timer?.running]);

  // Auto-reset Guest's personal checkboxes when Host switches List or Round or Letter
  useEffect(() => {
    if (!sync.isGuest || !sync.publicState) return;
    const sig = `${sync.publicState.listId}-${sync.publicState.roundNumber}-${sync.publicState.currentLetter}`;
    if (lastGuestListRoundRef.current && lastGuestListRoundRef.current !== sig) {
      setRowStatus(Array(12).fill('idle'));
      setAlliterationBonus(Array(12).fill(0));
      setGuestLastSentScore(null);
    }
    lastGuestListRoundRef.current = sig;
  }, [
    sync.isGuest,
    sync.publicState?.listId,
    sync.publicState?.roundNumber,
    sync.publicState?.currentLetter,
  ]);

  // Host receives optional Guest score submissions and adds directly to their Scorekeeper row!
  useEffect(() => {
    if (!sync.isHost) return;
    sync.onAction((from, type, payload) => {
      if (type === 'submit-score') {
        const score = Number((payload as { score?: number })?.score ?? 0);
        if (score <= 0) return;
        const matched = players.find(
          (p) => p.id === from.id || p.name.toLowerCase() === from.name.toLowerCase()
        );
        if (matched) {
          awardPoints(matched.id, score, `Scattergories R${roundNumber} (Letter ${currentLetter})`);
          setSessionScores((prev) => ({
            ...prev,
            [matched.id]: { ...(prev[matched.id] ?? {}), [roundNumber]: score },
          }));
          setAwardedBanner(
            `${from.name} submitted +${score} pts for Round ${roundNumber} (Letter ${currentLetter})!`
          );
          playChime(soundRef.current);
        } else {
          setAwardedBanner(
            `${from.name} tallied ${score} pts for Round ${roundNumber} (add them in Scorekeeper to record).`
          );
          playClick(soundRef.current);
        }
      }
    });
  }, [sync, players, awardPoints, roundNumber, currentLetter]);

  const currentList = SCATTERGORIES_LISTS[listIndex];

  // Host publishes live public state (Letter, List # + all 12 Categories, Used Letters, Round #, Synced Timer, Co-op state)
  useEffect(() => {
    if (!sync.isLiveRoom || !sync.isHost) return;
    sync.publishState({
      playMode,
      currentLetter,
      rolling,
      usedLetters,
      listIndex,
      listId: currentList.id,
      listTitle: currentList.title,
      categories: [...currentList.items],
      roundNumber,
      timer: {
        running: timerRunning,
        endAtMs: timerEndAtMs,
        remainingSeconds: timerRemaining,
        totalSeconds: timerPresetSeconds,
        finished: timerFinished,
        syncedAtMs: Date.now(),
      },
      coopRows,
      coopRoundHistory,
    });
  }, [
    sync.isLiveRoom,
    sync.isHost,
    sync.publishState,
    playMode,
    currentLetter,
    rolling,
    usedLetters,
    listIndex,
    currentList,
    roundNumber,
    timerRunning,
    timerEndAtMs,
    timerRemaining,
    timerPresetSeconds,
    timerFinished,
    coopRows,
    coopRoundHistory,
  ]);

  const startTimer = () => {
    const startFrom = timerRemaining <= 0 ? timerPresetSeconds : timerRemaining;
    setTimerFinished(false);
    setTimerRemaining(startFrom);
    setTimerEndAtMs(Date.now() + startFrom * 1000);
    setTimerRunning(true);
    playChime(soundEnabled);
  };

  const pauseTimer = () => {
    if (timerEndAtMs) {
      setTimerRemaining(Math.max(0, Math.ceil((timerEndAtMs - Date.now()) / 1000)));
    }
    setTimerRunning(false);
    setTimerEndAtMs(null);
  };

  const resetTimer = (nextTotal?: number) => {
    const dur = nextTotal ?? timerPresetSeconds;
    setTimerRunning(false);
    setTimerFinished(false);
    setTimerEndAtMs(null);
    setTimerPresetSeconds(dur);
    setTimerRemaining(dur);
  };

  const rollLetterDie = () => {
    if (rolling) return;
    setRolling(true);
    setAwardedBanner(null);

    const available = avoidRepeats
      ? SCATTERGORIES_DIE_LETTERS.filter((l) => !usedLetters.includes(l))
      : [...SCATTERGORIES_DIE_LETTERS];

    const pool = available.length > 0 ? available : [...SCATTERGORIES_DIE_LETTERS];
    const finalLetter = pool[Math.floor(Math.random() * pool.length)];

    let steps = 0;
    rollIntervalRef.current = window.setInterval(() => {
      steps += 1;
      const preview =
        SCATTERGORIES_DIE_LETTERS[Math.floor(Math.random() * SCATTERGORIES_DIE_LETTERS.length)];
      setCurrentLetter(preview);
      playTick(steps >= 10, soundEnabled);

      if (steps >= 12) {
        if (rollIntervalRef.current !== null) {
          window.clearInterval(rollIntervalRef.current);
          rollIntervalRef.current = null;
        }
        setCurrentLetter(finalLetter);
        setRolling(false);
        setUsedLetters((prev) =>
          available.length === 0
            ? [finalLetter]
            : prev.includes(finalLetter)
              ? prev
              : [...prev, finalLetter]
        );
        playChime(soundEnabled);
      }
    }, 65);
  };

  const resetLetterHistory = () => {
    setUsedLetters([currentLetter]);
    playClick(soundEnabled);
  };

  const clearChecklist = () => {
    setRowStatus(Array(12).fill('idle'));
    setAlliterationBonus(Array(12).fill(0));
    setCoopRows(createInitialCoopRows());
    setAwardedBanner(null);
    setGuestLastSentScore(null);
    playClick(soundEnabled);
  };

  const coopCleanCount = coopRows.filter((r) => r.status === 'clean').length;
  const coopUniqueTotal = coopRows.reduce(
    (sum, r) => (r.status === 'clean' ? sum + r.uniqueCount : sum),
    0
  );
  const coopDupCount = coopRows.filter((r) => r.status === 'duplicate').length;
  const coopSkipCount = coopRows.filter((r) => r.status === 'skipped').length;
  const coopHasAnyMarked = coopRows.some((r) => r.status !== 'idle');

  const setCoopRowStatus = (idx: number, nextStatus: CoopRowStatus) => {
    setCoopRows((prev) =>
      prev.map((row, i) => {
        if (i !== idx) return row;
        const resolved = row.status === nextStatus ? 'idle' : nextStatus;
        return {
          status: resolved,
          uniqueCount: resolved === 'clean' ? Math.max(1, row.uniqueCount) : row.uniqueCount,
        };
      })
    );
    playClick(soundEnabled);
  };

  const adjustCoopRowCount = (idx: number, delta: number) => {
    setCoopRows((prev) =>
      prev.map((row, i) => {
        if (i !== idx) return row;
        const nextCount = Math.max(1, Math.min(12, row.uniqueCount + delta));
        return { status: 'clean', uniqueCount: nextCount };
      })
    );
    playClick(soundEnabled);
  };

  const lockCurrentCoopRound = (advanceAfter = false) => {
    const slot: 1 | 2 | 3 = roundNumber === 1 || roundNumber === 2 || roundNumber === 3 ? roundNumber : 3;
    const summary: CoopRoundSummary = {
      round: slot,
      letter: currentLetter,
      cleanCategories: coopCleanCount,
      uniqueAnswers: coopUniqueTotal,
      duplicates: coopDupCount,
      skipped: coopSkipCount,
    };
    setCoopRoundHistory((prev) => ({ ...prev, [slot]: summary }));
    setCoopSavedToLeaderboard(false);
    playChime(soundEnabled);

    if (advanceAfter && slot < 3) {
      const nextSlot = (slot + 1) as 2 | 3;
      setRoundNumber(nextSlot);
      resetTimer();
      setCoopRows(createInitialCoopRows());
      rollLetterDie();
    }
  };

  const pickRandomList = () => {
    let next = Math.floor(Math.random() * SCATTERGORIES_LISTS.length);
    if (next === listIndex && SCATTERGORIES_LISTS.length > 1) {
      next = (next + 1) % SCATTERGORIES_LISTS.length;
    }
    setListIndex(next);
    clearChecklist();
  };

  const advanceNextRoundSameList = () => {
    if (playMode === 'coop') {
      if (coopHasAnyMarked && (roundNumber === 1 || roundNumber === 2 || roundNumber === 3)) {
        const slot = roundNumber;
        setCoopRoundHistory((prev) => ({
          ...prev,
          [slot]: {
            round: slot,
            letter: currentLetter,
            cleanCategories: coopCleanCount,
            uniqueAnswers: coopUniqueTotal,
            duplicates: coopDupCount,
            skipped: coopSkipCount,
          },
        }));
      }
      if (roundNumber === 1 || roundNumber === 2) {
        setRoundNumber((roundNumber + 1) as 2 | 3);
        resetTimer();
        clearChecklist();
        rollLetterDie();
      }
      return;
    }
    const nextRound: RoundSlot =
      roundNumber === 1 ? 2 : roundNumber === 2 ? 3 : 'TB';
    setRoundNumber(nextRound);
    resetTimer();
    clearChecklist();
    rollLetterDie();
  };

  const startFreshThreeRoundGame = () => {
    setRoundNumber(1);
    setSessionScores({});
    setCoopRoundHistory({});
    setCoopSavedToLeaderboard(false);
    const freshLetter = pickRandomDieLetter();
    setCurrentLetter(freshLetter);
    setUsedLetters([freshLetter]);
    const nextList = (listIndex + 1) % SCATTERGORIES_LISTS.length;
    setListIndex(nextList);
    resetTimer();
    clearChecklist();
    playChime(soundEnabled);
  };

  const coopLoggedRounds = ([1, 2, 3] as const)
    .map((r) => coopRoundHistory[r])
    .filter((entry): entry is CoopRoundSummary => Boolean(entry));
  const coopAllThreeComplete = coopLoggedRounds.length === 3;
  const coopTotalClean3R = coopLoggedRounds.reduce((sum, r) => sum + r.cleanCategories, 0);
  const coopTotalUnique3R = coopLoggedRounds.reduce((sum, r) => sum + r.uniqueAnswers, 0);
  const coopPerfectSweeps = coopLoggedRounds.filter((r) => r.cleanCategories === 12).length;
  const coopRank = getScattergoriesCoopRank(coopTotalClean3R, coopPerfectSweeps);

  const handleSaveCoopToLeaderboard = () => {
    if (coopSavedToLeaderboard || !coopAllThreeComplete) return;
    const roster =
      players.length > 0
        ? players.map((p) => ({
            name: p.name,
            score: coopTotalUnique3R,
            isWinner: true,
          }))
        : [{ name: 'Zero-Duplicate Crew', score: coopTotalUnique3R, isWinner: true }];
    addEntry({
      gameId: game.id,
      date: new Date().toISOString().slice(0, 10),
      players: roster,
      teamOrGroupScore: coopTotalUnique3R,
      details: {
        mode: 'Co-op: Zero-Duplicate Sweep',
        cleanCategories: coopTotalClean3R,
        uniqueAnswers: coopTotalUnique3R,
        perfectSweeps: coopPerfectSweeps,
        rank: coopRank.title,
      },
      comment: `Co-op Zero-Duplicate Sweep (3 rds): ${coopTotalClean3R}/36 clean categories, ${coopTotalUnique3R} unique team answers (${coopPerfectSweeps} Perfect Sweeps) — ${coopRank.title}!`,
    });
    setCoopSavedToLeaderboard(true);
    playChime(soundEnabled);
  };

  const toggleRowUnique = (idx: number) => {
    const willBeUnique = rowStatus[idx] !== 'unique';
    const nextStatus = [...rowStatus];
    nextStatus[idx] = willBeUnique ? 'unique' : 'idle';
    setRowStatus(nextStatus);
    if (!willBeUnique && alliterationBonus[idx] !== 0) {
      const nextBonus = [...alliterationBonus];
      nextBonus[idx] = 0;
      setAlliterationBonus(nextBonus);
    }
    playClick(soundEnabled);
  };

  const toggleRowDuplicate = (idx: number) => {
    const willBeDup = rowStatus[idx] !== 'duplicate';
    const nextStatus = [...rowStatus];
    nextStatus[idx] = willBeDup ? 'duplicate' : 'idle';
    setRowStatus(nextStatus);
    if (willBeDup && alliterationBonus[idx] !== 0) {
      const nextBonus = [...alliterationBonus];
      nextBonus[idx] = 0;
      setAlliterationBonus(nextBonus);
    }
    playClick(soundEnabled);
  };

  const cycleAlliteration = (idx: number) => {
    const nextVal = (alliterationBonus[idx] + 1) % 3; // 0 -> +1 -> +2 -> 0
    const nextBonus = [...alliterationBonus];
    nextBonus[idx] = nextVal;
    setAlliterationBonus(nextBonus);
    if (nextVal > 0 && rowStatus[idx] !== 'unique') {
      const nextStatus = [...rowStatus];
      nextStatus[idx] = 'unique';
      setRowStatus(nextStatus);
    }
    playClick(soundEnabled);
  };

  const uniqueCount = rowStatus.filter((s) => s === 'unique').length;
  const dupCount = rowStatus.filter((s) => s === 'duplicate').length;
  const bonusCount = alliterationBonus.reduce((sum, n) => sum + n, 0);
  const totalRoundScore = uniqueCount + bonusCount;

  const handleAwardRoundScore = () => {
    if (!selectedPlayerId || totalRoundScore <= 0) return;
    const player = players.find((p) => p.id === selectedPlayerId);
    awardPoints(
      selectedPlayerId,
      totalRoundScore,
      `Scattergories R${roundNumber} (Letter ${currentLetter})`
    );
    setSessionScores((prev) => ({
      ...prev,
      [selectedPlayerId]: { ...(prev[selectedPlayerId] ?? {}), [roundNumber]: totalRoundScore },
    }));
    setAwardedBanner(
      `Awarded +${totalRoundScore} pts to ${player?.name ?? 'Player'} for Round ${roundNumber} (Letter ${currentLetter})!`
    );
    playChime(soundEnabled);
  };

  const selectTimerDuration = (seconds: number) => {
    resetTimer(seconds);
    playClick(soundEnabled);
  };

  const roundLabel = (r: RoundSlot) => (r === 'TB' ? 'Sudden Death TB' : `Round ${r} of 3`);

  // Detect 3-round leader / tie for session summary
  const sessionStandings = players
    .map((p) => {
      const rec = sessionScores[p.id] ?? {};
      const total = (rec[1] ?? 0) + (rec[2] ?? 0) + (rec[3] ?? 0) + (rec.TB ?? 0);
      return { player: p, rec, total };
    })
    .filter((entry) => entry.total > 0)
    .sort((a, b) => b.total - a.total);

  const hasThreeRoundTie =
    roundNumber === 3 &&
    sessionStandings.length >= 2 &&
    sessionStandings[0].total > 0 &&
    sessionStandings[0].total === sessionStandings[1].total;

  // ============================================================================
  // GUEST FLAGSHIP SIMULTANEOUS VIEW
  // ============================================================================
  if (sync.isGuest) {
    const pub = sync.publicState;
    if (!pub) {
      return (
        <div className="cardstock-card rounded-2xl p-8 text-center space-y-2">
          <Radio className="w-8 h-8 text-[#047857] mx-auto animate-pulse" />
          <h3 className="font-display text-xl font-bold text-[#1F2430]">
            Connected to Room {sync.roomCode}
          </h3>
          <p className="text-sm text-[#525B6E]">
            Waiting for Host to roll the Scattergories Letter Die…
          </p>
        </div>
      );
    }

    const pubPlayMode: ScattergoriesPlayMode = pub.playMode ?? 'classic';
    const pubCoopRows = pub.coopRows ?? createInitialCoopRows();
    const pubCoopHistory = pub.coopRoundHistory ?? {};
    const pubCoopClean = pubCoopRows.filter((r) => r.status === 'clean').length;
    const pubCoopUnique = pubCoopRows.reduce(
      (sum, r) => (r.status === 'clean' ? sum + r.uniqueCount : sum),
      0
    );
    const pubCoopDups = pubCoopRows.filter((r) => r.status === 'duplicate').length;
    const pubCoopLogged = ([1, 2, 3] as const)
      .map((r) => pubCoopHistory[r])
      .filter((entry): entry is CoopRoundSummary => Boolean(entry));
    const pubCoopAllThree = pubCoopLogged.length === 3;
    const pubCoopClean3R = pubCoopLogged.reduce((s, r) => s + r.cleanCategories, 0);
    const pubCoopUnique3R = pubCoopLogged.reduce((s, r) => s + r.uniqueAnswers, 0);
    const pubCoopSweeps = pubCoopLogged.filter((r) => r.cleanCategories === 12).length;
    const pubCoopRank = getScattergoriesCoopRank(pubCoopClean3R, pubCoopSweeps);

    return (
      <div className="space-y-5">
        {/* Guest 3-Round Co-op Rank Banner */}
        {pubPlayMode === 'coop' && pubCoopAllThree && (
          <div className="rounded-2xl border-2 border-[#047857] bg-[#ECFDF5] p-5 text-center shadow-sm">
            <div className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#065F46] mb-1">
              <Trophy className="w-4 h-4" />
              3-Round Co-op Sweep Complete • {pubCoopClean3R}/36 Clean Categories
            </div>
            <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1F2430]">
              {pubCoopRank.title}
            </h3>
            <p className="text-sm text-[#525B6E] mt-1">{pubCoopRank.subtitle}</p>
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-xs font-bold">
              <span className="px-3 py-1 rounded-full bg-white text-[#065F46] border border-[#A7F3D0]">
                {pubCoopUnique3R} Unique Team Answers
              </span>
              {pubCoopSweeps > 0 && (
                <span className="px-3 py-1 rounded-full bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]">
                  🏆 {pubCoopSweeps}× 12/12 Perfect Sweep!
                </span>
              )}
            </div>
          </div>
        )}

        {/* HUGE Synced Letter Die (WCAG AA #047857) + Used Letters Strip */}
        <div className="cardstock-card rounded-2xl p-5 sm:p-6">
          <div className="flex flex-col md:flex-row items-center justify-between gap-5">
            <div className="flex items-center gap-5">
              <div
                className={`w-28 h-28 sm:w-32 sm:h-32 rounded-3xl flex flex-col items-center justify-center shadow-md border-4 border-[#065F46] bg-[#047857] text-white shrink-0 ${
                  pub.rolling ? 'animate-wobble' : ''
                }`}
              >
                <span className="text-[10px] font-extrabold uppercase tracking-widest text-emerald-50">
                  Key Letter
                </span>
                <span className="font-display text-6xl sm:text-7xl font-extrabold leading-none mt-0.5 text-white">
                  {pub.currentLetter}
                </span>
              </div>

              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
                    <Radio className="w-3 h-3" />
                    Live Table • {roundLabel(pub.roundNumber)}
                  </span>
                  {pubPlayMode === 'coop' && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#047857] text-white">
                      Co-op: Zero-Duplicate Sweep
                    </span>
                  )}
                </div>
                <h2 className="font-display text-xl font-bold text-[#1F2430]">{pub.listTitle}</h2>
                <p className="text-xs text-[#525B6E] max-w-md">
                  {pubPlayMode === 'coop' ? (
                    <>
                      Think <strong>differently</strong> from everyone else! Write unique answers
                      starting with <strong>{pub.currentLetter}</strong> to sweep all 12 categories
                      with zero duplicates!
                    </>
                  ) : (
                    <>
                      Write answers starting with <strong>{pub.currentLetter}</strong> on your
                      whiteboard, then tap unique rows or cross off duplicates below!
                    </>
                  )}
                </p>
              </div>
            </div>

            <div className="w-full md:w-64 rounded-2xl bg-[#FAF7F2] border border-[#E5DFD3] p-3.5">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E]">
                  Used Letters ({pub.usedLetters.length}/20)
                </span>
                <button
                  type="button"
                  onClick={openScorekeeper}
                  className="text-[11px] font-bold text-[#1D4ED8] hover:underline"
                >
                  Standings
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {pub.usedLetters.map((letter) => (
                  <span
                    key={letter}
                    className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-extrabold border ${
                      letter === pub.currentLetter
                        ? 'bg-[#047857] text-white border-[#047857]'
                        : 'bg-white text-[#1F2430] border-[#D3C9B8]'
                    }`}
                  >
                    {letter}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Split: Left = 1–12 Categories | Right = Lockstep Timer & Personal/Co-op Score */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 cardstock-card rounded-2xl p-5 sm:p-6">
            {pubPlayMode === 'coop' ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3 pb-3 border-b border-[#E5DFD3]">
                  <p className="text-xs font-extrabold uppercase tracking-wider text-[#525B6E] flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-[#047857]" />
                    Team Zero-Duplicate Board — Letter{' '}
                    <span className="px-1.5 py-0.5 rounded bg-[#ECFDF5] text-[#065F46] font-extrabold">
                      {pub.currentLetter}
                    </span>
                  </p>
                  <span className="text-xs font-extrabold text-[#047857] tabular-nums">
                    {pubCoopClean}/12 Clean • {pubCoopUnique} Unique
                  </span>
                </div>

                <div className="space-y-2">
                  {pub.categories.map((item, idx) => {
                    const row = pubCoopRows[idx] ?? { status: 'idle', uniqueCount: 1 };
                    const isClean = row.status === 'clean';
                    const isDup = row.status === 'duplicate';
                    const isSkip = row.status === 'skipped';
                    return (
                      <div
                        key={`${pub.listId}-${idx}`}
                        className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border-2 transition ${
                          isClean
                            ? 'bg-[#ECFDF5] border-[#047857]'
                            : isDup
                              ? 'bg-[#FFF1F2] border-[#FECDD3]'
                              : isSkip
                                ? 'bg-[#FAF7F2] border-[#D3C9B8]'
                                : 'bg-white border-[#E5DFD3]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-extrabold shrink-0 border ${
                              isClean
                                ? 'bg-[#047857] text-white border-[#047857]'
                                : isDup
                                  ? 'bg-[#BE123C] text-white border-[#BE123C]'
                                  : isSkip
                                    ? 'bg-[#525B6E] text-white border-[#525B6E]'
                                    : 'bg-[#FAF7F2] text-[#1F2430] border-[#D3C9B8]'
                            }`}
                          >
                            {isClean ? <Check className="w-4 h-4" /> : isDup ? <X className="w-4 h-4" /> : idx + 1}
                          </span>
                          <span
                            className={`font-display text-sm sm:text-base font-bold leading-snug ${
                              isDup
                                ? 'line-through text-[#9F1239]'
                                : isSkip
                                  ? 'text-[#525B6E]'
                                  : 'text-[#1F2430]'
                            }`}
                          >
                            {item}
                          </span>
                        </div>
                        <span
                          className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-extrabold ${
                            isClean
                              ? 'bg-[#047857] text-white'
                              : isDup
                                ? 'bg-[#BE123C] text-white'
                                : isSkip
                                  ? 'bg-[#525B6E] text-white'
                                  : 'bg-[#FAF7F2] text-[#525B6E] border border-[#E5DFD3]'
                          }`}
                        >
                          {isClean
                            ? `✓ ${row.uniqueCount} Unique`
                            : isDup
                              ? '✗ Duplicate (0)'
                              : isSkip
                                ? 'Skipped (0)'
                                : 'Pending'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3 pb-3 border-b border-[#E5DFD3]">
                  <p className="text-xs font-extrabold uppercase tracking-wider text-[#525B6E] flex items-center gap-1.5">
                    <ListChecks className="w-4 h-4 text-[#047857]" />
                    Your Personal Tally — Letter{' '}
                    <span className="px-1.5 py-0.5 rounded bg-[#ECFDF5] text-[#065F46] font-extrabold">
                      {pub.currentLetter}
                    </span>
                  </p>
                  <button
                    type="button"
                    onClick={clearChecklist}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-white text-[#1F2430] border border-[#D3C9B8] hover:bg-[#F5EFE6]"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Reset My Ticks
                  </button>
                </div>

                <div className="space-y-2">
                  {pub.categories.map((item, idx) => {
                    const status = rowStatus[idx];
                    const isUnique = status === 'unique';
                    const isDup = status === 'duplicate';
                    const bonus = alliterationBonus[idx];
                    return (
                      <div
                        key={`${pub.listId}-${idx}`}
                        className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border-2 transition ${
                          isUnique
                            ? 'bg-[#ECFDF5] border-[#047857]'
                            : isDup
                              ? 'bg-[#FFF1F2] border-[#FECDD3]'
                              : 'bg-white border-[#E5DFD3] hover:bg-[#FAF7F2]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => toggleRowUnique(idx)}
                          className="flex items-center gap-2.5 flex-1 text-left min-w-0"
                        >
                          <span
                            className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-extrabold shrink-0 border ${
                              isUnique
                                ? 'bg-[#047857] text-white border-[#047857]'
                                : isDup
                                  ? 'bg-[#BE123C] text-white border-[#BE123C]'
                                  : 'bg-[#FAF7F2] text-[#1F2430] border-[#D3C9B8]'
                            }`}
                          >
                            {isUnique ? (
                              <Check className="w-4 h-4" />
                            ) : isDup ? (
                              <X className="w-4 h-4" />
                            ) : (
                              idx + 1
                            )}
                          </span>
                          <span
                            className={`font-display text-sm sm:text-base font-bold leading-snug ${
                              isDup ? 'line-through text-[#9F1239]' : 'text-[#1F2430]'
                            }`}
                          >
                            {item}
                          </span>
                        </button>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => toggleRowDuplicate(idx)}
                            title="Cross off duplicate answer"
                            className={`px-2 py-1 rounded-lg text-[11px] font-extrabold border transition ${
                              isDup
                                ? 'bg-[#BE123C] text-white border-[#9F1239]'
                                : 'bg-[#FAF7F2] text-[#525B6E] border-[#E5DFD3] hover:bg-white'
                            }`}
                          >
                            ✗ Dup
                          </button>
                          <button
                            type="button"
                            onClick={() => cycleAlliteration(idx)}
                            title="Tap to cycle Alliteration Bonus (+1 / +2)"
                            className={`px-2 py-1 rounded-lg text-[11px] font-extrabold border transition ${
                              bonus > 0
                                ? 'bg-[#B45309] text-white border-[#92400E]'
                                : 'bg-[#FAF7F2] text-[#525B6E] border-[#E5DFD3] hover:bg-white'
                            }`}
                          >
                            <span className="inline-flex items-center gap-0.5">
                              <Sparkles className="w-3 h-3" />+{bonus > 0 ? bonus : 1}
                            </span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>

          <div className="lg:col-span-5 space-y-5">
            <ScattergoriesClockCard
              totalSeconds={pub.timer.totalSeconds}
              remainingSeconds={guestRemaining}
              running={pub.timer.running}
              finished={guestFinished}
              label={`${roundLabel(pub.roundNumber)} Clock`}
              canControl={false}
            />

            {pubPlayMode === 'coop' ? (
              <div className="cardstock-card rounded-2xl p-5 space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-lg font-bold text-[#1F2430]">
                    Co-op Sweep Tally
                  </h3>
                  {pubCoopClean === 12 && (
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]">
                      🏆 12/12 Perfect Sweep!
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] p-2.5">
                    <div className="text-[11px] font-bold text-[#065F46]">Clean Cats</div>
                    <div className="font-display text-2xl font-extrabold text-[#047857] tabular-nums">
                      {pubCoopClean}/12
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#FAF7F2] border border-[#EDE7DC] p-2.5">
                    <div className="text-[11px] font-bold text-[#525B6E]">Unique Ans</div>
                    <div className="font-display text-2xl font-extrabold text-[#1F2430] tabular-nums">
                      {pubCoopUnique}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#FFF1F2] border border-[#FECDD3] p-2.5">
                    <div className="text-[11px] font-bold text-[#9F1239]">Dup Cancel</div>
                    <div className="font-display text-2xl font-extrabold text-[#BE123C] tabular-nums">
                      {pubCoopDups}
                    </div>
                  </div>
                </div>

                {pubCoopLogged.length > 0 && (
                  <div className="pt-2 border-t border-[#E5DFD3] space-y-1.5">
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E]">
                      3-Round Team Totals ({pubCoopClean3R}/36 Clean • {pubCoopUnique3R} Unique)
                    </span>
                    {pubCoopLogged.map((rec) => (
                      <div
                        key={rec.round}
                        className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#FAF7F2] border border-[#EDE7DC] text-xs"
                      >
                        <span className="font-bold text-[#1F2430]">
                          Round {rec.round} ({rec.letter})
                          {rec.cleanCategories === 12 ? ' 🏆' : ''}
                        </span>
                        <span className="font-extrabold text-[#047857] tabular-nums">
                          {rec.cleanCategories}/12 clean • {rec.uniqueAnswers} unique
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="cardstock-card rounded-2xl p-5 space-y-3.5">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-lg font-bold text-[#1F2430]">
                    My Round Score
                  </h3>
                  <button
                    type="button"
                    onClick={openScorekeeper}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#1D4ED8] hover:underline"
                  >
                    <Trophy className="w-3.5 h-3.5" />
                    Standings
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-xl bg-[#FAF7F2] border border-[#EDE7DC] p-2.5">
                    <div className="text-[11px] font-bold text-[#525B6E]">Unique</div>
                    <div className="font-display text-2xl font-extrabold text-[#1F2430] tabular-nums">
                      {uniqueCount}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#FFFBEB] border border-[#FDE68A] p-2.5">
                    <div className="text-[11px] font-bold text-[#92400E]">Allit. Bonus</div>
                    <div className="font-display text-2xl font-extrabold text-[#B45309] tabular-nums">
                      +{bonusCount}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] p-2.5">
                    <div className="text-[11px] font-bold text-[#065F46]">My Total</div>
                    <div className="font-display text-2xl font-extrabold text-[#047857] tabular-nums">
                      {totalRoundScore}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={totalRoundScore <= 0 || guestLastSentScore === totalRoundScore}
                  onClick={() => {
                    sync.sendAction('submit-score', { score: totalRoundScore });
                    setGuestLastSentScore(totalRoundScore);
                    playChime(soundEnabled);
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl text-sm font-bold text-white bg-[#047857] hover:bg-[#065F46] disabled:opacity-45 transition"
                >
                  <Send className="w-4 h-4" />
                  {guestLastSentScore === totalRoundScore
                    ? `Sent +${totalRoundScore} pts to Scorekeeper!`
                    : `Send My +${totalRoundScore} pts to Host`}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ============================================================================
  // SOLO & HOST VIEW
  // ============================================================================
  return (
    <div className="space-y-5">
      {/* Top Mode Toggle Strip */}
      <div className="cardstock-card rounded-2xl p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 bg-[#FAF7F2] p-1 rounded-xl border border-[#E5DFD3]">
            <button
              type="button"
              onClick={() => {
                setPlayMode('classic');
                playClick(soundEnabled);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition ${
                playMode === 'classic'
                  ? 'bg-[#047857] text-white shadow-sm'
                  : 'text-[#525B6E] hover:text-[#1F2430]'
              }`}
            >
              Classic Competitive
            </button>
            <button
              type="button"
              onClick={() => {
                setPlayMode('coop');
                if (roundNumber === 'TB') setRoundNumber(3);
                playClick(soundEnabled);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition ${
                playMode === 'coop'
                  ? 'bg-[#047857] text-white shadow-sm'
                  : 'text-[#525B6E] hover:text-[#1F2430]'
              }`}
            >
              Co-op: Zero-Duplicate Sweep
            </button>
          </div>

          {playMode === 'coop' ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-[#525B6E]">
                Think differently! Sweep 12/12 clean categories across 3 rounds
              </span>
              <button
                type="button"
                onClick={startFreshThreeRoundGame}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                New 3-Round Sweep
              </button>
            </div>
          ) : (
            <span className="text-xs font-semibold text-[#525B6E]">
              3 rounds • Same 12-item list • Unique answers score +1 pt
            </span>
          )}
        </div>

        {playMode === 'coop' && (
          <div className="mt-4 grid grid-cols-3 gap-2.5 text-center">
            <div className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] p-3">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#065F46]">
                3-Round Clean Cats
              </div>
              <div className="font-display text-2xl sm:text-3xl font-extrabold text-[#1F2430] tabular-nums">
                {coopTotalClean3R} / 36
              </div>
            </div>
            <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] p-3">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E]">
                Unique Team Answers
              </div>
              <div className="font-display text-2xl sm:text-3xl font-extrabold text-[#047857] tabular-nums">
                {coopTotalUnique3R}
              </div>
            </div>
            <div className="rounded-xl bg-[#FFFBEB] border border-[#FDE68A] p-3">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#92400E]">
                12/12 Sweeps
              </div>
              <div className="font-display text-2xl sm:text-3xl font-extrabold text-[#B45309] tabular-nums">
                {coopPerfectSweeps} / 3
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Co-op 3-Round Rank Banner */}
      {playMode === 'coop' && coopAllThreeComplete && (
        <div className="rounded-2xl border-2 border-[#047857] bg-[#ECFDF5] p-5 text-center shadow-sm">
          <div className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#065F46] mb-1">
            <Trophy className="w-4 h-4" />
            3-Round Zero-Duplicate Sweep Complete • {coopTotalClean3R}/36 Clean Categories
          </div>
          <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1F2430]">
            {coopRank.title}
          </h3>
          <p className="text-sm text-[#525B6E] mt-1">{coopRank.subtitle}</p>
          <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-xs font-bold">
            <span className="px-3 py-1 rounded-full bg-white text-[#065F46] border border-[#A7F3D0]">
              {coopTotalUnique3R} Unique Team Answers
            </span>
            {coopPerfectSweeps > 0 && (
              <span className="px-3 py-1 rounded-full bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]">
                🏆 {coopPerfectSweeps}× 12/12 Perfect Sweep!
              </span>
            )}
          </div>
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
              {coopSavedToLeaderboard ? 'Saved to Leaderboard' : 'Save Co-op Sweep to Leaderboard'}
            </button>
            <button
              type="button"
              onClick={startFreshThreeRoundGame}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] transition"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              New 3-Round Co-op Game
            </button>
          </div>
        </div>
      )}

      {/* Top Pinned Hero: Giant 20-Sided Official Letter Die (WCAG AA #047857) + Round & History */}
      <div className="cardstock-card rounded-2xl p-5 sm:p-6">
        <div className="flex flex-col md:flex-row items-center justify-between gap-5">
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={rollLetterDie}
              disabled={rolling}
              aria-label="Roll 20-sided Scattergories Letter Die"
              className={`relative w-28 h-28 sm:w-32 sm:h-32 rounded-3xl flex flex-col items-center justify-center shadow-md border-4 border-[#065F46] bg-[#047857] text-white transition hover:bg-[#065F46] active:scale-95 shrink-0 ${
                rolling ? 'animate-wobble' : ''
              }`}
            >
              <span className="text-[10px] font-extrabold uppercase tracking-widest text-emerald-50">
                Key Letter
              </span>
              <span className="font-display text-6xl sm:text-7xl font-extrabold leading-none mt-0.5 text-white">
                {currentLetter}
              </span>
            </button>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
                  Official 20-Letter Die
                </span>
                {sync.isLiveRoom && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-extrabold bg-[#EFF6FF] text-[#1E40AF] border border-[#BFDBFE]">
                    <Radio className="w-3 h-3" />
                    Live on {sync.members.length} phones
                  </span>
                )}
                <div className="inline-flex rounded-lg border border-[#D3C9B8] bg-[#FAF7F2] p-0.5">
                  {(playMode === 'coop'
                    ? ([1, 2, 3] as RoundSlot[])
                    : ([1, 2, 3, 'TB'] as RoundSlot[])
                  ).map((r) => (
                    <button
                      key={String(r)}
                      type="button"
                      onClick={() => {
                        setRoundNumber(r);
                        clearChecklist();
                      }}
                      className={`px-2.5 py-1 rounded-md text-xs font-bold transition ${
                        roundNumber === r
                          ? 'bg-[#047857] text-white'
                          : 'text-[#1F2430] hover:bg-white'
                      }`}
                    >
                      {r === 'TB' ? 'TB' : `R${r}`}
                    </button>
                  ))}
                </div>
              </div>

              <p className="text-xs text-[#525B6E] max-w-md">
                Excludes Q, U, V, X, Y, Z. Reuse the same 12-item List across all 3 rounds with 3
                different letters!
              </p>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={rollLetterDie}
                  disabled={rolling}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold text-white bg-[#047857] hover:bg-[#065F46] shadow-xs transition"
                >
                  <Dices className="w-4 h-4" />
                  {rolling ? 'Rolling…' : 'Roll 20-Sided Die'}
                </button>

                {roundNumber !== 'TB' && !(playMode === 'coop' && roundNumber === 3) && (
                  <button
                    type="button"
                    onClick={advanceNextRoundSameList}
                    disabled={rolling}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-bold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] shadow-xs transition"
                  >
                    <ArrowRight className="w-3.5 h-3.5" />
                    {roundNumber === 3 ? 'Tiebreaker Round' : `Next Round (R${Number(roundNumber) + 1})`}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setAvoidRepeats((v) => !v)}
                  className={`px-3 py-2.5 rounded-xl text-xs font-bold border transition ${
                    avoidRepeats
                      ? 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]'
                      : 'bg-white text-[#525B6E] border-[#D3C9B8]'
                  }`}
                >
                  {avoidRepeats ? '✓ No Repeat Letters' : 'Repeats Allowed'}
                </button>
              </div>
            </div>
          </div>

          <div className="w-full md:w-64 rounded-2xl bg-[#FAF7F2] border border-[#E5DFD3] p-3.5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E]">
                Used Letters ({usedLetters.length}/20)
              </span>
              <button
                type="button"
                onClick={resetLetterHistory}
                className="text-[11px] font-bold text-[#047857] hover:underline"
              >
                Clear
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {usedLetters.map((letter) => (
                <span
                  key={letter}
                  className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-extrabold border ${
                    letter === currentLetter
                      ? 'bg-[#047857] text-white border-[#047857]'
                      : 'bg-white text-[#1F2430] border-[#D3C9B8]'
                  }`}
                >
                  {letter}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Main Split: Left = 18 Category Lists + Interactive Checkboxes | Right = Synced 3m/2:30/2m Timer & Scorer */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 cardstock-card rounded-2xl p-5 sm:p-6 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4 pb-3 border-b border-[#E5DFD3]">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setListIndex(
                    (i) => (i - 1 + SCATTERGORIES_LISTS.length) % SCATTERGORIES_LISTS.length
                  );
                  clearChecklist();
                }}
                className="p-2 rounded-xl bg-white text-[#1F2430] border border-[#D3C9B8] hover:bg-[#F5EFE6]"
                aria-label="Previous list"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <select
                value={listIndex}
                onChange={(e) => {
                  setListIndex(Number(e.target.value));
                  clearChecklist();
                }}
                aria-label="Select Scattergories Category List"
                className="px-3 py-2 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-bold focus:outline-none focus:ring-2 focus:ring-[#047857]"
              >
                {SCATTERGORIES_LISTS.map((list, idx) => (
                  <option key={list.id} value={idx}>
                    {list.title}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => {
                  setListIndex((i) => (i + 1) % SCATTERGORIES_LISTS.length);
                  clearChecklist();
                }}
                className="p-2 rounded-xl bg-white text-[#1F2430] border border-[#D3C9B8] hover:bg-[#F5EFE6]"
                aria-label="Next list"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={pickRandomList}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-[#FAF7F2] text-[#1F2430] border border-[#D3C9B8] hover:bg-[#F5EFE6]"
              >
                <Shuffle className="w-3.5 h-3.5 text-[#047857]" />
                Random List
              </button>
              <button
                type="button"
                onClick={clearChecklist}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-bold bg-white text-[#1F2430] border border-[#D3C9B8] hover:bg-[#F5EFE6]"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Ticks
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 mb-3 px-1">
            {playMode === 'coop' ? (
              <>
                <p className="text-xs font-extrabold uppercase tracking-wider text-[#525B6E] flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-[#047857]" />
                  Co-op Sweep for{' '}
                  <span className="px-1.5 py-0.5 rounded bg-[#ECFDF5] text-[#065F46] font-extrabold">
                    {currentLetter}
                  </span>{' '}
                  — mark Clean Unique, Dup (0), or Skip (0)
                </p>
                <span className="text-xs font-extrabold text-[#047857] tabular-nums">
                  {coopCleanCount}/12 Clean • {coopUniqueTotal} Unique
                </span>
              </>
            ) : (
              <>
                <p className="text-xs font-extrabold uppercase tracking-wider text-[#525B6E] flex items-center gap-1.5">
                  <ListChecks className="w-4 h-4 text-[#047857]" />
                  Tap unique answers for{' '}
                  <span className="px-1.5 py-0.5 rounded bg-[#ECFDF5] text-[#065F46] font-extrabold">
                    {currentLetter}
                  </span>{' '}
                  (or cross off duplicates)
                </p>
                <span className="text-xs font-extrabold text-[#047857] tabular-nums">
                  {totalRoundScore} pts{dupCount > 0 ? ` • ${dupCount} dup` : ''}
                </span>
              </>
            )}
          </div>

          <div className="space-y-2 flex-1">
            {playMode === 'coop'
              ? currentList.items.map((item, idx) => {
                  const row = coopRows[idx] ?? { status: 'idle', uniqueCount: 1 };
                  const isClean = row.status === 'clean';
                  const isDup = row.status === 'duplicate';
                  const isSkip = row.status === 'skipped';
                  return (
                    <div
                      key={`${currentList.id}-${idx}`}
                      className={`flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 px-3 py-2.5 rounded-xl border-2 transition ${
                        isClean
                          ? 'bg-[#ECFDF5] border-[#047857]'
                          : isDup
                            ? 'bg-[#FFF1F2] border-[#FECDD3]'
                            : isSkip
                              ? 'bg-[#FAF7F2] border-[#D3C9B8]'
                              : 'bg-white border-[#E5DFD3] hover:bg-[#FAF7F2]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setCoopRowStatus(idx, 'clean')}
                        className="flex items-center gap-2.5 flex-1 text-left min-w-0"
                      >
                        <span
                          className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-extrabold shrink-0 border ${
                            isClean
                              ? 'bg-[#047857] text-white border-[#047857]'
                              : isDup
                                ? 'bg-[#BE123C] text-white border-[#BE123C]'
                                : isSkip
                                  ? 'bg-[#525B6E] text-white border-[#525B6E]'
                                  : 'bg-[#FAF7F2] text-[#1F2430] border-[#D3C9B8]'
                          }`}
                        >
                          {isClean ? (
                            <Check className="w-4 h-4" />
                          ) : isDup ? (
                            <X className="w-4 h-4" />
                          ) : (
                            idx + 1
                          )}
                        </span>
                        <span
                          className={`font-display text-sm sm:text-base font-bold leading-snug ${
                            isDup
                              ? 'line-through text-[#9F1239]'
                              : isSkip
                                ? 'text-[#525B6E]'
                                : 'text-[#1F2430]'
                          }`}
                        >
                          {item}
                        </span>
                      </button>

                      <div className="flex items-center gap-1 shrink-0">
                        {isClean ? (
                          <div className="inline-flex items-center gap-1 rounded-lg bg-white border border-[#047857] px-1 py-0.5">
                            <button
                              type="button"
                              onClick={() => adjustCoopRowCount(idx, -1)}
                              disabled={row.uniqueCount <= 1}
                              aria-label="Decrease unique team answers"
                              className="w-6 h-6 rounded-md bg-[#FAF7F2] text-[#1F2430] hover:bg-[#ECFDF5] disabled:opacity-35 flex items-center justify-center"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="text-xs font-extrabold text-[#065F46] tabular-nums min-w-[24px] text-center">
                              {row.uniqueCount}
                            </span>
                            <button
                              type="button"
                              onClick={() => adjustCoopRowCount(idx, 1)}
                              disabled={row.uniqueCount >= 12}
                              aria-label="Increase unique team answers"
                              className="w-6 h-6 rounded-md bg-[#047857] text-white hover:bg-[#065F46] disabled:opacity-35 flex items-center justify-center"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setCoopRowStatus(idx, 'clean')}
                            className="px-2 py-1 rounded-lg text-[11px] font-extrabold border bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0] hover:bg-[#D1FAE5] transition"
                          >
                            ✓ Clean
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setCoopRowStatus(idx, 'duplicate')}
                          title="Duplicate cancelled (0 pts)"
                          className={`px-2 py-1 rounded-lg text-[11px] font-extrabold border transition ${
                            isDup
                              ? 'bg-[#BE123C] text-white border-[#9F1239]'
                              : 'bg-[#FAF7F2] text-[#525B6E] border-[#E5DFD3] hover:bg-white'
                          }`}
                        >
                          ✗ Dup
                        </button>
                        <button
                          type="button"
                          onClick={() => setCoopRowStatus(idx, 'skipped')}
                          title="Skipped / blank (0 pts)"
                          className={`px-2 py-1 rounded-lg text-[11px] font-extrabold border transition ${
                            isSkip
                              ? 'bg-[#475569] text-white border-[#334155]'
                              : 'bg-[#FAF7F2] text-[#525B6E] border-[#E5DFD3] hover:bg-white'
                          }`}
                        >
                          Skip
                        </button>
                      </div>
                    </div>
                  );
                })
              : currentList.items.map((item, idx) => {
                  const status = rowStatus[idx];
                  const isUnique = status === 'unique';
                  const isDup = status === 'duplicate';
                  const bonus = alliterationBonus[idx];
                  return (
                    <div
                      key={`${currentList.id}-${idx}`}
                      className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border-2 transition ${
                        isUnique
                          ? 'bg-[#ECFDF5] border-[#047857]'
                          : isDup
                            ? 'bg-[#FFF1F2] border-[#FECDD3]'
                            : 'bg-white border-[#E5DFD3] hover:bg-[#FAF7F2]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => toggleRowUnique(idx)}
                        className="flex items-center gap-2.5 flex-1 text-left min-w-0"
                      >
                        <span
                          className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-extrabold shrink-0 border ${
                            isUnique
                              ? 'bg-[#047857] text-white border-[#047857]'
                              : isDup
                                ? 'bg-[#BE123C] text-white border-[#BE123C]'
                                : 'bg-[#FAF7F2] text-[#1F2430] border-[#D3C9B8]'
                          }`}
                        >
                          {isUnique ? (
                            <Check className="w-4 h-4" />
                          ) : isDup ? (
                            <X className="w-4 h-4" />
                          ) : (
                            idx + 1
                          )}
                        </span>
                        <span
                          className={`font-display text-sm sm:text-base font-bold leading-snug ${
                            isDup ? 'line-through text-[#9F1239]' : 'text-[#1F2430]'
                          }`}
                        >
                          {item}
                        </span>
                      </button>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => toggleRowDuplicate(idx)}
                          title="Cross off duplicate answer written by 2+ players"
                          className={`px-2 py-1 rounded-lg text-[11px] font-extrabold border transition ${
                            isDup
                              ? 'bg-[#BE123C] text-white border-[#9F1239]'
                              : 'bg-[#FAF7F2] text-[#525B6E] border-[#E5DFD3] hover:bg-white'
                          }`}
                        >
                          ✗ Dup
                        </button>
                        <button
                          type="button"
                          onClick={() => cycleAlliteration(idx)}
                          title="Alliteration Bonus: tap once for +1 (e.g. Ronald Reagan), twice for +2 (e.g. Hubert Horatio Humphrey)"
                          className={`px-2 py-1 rounded-lg text-[11px] font-extrabold border transition ${
                            bonus > 0
                              ? 'bg-[#B45309] text-white border-[#92400E]'
                              : 'bg-[#FAF7F2] text-[#525B6E] border-[#E5DFD3] hover:bg-white'
                          }`}
                        >
                          <span className="inline-flex items-center gap-0.5">
                            <Sparkles className="w-3 h-3" />
                            {bonus > 0 ? `+${bonus} Allit.` : '+Allit.'}
                          </span>
                        </button>
                      </div>
                    </div>
                  );
                })}
          </div>

          {/* Quick Acceptable Answers & Challenge Tie Rule Reference */}
          <div className="mt-4 pt-3 border-t border-[#E5DFD3]">
            <button
              type="button"
              onClick={() => setShowRulesHint((v) => !v)}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#047857] hover:underline"
            >
              <Info className="w-3.5 h-3.5" />
              {showRulesHint ? 'Hide Official Answer & Challenge Rules' : 'Official Answer & Challenge Rules'}
            </button>
            {showRulesHint && (
              <ul className="mt-2 space-y-1 text-xs text-[#525B6E] bg-[#FAF7F2] border border-[#E5DFD3] rounded-xl p-3 list-disc pl-6">
                <li>
                  Ignore leading <strong>&ldquo;A&rdquo;, &ldquo;An&rdquo;, &ldquo;The&rdquo;</strong>{' '}
                  (<em>The Pelican Brief</em> counts for <strong>P</strong>).
                </li>
                <li>
                  Proper names may use first OR last name (<em>George Bush</em> or{' '}
                  <em>Garfield, James</em> for <strong>G</strong>).
                </li>
                <li>No reusing the exact same answer for two categories in the same round.</li>
                <li>
                  <strong>Challenged answer:</strong> everyone votes thumbs-up/down (majority rules;{' '}
                  <strong>in a tie, the challenged player&apos;s vote does not count</strong>).
                </li>
              </ul>
            )}
          </div>
        </div>

        {/* RIGHT: Synchronized 3:00 / 2:30 / 2:00 Timer + Round Score Awarder + 3-Round Sheet */}
        <div className="lg:col-span-5 space-y-5">
          <div className="cardstock-card rounded-2xl p-4">
            <p className="text-xs font-extrabold uppercase tracking-wider text-[#525B6E] mb-2">
              Official Round Timer Speed
            </p>
            <div className="grid grid-cols-3 gap-2">
              {[
                { label: '3:00 Classic', secs: 180 },
                { label: '2:30 Fast', secs: 150 },
                { label: '2:00 Blitz', secs: 120 },
              ].map((preset) => {
                const active = timerPresetSeconds === preset.secs;
                return (
                  <button
                    key={preset.secs}
                    type="button"
                    onClick={() => selectTimerDuration(preset.secs)}
                    className={`py-2 px-2 rounded-xl text-xs font-bold border-2 transition ${
                      active
                        ? 'bg-[#047857] text-white border-[#047857]'
                        : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#FAF7F2]'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          <ScattergoriesClockCard
            totalSeconds={timerPresetSeconds}
            remainingSeconds={timerRemaining}
            running={timerRunning}
            finished={timerFinished}
            label={`${roundLabel(roundNumber)} Clock`}
            canControl={true}
            onStart={startTimer}
            onPause={pauseTimer}
            onReset={() => resetTimer()}
          />

          {playMode === 'coop' ? (
            <div className="cardstock-card rounded-2xl p-5 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-lg font-bold text-[#1F2430]">
                  Round {roundNumber === 'TB' ? 3 : roundNumber} Sweep Tally
                </h3>
                {coopCleanCount === 12 && (
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]">
                    🏆 12/12 Perfect Sweep!
                  </span>
                )}
              </div>

              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] p-2.5">
                  <div className="text-[11px] font-bold text-[#065F46]">Clean Cats</div>
                  <div className="font-display text-2xl font-extrabold text-[#047857] tabular-nums">
                    {coopCleanCount}/12
                  </div>
                </div>
                <div className="rounded-xl bg-[#FAF7F2] border border-[#EDE7DC] p-2.5">
                  <div className="text-[11px] font-bold text-[#525B6E]">Unique Ans</div>
                  <div className="font-display text-2xl font-extrabold text-[#1F2430] tabular-nums">
                    {coopUniqueTotal}
                  </div>
                </div>
                <div className="rounded-xl bg-[#FFF1F2] border border-[#FECDD3] p-2.5">
                  <div className="text-[11px] font-bold text-[#9F1239]">Dup / Skip</div>
                  <div className="font-display text-2xl font-extrabold text-[#BE123C] tabular-nums">
                    {coopDupCount}/{coopSkipCount}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => lockCurrentCoopRound(false)}
                  className="py-2.5 px-3 rounded-xl text-xs font-extrabold text-white bg-[#047857] hover:bg-[#065F46] shadow-xs transition"
                >
                  Save Round {roundNumber === 'TB' ? 3 : roundNumber} Sweep
                </button>
                {(roundNumber === 1 || roundNumber === 2) && (
                  <button
                    type="button"
                    onClick={() => lockCurrentCoopRound(true)}
                    className="py-2.5 px-3 rounded-xl text-xs font-extrabold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] shadow-xs transition"
                  >
                    Save &amp; Next (R{roundNumber + 1}) →
                  </button>
                )}
              </div>

              {/* 3-Round Co-op Breakdown */}
              <div className="pt-2 border-t border-[#E5DFD3] space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E]">
                    3-Round Co-op Breakdown
                  </span>
                  <span className="text-xs font-extrabold text-[#047857] tabular-nums">
                    {coopTotalClean3R}/36 • {coopTotalUnique3R} unique
                  </span>
                </div>
                {([1, 2, 3] as const).map((slot) => {
                  const rec = coopRoundHistory[slot];
                  return (
                    <div
                      key={slot}
                      className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-xs ${
                        rec
                          ? rec.cleanCategories === 12
                            ? 'bg-[#FFFBEB] border-[#FDE68A]'
                            : 'bg-[#ECFDF5] border-[#A7F3D0]'
                          : 'bg-[#FAF7F2] border-[#EDE7DC] text-[#525B6E]'
                      }`}
                    >
                      <span className="font-bold text-[#1F2430]">
                        Round {slot}
                        {rec ? ` (Letter ${rec.letter})` : ''}
                        {rec && rec.cleanCategories === 12 ? ' 🏆 Sweep!' : ''}
                      </span>
                      {rec ? (
                        <span className="font-extrabold text-[#065F46] tabular-nums">
                          {rec.cleanCategories}/12 clean • {rec.uniqueAnswers} unique
                        </span>
                      ) : (
                        <span className="text-[11px] font-semibold">Not logged yet</span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
          <div className="cardstock-card rounded-2xl p-5 space-y-3.5">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#1F2430]">
                {roundNumber === 'TB' ? 'Tiebreaker' : `Round ${roundNumber}`} Score Tally
              </h3>
              <button
                type="button"
                onClick={openScorekeeper}
                className="inline-flex items-center gap-1 text-xs font-bold text-[#1D4ED8] hover:underline"
              >
                <Trophy className="w-3.5 h-3.5" />
                Full Standings
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-[#FAF7F2] border border-[#EDE7DC] p-2.5">
                <div className="text-[11px] font-bold text-[#525B6E]">Unique</div>
                <div className="font-display text-2xl font-extrabold text-[#1F2430] tabular-nums">
                  {uniqueCount}
                </div>
              </div>
              <div className="rounded-xl bg-[#FFFBEB] border border-[#FDE68A] p-2.5">
                <div className="text-[11px] font-bold text-[#92400E]">Allit. Bonus</div>
                <div className="font-display text-2xl font-extrabold text-[#B45309] tabular-nums">
                  +{bonusCount}
                </div>
              </div>
              <div className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] p-2.5">
                <div className="text-[11px] font-bold text-[#065F46]">Round Total</div>
                <div className="font-display text-2xl font-extrabold text-[#047857] tabular-nums">
                  {totalRoundScore}
                </div>
              </div>
            </div>

            {players.length > 0 ? (
              <div className="space-y-2.5 pt-2 border-t border-[#E5DFD3]">
                <label className="block text-xs font-bold text-[#525B6E]">
                  Award tallied round points to player:
                </label>
                <div className="flex items-center gap-2">
                  <select
                    value={selectedPlayerId}
                    onChange={(e) => setSelectedPlayerId(e.target.value)}
                    className="flex-1 px-3 py-2.5 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-bold focus:outline-none focus:ring-2 focus:ring-[#047857]"
                  >
                    {players.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.score} pts)
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={totalRoundScore <= 0}
                    onClick={handleAwardRoundScore}
                    className="px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-[#047857] hover:bg-[#065F46] disabled:opacity-40 transition shrink-0"
                  >
                    Add +{totalRoundScore}
                  </button>
                </div>

                {awardedBanner && (
                  <p className="text-xs font-bold text-[#065F46] bg-[#ECFDF5] border border-[#A7F3D0] rounded-xl px-3 py-2">
                    {awardedBanner}
                  </p>
                )}

                {hasThreeRoundTie && (
                  <div className="rounded-xl bg-[#FFFBEB] border-2 border-[#D97706] p-3 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#92400E]">
                      ⚡ Tie after Round 3! Play 1 Sudden-Death round with a new letter.
                    </span>
                    <button
                      type="button"
                      onClick={advanceNextRoundSameList}
                      className="px-3 py-1 rounded-lg text-xs font-bold text-white bg-[#B45309] hover:bg-[#92400E]"
                    >
                      Start Tiebreaker
                    </button>
                  </div>
                )}

                {sessionStandings.length > 0 && (
                  <div className="pt-2 border-t border-[#E5DFD3] space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E]">
                        This 3-Round Game
                      </span>
                      <button
                        type="button"
                        onClick={startFreshThreeRoundGame}
                        className="text-[11px] font-bold text-[#047857] hover:underline"
                      >
                        New 3-Round Game
                      </button>
                    </div>
                    {sessionStandings.map(({ player, rec, total }) => {
                      const color = getMarkerColor(player.colorId);
                      return (
                        <div
                          key={player.id}
                          className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#FAF7F2] border border-[#EDE7DC] text-xs"
                        >
                          <span className="inline-flex items-center gap-1.5 font-bold text-[#1F2430] truncate">
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: color.hex }}
                            />
                            {player.name}
                          </span>
                          <span className="font-mono text-[11px] text-[#525B6E] shrink-0">
                            R1:{rec[1] ?? '-'} · R2:{rec[2] ?? '-'} · R3:{rec[3] ?? '-'}
                            {rec.TB !== undefined ? ` · TB:${rec.TB}` : ''}{' '}
                            <strong className="text-[#047857] ml-1">= {total}</strong>
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : (
              <p className="text-xs text-[#525B6E]">
                Add players in the Scorekeeper drawer to log 3-round cumulative totals!
              </p>
            )}
          </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ScattergoriesCompanion;
