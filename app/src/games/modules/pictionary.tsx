import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Dices,
  SkipForward,
  CheckCircle2,
  XCircle,
  Eye,
  EyeOff,
  Trophy,
  RotateCcw,
  Sparkles,
  Clock,
  Play,
  Pause,
  Timer as TimerIcon,
  BellRing,
  Radio,
  Users,
  Palette,
  Shuffle,
  Flag,
} from 'lucide-react';
import type { GameCompanionProps } from '../../types/game';
import { PrivacyCurtain } from '../../components/PrivacyCurtain';
import { formatTimerClock } from '../../components/TimerWidget';
import { useGameSync } from '../../hooks/useGameSync';
import {
  ALL_PICTIONARY_PROMPTS,
  PICTIONARY_CATEGORIES,
  PICTIONARY_CATEGORY_MAP,
  PICTIONARY_PROMPTS_BY_CATEGORY,
  type PictionaryCategoryId,
  type PictionaryPrompt,
} from '../data/pictionary';
import { getMarkerColor } from '../../utils/colors';
import { playBuzzer, playChime, playClick, playTick } from '../../utils/audio';

function shuffle<T>(list: T[]): T[] {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

type TeamKey = 'teamA' | 'teamB' | 'teamC' | 'teamD';

const TEAM_META: { key: TeamKey; label: string; short: string; bg: string; hover: string }[] = [
  { key: 'teamA', label: 'Team A', short: 'A', bg: '#C2410C', hover: '#9A3412' },
  { key: 'teamB', label: 'Team B', short: 'B', bg: '#1D4ED8', hover: '#1E40AF' },
  { key: 'teamC', label: 'Team C', short: 'C', bg: '#047857', hover: '#065F46' },
  { key: 'teamD', label: 'Team D', short: 'D', bg: '#6D28D9', hover: '#5B21B6' },
];

const TRACK_SQUARES: { index: number; label: string; category: PictionaryCategoryId }[] = [
  { index: 0, label: 'Start', category: 'AP' },
  { index: 1, label: 'P', category: 'P' },
  { index: 2, label: 'O', category: 'O' },
  { index: 3, label: 'A', category: 'A' },
  { index: 4, label: 'D', category: 'D' },
  { index: 5, label: 'AP', category: 'AP' },
  { index: 6, label: 'P', category: 'P' },
  { index: 7, label: 'O', category: 'O' },
  { index: 8, label: 'A', category: 'A' },
  { index: 9, label: 'D', category: 'D' },
  { index: 10, label: 'AP', category: 'AP' },
  { index: 11, label: 'Finish', category: 'AP' },
];

const SKETCH_PRESETS = [
  { label: '30s', seconds: 30 },
  { label: '45s', seconds: 45 },
  { label: '60s', seconds: 60 },
  { label: '90s', seconds: 90 },
];

interface SyncedSketchTimer {
  running: boolean;
  endAtMs: number | null;
  remainingSeconds: number;
  totalSeconds: number;
  finished: boolean;
  syncedAtMs: number;
}

interface PictionaryPublicState {
  selectedCategory: PictionaryCategoryId;
  allPlayActive: boolean;
  picturistMemberIds: string[];
  picturistNamesLabel: string;
  revealedToTable: boolean;
  revealedWord: string | null; // STRICTLY null until revealedToTable === true!
  roundCount: number;
  gotItStreak: number;
  dieValue: number;
  teamCount: 2 | 3 | 4;
  teamPositions: Record<TeamKey, number>;
  winningTeam: TeamKey | null;
  recentResults: { word: string; category: PictionaryCategoryId; hit: boolean }[];
  timer: SyncedSketchTimer;
  previewSecs: number | null;
}

interface PictionaryPrivateState {
  isPicturist: boolean;
  prompt: PictionaryPrompt | null;
}

function SyncedCircularClock({
  totalSeconds,
  remainingSeconds,
  running,
  finished,
  label,
  canControl,
  onStart,
  onPause,
  onReset,
  onSelectPreset,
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
  onSelectPreset?: (sec: number) => void;
}) {
  const progress = totalSeconds > 0 ? remainingSeconds / totalSeconds : 0;
  const isUrgent = remainingSeconds > 0 && remainingSeconds <= 10;
  const ringRadius = 80;
  const circumference = 2 * Math.PI * ringRadius;
  const dashOffset = circumference * (1 - Math.max(0, Math.min(1, progress)));

  const ringColor =
    finished || isUrgent
      ? '#E11D48'
      : remainingSeconds <= Math.min(20, totalSeconds * 0.3)
        ? '#D97706'
        : '#EA580C';

  return (
    <div className="cardstock-card rounded-2xl p-5 flex flex-col items-center">
      <div className="w-full flex items-center justify-between mb-3">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#525B6E]">
          <TimerIcon className="w-4 h-4 text-[#EA580C]" />
          {label}
        </span>
        {!canControl && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
            <Radio className="w-2.5 h-2.5" />
            Synced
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
                <BellRing className="w-3.5 h-3.5" /> Time&apos;s Up!
              </span>
            ) : running ? (
              'Sketching!'
            ) : remainingSeconds === totalSeconds ? (
              'Ready'
            ) : (
              'Paused'
            )}
          </span>
        </div>
      </div>

      {canControl && (
        <>
          <div className="mt-4 flex items-center gap-2.5 w-full justify-center">
            {!running ? (
              <button
                type="button"
                onClick={onStart}
                className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl font-bold text-sm text-white bg-[#C2410C] hover:bg-[#9A3412] shadow-sm transition min-w-[132px]"
              >
                <Play className="w-4 h-4 fill-current" />
                {finished ? 'Restart' : remainingSeconds < totalSeconds ? 'Resume' : 'Start 60s'}
              </button>
            ) : (
              <button
                type="button"
                onClick={onPause}
                className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl font-bold text-sm text-white bg-[#B45309] hover:bg-[#92400E] shadow-sm transition min-w-[132px]"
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

          <div className="mt-4 w-full grid grid-cols-4 gap-1.5">
            {SKETCH_PRESETS.map((p) => {
              const active = totalSeconds === p.seconds;
              return (
                <button
                  key={p.seconds}
                  type="button"
                  onClick={() => onSelectPreset?.(p.seconds)}
                  className={`py-2 rounded-lg text-xs font-bold border transition ${
                    active
                      ? 'bg-[#1F2430] text-white border-[#1F2430]'
                      : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#F5EFE6]'
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

const PictionaryCompanion: React.FC<GameCompanionProps> = ({
  game,
  players,
  awardPoints,
  openScorekeeper,
  soundEnabled,
}) => {
  const sync = useGameSync<PictionaryPublicState, PictionaryPrivateState>(game.id);

  // Per-category shuffled decks so prompts never repeat until exhausted
  const [decks, setDecks] = useState<Record<PictionaryCategoryId, PictionaryPrompt[]>>(() => ({
    P: shuffle(PICTIONARY_PROMPTS_BY_CATEGORY.P),
    O: shuffle(PICTIONARY_PROMPTS_BY_CATEGORY.O),
    A: shuffle(PICTIONARY_PROMPTS_BY_CATEGORY.A),
    D: shuffle(PICTIONARY_PROMPTS_BY_CATEGORY.D),
    AP: shuffle(PICTIONARY_PROMPTS_BY_CATEGORY.AP),
  }));
  const [cursors, setCursors] = useState<Record<PictionaryCategoryId, number>>({
    P: 0,
    O: 0,
    A: 0,
    D: 0,
    AP: 1,
  });

  const [selectedCategory, setSelectedCategory] = useState<PictionaryCategoryId>('AP');
  const [currentPrompt, setCurrentPrompt] = useState<PictionaryPrompt>(() => decks.AP[0]);
  const [drawnCount, setDrawnCount] = useState(1);
  const [peekMode, setPeekMode] = useState<'hold' | 'tap'>('hold');
  const [curtainKey, setCurtainKey] = useState(0);
  const [revealedToTable, setRevealedToTable] = useState(false);

  // Live Multi-Phone Picturist(s) & All Play Toggle (Zero-leak: only selected Picturists see prompt!)
  const [picturistMemberIds, setPicturistMemberIds] = useState<string[]>([]);
  const [manualAllPlay, setManualAllPlay] = useState<boolean>(false);
  const [hideOwnPrompt, setHideOwnPrompt] = useState<boolean>(false);

  // Synchronized 60-Second Sketch Timer State (Host-authoritative)
  const [timerTotal, setTimerTotal] = useState(60);
  const [timerRemaining, setTimerRemaining] = useState(60);
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerFinished, setTimerFinished] = useState(false);
  const [timerEndAtMs, setTimerEndAtMs] = useState<number | null>(null);
  const soundRef = useRef(soundEnabled);
  soundRef.current = soundEnabled;

  // Guest lockstep clock display
  const [guestRemaining, setGuestRemaining] = useState(60);
  const [guestFinished, setGuestFinished] = useState(false);
  const guestLocalEndRef = useRef<number | null>(null);

  // 5-second Preview Countdown (transitions cleanly into 60s sketch timer!)
  const [previewSecs, setPreviewSecs] = useState<number | null>(null);
  const previewTimerRef = useRef<number | null>(null);

  // Die Roller (1–6)
  const [dieValue, setDieValue] = useState<number>(6);
  const [rollingDie, setRollingDie] = useState(false);
  const rollIntervalRef = useRef<number | null>(null);

  // Score & Round Tracking
  const [roundCount, setRoundCount] = useState(1);
  const [gotItStreak, setGotItStreak] = useState(0);
  const [recentResults, setRecentResults] = useState<
    { word: string; category: PictionaryCategoryId; hit: boolean }[]
  >([]);
  const [selectedAwardPlayerId, setSelectedAwardPlayerId] = useState<string>(
    () => players[0]?.id ?? ''
  );

  // Official 2–4 Team Virtual Pictionary Board Track
  const [teamCount, setTeamCount] = useState<2 | 3 | 4>(2);
  const [teamPositions, setTeamPositions] = useState<Record<TeamKey, number>>({
    teamA: 0,
    teamB: 0,
    teamC: 0,
    teamD: 0,
  });
  const [winningTeam, setWinningTeam] = useState<TeamKey | null>(null);

  useEffect(() => {
    if (players.length > 0 && !players.some((p) => p.id === selectedAwardPlayerId)) {
      setSelectedAwardPlayerId(players[0].id);
    }
  }, [players, selectedAwardPlayerId]);

  // Keep valid Picturist member(s) selected in Live Room
  useEffect(() => {
    if (!sync.isLiveRoom || !sync.isHost) return;
    if (sync.members.length === 0) return;
    const valid = picturistMemberIds.filter((id) => sync.members.some((m) => m.id === id));
    if (valid.length === 0) {
      setPicturistMemberIds([sync.members[0].id]);
    } else if (valid.length !== picturistMemberIds.length) {
      setPicturistMemberIds(valid);
    }
  }, [sync.isLiveRoom, sync.isHost, sync.members, picturistMemberIds]);

  // Host Timer Ticker
  useEffect(() => {
    if (!timerRunning || !timerEndAtMs) return;
    const id = window.setInterval(() => {
      const secs = Math.max(0, Math.ceil((timerEndAtMs - Date.now()) / 1000));
      setTimerRemaining((prev) => {
        if (secs !== prev) {
          if (secs === 0) {
            playBuzzer(soundRef.current);
          } else if (secs <= 5) {
            playTick(true, soundRef.current);
          } else if (secs <= 10) {
            playTick(false, soundRef.current);
          }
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

  useEffect(() => {
    return () => {
      if (previewTimerRef.current !== null) window.clearInterval(previewTimerRef.current);
      if (rollIntervalRef.current !== null) window.clearInterval(rollIntervalRef.current);
    };
  }, []);

  const startSketchTimer = useCallback(
    (overrideSecs?: number) => {
      const startFrom =
        typeof overrideSecs === 'number'
          ? overrideSecs
          : timerRemaining <= 0
            ? timerTotal
            : timerRemaining;
      setTimerFinished(false);
      setTimerRemaining(startFrom);
      setTimerEndAtMs(Date.now() + startFrom * 1000);
      setTimerRunning(true);
      playChime(soundRef.current);
    },
    [timerRemaining, timerTotal]
  );

  const pauseSketchTimer = useCallback(() => {
    if (timerEndAtMs) {
      setTimerRemaining(Math.max(0, Math.ceil((timerEndAtMs - Date.now()) / 1000)));
    }
    setTimerRunning(false);
    setTimerEndAtMs(null);
  }, [timerEndAtMs]);

  const resetSketchTimer = useCallback(
    (nextTotal?: number) => {
      const dur = nextTotal ?? timerTotal;
      setTimerRunning(false);
      setTimerFinished(false);
      setTimerEndAtMs(null);
      setTimerTotal(dur);
      setTimerRemaining(dur);
    },
    [timerTotal]
  );

  const drawPromptFromCategory = useCallback(
    (cat: PictionaryCategoryId) => {
      const catDeck = decks[cat];
      const idx = cursors[cat];

      if (idx >= catDeck.length) {
        const reshuffled = shuffle(PICTIONARY_PROMPTS_BY_CATEGORY[cat]);
        setDecks((prev) => ({ ...prev, [cat]: reshuffled }));
        setCursors((prev) => ({ ...prev, [cat]: 1 }));
        setCurrentPrompt(reshuffled[0]);
      } else {
        setCurrentPrompt(catDeck[idx]);
        setCursors((prev) => ({ ...prev, [cat]: idx + 1 }));
      }

      setDrawnCount((n) => n + 1);
      setSelectedCategory(cat);
      setRevealedToTable(false);
      setHideOwnPrompt(false);
      setCurtainKey((k) => k + 1);
      playClick(soundRef.current);
    },
    [decks, cursors]
  );

  const isAllPlayActive =
    manualAllPlay || currentPrompt.category === 'AP' || !!currentPrompt.allPlayTriangle;

  // Receive actions ONLY from designated active Picturist(s)
  useEffect(() => {
    if (!sync.isHost) return;
    sync.onAction((from, type) => {
      const allowed = picturistMemberIds.includes(from.id);
      if (!allowed) return;
      if (type === 'skip-word') {
        drawPromptFromCategory(selectedCategory);
      } else if (type === 'start-timer') {
        startSketchTimer();
      } else if (type === 'pause-timer') {
        pauseSketchTimer();
      }
    });
  }, [
    sync,
    picturistMemberIds,
    selectedCategory,
    drawPromptFromCategory,
    startSketchTimer,
    pauseSketchTimer,
  ]);

  // Host publishes strictly ZERO-LEAK publicState + privateByMemberId
  // CRITICAL: Even in All Play, ONLY designated Picturist(s) receive the secret word — NEVER guessers!
  useEffect(() => {
    if (!sync.isLiveRoom || !sync.isHost) return;
    const activeNames = sync.members
      .filter((m) => picturistMemberIds.includes(m.id))
      .map((m) => m.name);
    const picturistNamesLabel =
      activeNames.length > 0 ? activeNames.join(' & ') : sync.me?.name ?? 'Picturist';

    const publicPayload: PictionaryPublicState = {
      selectedCategory: currentPrompt.category,
      allPlayActive: isAllPlayActive,
      picturistMemberIds,
      picturistNamesLabel,
      revealedToTable,
      revealedWord: revealedToTable ? currentPrompt.word : null,
      roundCount,
      gotItStreak,
      dieValue,
      teamCount,
      teamPositions,
      winningTeam,
      recentResults,
      timer: {
        running: timerRunning,
        endAtMs: timerEndAtMs,
        remainingSeconds: timerRemaining,
        totalSeconds: timerTotal,
        finished: timerFinished,
        syncedAtMs: Date.now(),
      },
      previewSecs,
    };

    const privateMap: Record<string, PictionaryPrivateState> = {};
    sync.members.forEach((m) => {
      const isDesignatedPicturist = picturistMemberIds.includes(m.id);
      privateMap[m.id] = {
        isPicturist: isDesignatedPicturist,
        prompt: isDesignatedPicturist ? currentPrompt : null,
      };
    });

    sync.publishState(publicPayload, privateMap);
  }, [
    sync.isLiveRoom,
    sync.isHost,
    sync.members,
    sync.me,
    sync.publishState,
    currentPrompt,
    isAllPlayActive,
    picturistMemberIds,
    revealedToTable,
    roundCount,
    gotItStreak,
    dieValue,
    teamCount,
    teamPositions,
    winningTeam,
    recentResults,
    timerRunning,
    timerEndAtMs,
    timerRemaining,
    timerTotal,
    timerFinished,
    previewSecs,
  ]);

  const rollDieOnly = () => {
    if (rollingDie) return;
    setRollingDie(true);
    let ticks = 0;

    rollIntervalRef.current = window.setInterval(() => {
      ticks += 1;
      const randDie = Math.floor(Math.random() * 6) + 1;
      setDieValue(randDie);
      playTick(false, soundEnabled);

      if (ticks >= 9) {
        if (rollIntervalRef.current !== null) {
          window.clearInterval(rollIntervalRef.current);
          rollIntervalRef.current = null;
        }
        setRollingDie(false);
        playChime(soundEnabled);
      }
    }, 65);
  };

  const pickRandomCategory = () => {
    const cats: PictionaryCategoryId[] = ['P', 'O', 'A', 'D', 'AP'];
    const picked = cats[Math.floor(Math.random() * cats.length)];
    drawPromptFromCategory(picked);
  };

  const cancelPreview = () => {
    if (previewTimerRef.current !== null) {
      window.clearInterval(previewTimerRef.current);
      previewTimerRef.current = null;
    }
    setPreviewSecs(null);
  };

  const startFiveSecondPreview = () => {
    if (previewSecs !== null) {
      cancelPreview();
      return;
    }
    const targetDuration = timerTotal;
    resetSketchTimer(targetDuration);
    let remaining = 5;
    setPreviewSecs(remaining);
    playTick(false, soundRef.current);

    previewTimerRef.current = window.setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        if (previewTimerRef.current !== null) {
          window.clearInterval(previewTimerRef.current);
          previewTimerRef.current = null;
        }
        setPreviewSecs(null);
        // Automatically launch the full sketching clock per official rules!
        startSketchTimer(targetDuration);
        return;
      }
      playTick(remaining <= 1, soundRef.current);
      setPreviewSecs(remaining);
    }, 1000);
  };

  const toggleMemberAsPicturist = (memberId: string) => {
    if (isAllPlayActive) {
      setPicturistMemberIds((prev) => {
        if (prev.includes(memberId)) {
          return prev.length > 1 ? prev.filter((id) => id !== memberId) : prev;
        }
        return [...prev, memberId];
      });
    } else {
      setPicturistMemberIds([memberId]);
    }
    playClick(soundEnabled);
  };

  const rotatePicturist = () => {
    if (sync.members.length < 2) return;
    const primary = picturistMemberIds[0] ?? sync.members[0].id;
    const idx = sync.members.findIndex((m) => m.id === primary);
    const next = sync.members[(idx + 1) % sync.members.length];
    setPicturistMemberIds([next.id]);
    playClick(soundEnabled);
  };

  const handleGotIt = () => {
    cancelPreview();
    setRecentResults((prev) => [
      { word: currentPrompt.word, category: currentPrompt.category, hit: true },
      ...prev.slice(0, 7),
    ]);
    setGotItStreak((s) => s + 1);
    setRoundCount((r) => r + 1);
    resetSketchTimer();

    if (selectedAwardPlayerId) {
      awardPoints(
        selectedAwardPlayerId,
        1,
        `Pictionary (${currentPrompt.category}: ${currentPrompt.word})`
      );
    }
    playChime(soundEnabled);
    drawPromptFromCategory(selectedCategory);
  };

  const handleMissed = () => {
    cancelPreview();
    setRecentResults((prev) => [
      { word: currentPrompt.word, category: currentPrompt.category, hit: false },
      ...prev.slice(0, 7),
    ]);
    setGotItStreak(0);
    setRoundCount((r) => r + 1);
    pauseSketchTimer();
    playBuzzer(soundEnabled);
    setRevealedToTable(true);
  };

  const advanceTeamOnTrack = (team: TeamKey, steps: number) => {
    const nextPos = Math.min(
      TRACK_SQUARES.length - 1,
      Math.max(0, teamPositions[team] + steps)
    );
    setTeamPositions((prev) => ({ ...prev, [team]: nextPos }));
    const square = TRACK_SQUARES[nextPos];
    if (square) {
      drawPromptFromCategory(square.category);
    }
    playChime(soundEnabled);
  };

  const activeTeams = useMemo(() => TEAM_META.slice(0, teamCount), [teamCount]);
  const teamsAtFinish = useMemo(
    () => activeTeams.filter((t) => teamPositions[t.key] >= TRACK_SQUARES.length - 1),
    [activeTeams, teamPositions]
  );

  // ============================================================================
  // GUEST LIVE VIEW
  // ============================================================================
  if (sync.isGuest) {
    const pub = sync.publicState;
    const priv = sync.myPrivate;
    if (!pub) {
      return (
        <div className="cardstock-card rounded-2xl p-8 text-center space-y-2">
          <Radio className="w-8 h-8 text-[#EA580C] mx-auto animate-pulse" />
          <h3 className="font-display text-xl font-bold text-[#1F2430]">
            Connected to Room {sync.roomCode}
          </h3>
          <p className="text-sm text-[#525B6E]">
            Waiting for Host to pick the category and Picturist…
          </p>
        </div>
      );
    }

    const catMeta = PICTIONARY_CATEGORY_MAP[pub.selectedCategory];
    const amPicturist = !!priv?.isPicturist && !!priv.prompt;
    const guestTeams = TEAM_META.slice(0, pub.teamCount);

    return (
      <div className="space-y-5">
        {/* Status Header */}
        <div className="cardstock-card rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold border"
              style={{
                backgroundColor: catMeta.softBg,
                color: catMeta.softText,
                borderColor: catMeta.borderHex,
              }}
            >
              {catMeta.shortLabel} • {catMeta.name}
            </span>
            {pub.allPlayActive && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-extrabold bg-[#FFF1F2] text-[#9F1239] border border-[#FECDD3]">
                <Play className="w-3 h-3 fill-current" />
                ALL PLAY!
              </span>
            )}
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#FAF7F2] text-[#1F2430] border border-[#E5DFD3]">
              <Palette className="w-3.5 h-3.5 text-[#EA580C]" />
              Picturist{pub.picturistMemberIds.length > 1 ? 's' : ''}: {pub.picturistNamesLabel}
            </span>
          </div>
          <button
            type="button"
            onClick={openScorekeeper}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-white text-[#1F2430] border border-[#D3C9B8] hover:bg-[#F5EFE6]"
          >
            <Trophy className="w-3.5 h-3.5 text-[#D97706]" />
            Scores
          </button>
        </div>

        {pub.winningTeam && (
          <div className="rounded-2xl border-2 border-[#059669] bg-[#ECFDF5] px-5 py-4 text-[#065F46] font-display text-xl font-extrabold flex items-center gap-2.5">
            <Flag className="w-5 h-5" />
            <span>
              🏆 {TEAM_META.find((t) => t.key === pub.winningTeam)?.label ?? 'Winner'} crossed Finish
              and won Pictionary!
            </span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 space-y-5">
            {/* Prompt Card: Revealed OR Picturist Secret OR Guesser Screen */}
            {pub.revealedToTable && pub.revealedWord ? (
              <div className="cardstock-card rounded-2xl p-6 text-center border-2 border-[#059669]">
                <p className="text-xs font-extrabold uppercase tracking-wider text-[#065F46] mb-1">
                  Revealed Drawing Prompt ({catMeta.name})
                </p>
                <div className="font-display text-4xl font-extrabold text-[#1F2430] py-3">
                  {pub.revealedWord}
                </div>
              </div>
            ) : amPicturist && priv.prompt ? (
              <div
                className="cardstock-card rounded-2xl p-6 border-2 text-center space-y-4"
                style={{ borderColor: catMeta.hex }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider border"
                    style={{
                      backgroundColor: catMeta.softBg,
                      color: catMeta.softText,
                      borderColor: catMeta.borderHex,
                    }}
                  >
                    {pub.allPlayActive ? '▶ ALL PLAY — YOUR PROMPT' : '🎨 YOU ARE THE PICTURIST!'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setHideOwnPrompt((h) => !h)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-[#FAF7F2] text-[#1F2430] border border-[#D3C9B8]"
                  >
                    {hideOwnPrompt ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                    {hideOwnPrompt ? 'Show Prompt' : 'Hide Screen'}
                  </button>
                </div>

                {hideOwnPrompt ? (
                  <div className="py-8 text-sm font-bold text-[#525B6E]">
                    Prompt hidden from wandering eyes — tap &ldquo;Show Prompt&rdquo; to peek!
                  </div>
                ) : (
                  <div className="whiteboard-frame rounded-2xl py-8 px-5">
                    <p className="text-xs font-bold uppercase tracking-widest text-[#6B7280] mb-2">
                      Sketch this — NO letters, numbers, talking, or gestures!
                    </p>
                    <div className="font-display text-4xl sm:text-5xl font-extrabold text-[#1F2430] tracking-tight">
                      {priv.prompt.word}
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-center gap-2">
                  {!pub.timer.running && (
                    <button
                      type="button"
                      onClick={() => sync.sendAction('start-timer')}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-[#C2410C] hover:bg-[#9A3412]"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      Start 60s Timer
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => sync.sendAction('skip-word')}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold bg-white text-[#1F2430] border border-[#D3C9B8] hover:bg-[#F5EFE6]"
                  >
                    <SkipForward className="w-3.5 h-3.5" />
                    Skip / New Word
                  </button>
                </div>
              </div>
            ) : (
              <div className="cardstock-card rounded-2xl p-8 text-center space-y-3">
                <div
                  className="mx-auto w-14 h-14 rounded-2xl flex items-center justify-center border-2"
                  style={{
                    backgroundColor: catMeta.softBg,
                    borderColor: catMeta.borderHex,
                    color: catMeta.softText,
                  }}
                >
                  <Palette className="w-7 h-7" />
                </div>
                <h3 className="font-display text-2xl font-extrabold text-[#1F2430]">
                  {pub.allPlayActive
                    ? `ALL PLAY! Guess What ${pub.picturistNamesLabel} Are Drawing!`
                    : `Guess What ${pub.picturistNamesLabel} Is Drawing!`}
                </h3>
                <p className="text-sm text-[#525B6E] max-w-md mx-auto">
                  Category: <strong className="text-[#1F2430]">{catMeta.name}</strong>. Shout out
                  guesses before the 60-second buzzer!
                </p>
                {pub.previewSecs !== null && (
                  <span className="inline-block px-3 py-1 rounded-full text-xs font-extrabold bg-[#FFF7ED] text-[#9A3412] border border-[#FED7AA]">
                    5s Preview: {pub.previewSecs}s…
                  </span>
                )}
              </div>
            )}

            {/* Virtual Track (Read-only live mirror) */}
            <div className="cardstock-card rounded-2xl p-5">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-display text-base font-bold text-[#1F2430]">
                  Live Pictionary Track
                </h3>
                <span className="text-xs font-bold text-[#525B6E]">
                  Round {pub.roundCount} • Die: {pub.dieValue}
                </span>
              </div>
              <div className="grid grid-cols-6 sm:grid-cols-12 gap-1.5">
                {TRACK_SQUARES.map((sq) => {
                  const sqCat = PICTIONARY_CATEGORY_MAP[sq.category];
                  return (
                    <div
                      key={sq.index}
                      className="rounded-lg p-1.5 text-center border flex flex-col items-center justify-between min-h-[54px]"
                      style={{
                        backgroundColor: sqCat.softBg,
                        borderColor: sqCat.borderHex,
                        color: sqCat.softText,
                      }}
                    >
                      <span className="text-[10px] font-extrabold leading-tight">{sq.label}</span>
                      <div className="flex flex-wrap items-center justify-center gap-0.5 mt-1">
                        {guestTeams.map(
                          (team) =>
                            pub.teamPositions[team.key] === sq.index && (
                              <span
                                key={team.key}
                                className="w-4 h-4 rounded-full text-white text-[9px] font-extrabold flex items-center justify-center"
                                style={{ backgroundColor: team.bg }}
                              >
                                {team.short}
                              </span>
                            )
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 space-y-5">
            <SyncedCircularClock
              totalSeconds={pub.timer.totalSeconds}
              remainingSeconds={guestRemaining}
              running={pub.timer.running}
              finished={guestFinished}
              label="60-Second Pictionary Timer"
              canControl={false}
            />

            {pub.recentResults.length > 0 && (
              <div className="cardstock-card rounded-2xl p-5">
                <h3 className="font-display text-base font-bold text-[#1F2430] mb-2.5">
                  Recent Rounds
                </h3>
                <div className="space-y-1.5">
                  {pub.recentResults.map((item, idx) => {
                    const meta = PICTIONARY_CATEGORY_MAP[item.category];
                    return (
                      <div
                        key={`${item.word}-${idx}`}
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#EDE7DC] text-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="px-1.5 py-0.5 rounded text-[10px] font-extrabold"
                            style={{
                              backgroundColor: meta.softBg,
                              color: meta.softText,
                              border: `1px solid ${meta.borderHex}`,
                            }}
                          >
                            {meta.shortLabel}
                          </span>
                          <span className="font-bold text-[#1F2430] truncate">{item.word}</span>
                        </div>
                        <span
                          className={`shrink-0 font-extrabold ${
                            item.hit ? 'text-[#047857]' : 'text-[#BE123C]'
                          }`}
                        >
                          {item.hit ? '✓ Guessed' : '✗ Missed'}
                        </span>
                      </div>
                    );
                  })}
                </div>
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
  const catMeta = PICTIONARY_CATEGORY_MAP[currentPrompt.category];

  // In Live Host mode, check if Host is one of the designated Picturist(s) via myPrivate
  const hostCanSeePrompt = !sync.isLiveRoom || !!sync.myPrivate?.isPicturist;
  const activePicturistNames =
    sync.members
      .filter((m) => picturistMemberIds.includes(m.id))
      .map((m) => m.name)
      .join(' & ') || 'Picturist';

  return (
    <div className="space-y-5">
      {/* Live Table Picturist Selector Bar (Zero-leak All Play multi-Picturist support!) */}
      {sync.isLiveRoom && sync.isHost && (
        <div className="cardstock-card rounded-2xl p-4 sm:p-5 border-2 border-[#EA580C]/30 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-extrabold bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
                <Radio className="w-3 h-3" />
                Live Multi-Phone Mode
              </span>
              <span className="text-xs font-semibold text-[#525B6E]">
                {isAllPlayActive
                  ? 'All Play: Tap EVERY team’s Picturist below — Guessers NEVER see the word!'
                  : 'Prompt is delivered privately ONLY to the active Picturist’s phone!'}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setManualAllPlay((v) => !v);
                  playClick(soundEnabled);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border-2 transition ${
                  isAllPlayActive
                    ? 'bg-[#BE123C] text-white border-[#BE123C]'
                    : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#FAF7F2]'
                }`}
              >
                {isAllPlayActive ? '▶ All Play ON' : 'Toggle All Play'}
              </button>
              {sync.members.length >= 2 && (
                <button
                  type="button"
                  onClick={rotatePicturist}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold bg-[#FAF7F2] text-[#1F2430] border border-[#D3C9B8] hover:bg-[#F5EFE6]"
                >
                  Next Picturist →
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-extrabold uppercase tracking-wider text-[#525B6E] mr-1 flex items-center gap-1">
              <Users className="w-3.5 h-3.5" />
              {isAllPlayActive ? 'All-Play Picturists:' : 'Picturist:'}
            </span>
            {sync.members.map((m) => {
              const color = getMarkerColor(m.colorId);
              const selected = picturistMemberIds.includes(m.id);
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => toggleMemberAsPicturist(m.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border-2 transition ${
                    selected
                      ? 'bg-[#1F2430] text-white border-[#1F2430]'
                      : 'bg-white text-[#1F2430] border-[#E5DFD3] hover:bg-[#FAF7F2]'
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: color.hex }}
                  />
                  {m.name}
                  {m.isHost ? ' (Host)' : ''}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Finish Winner Banner */}
      {winningTeam && (
        <div className="rounded-2xl border-2 border-[#059669] bg-[#ECFDF5] px-5 py-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-[#065F46]">
            <Flag className="w-6 h-6 shrink-0" />
            <div>
              <h3 className="font-display text-xl font-extrabold">
                🏆 {TEAM_META.find((t) => t.key === winningTeam)?.label} Wins Pictionary!
              </h3>
              <p className="text-xs font-semibold text-[#047857]">
                Crossed the Finish square and nailed the final sketch!
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setWinningTeam(null);
              setTeamPositions({ teamA: 0, teamB: 0, teamC: 0, teamD: 0 });
              drawPromptFromCategory('AP');
            }}
            className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#047857] hover:bg-[#065F46]"
          >
            New Track Race
          </button>
        </div>
      )}

      {/* Category Selector & Die Roller Bar */}
      <div className="cardstock-card rounded-2xl p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-bold text-[#1F2430]">
              Choose Category or Roll Die
            </h2>
            <p className="text-xs text-[#525B6E]">
              {ALL_PICTIONARY_PROMPTS.length} curated prompts ({drawnCount} drawn • Round{' '}
              {roundCount})
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={rollDieOnly}
              disabled={rollingDie}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#1F2430] hover:bg-[#11151D] shadow-xs transition ${
                rollingDie ? 'animate-wobble' : ''
              }`}
            >
              <Dices className="w-4 h-4" />
              Roll Die: {dieValue}
            </button>
            <button
              type="button"
              onClick={pickRandomCategory}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-[#FAF7F2] text-[#1F2430] border border-[#D3C9B8] hover:bg-[#F5EFE6]"
            >
              <Shuffle className="w-3.5 h-3.5 text-[#EA580C]" />
              Random Cat.
            </button>
            <button
              type="button"
              onClick={openScorekeeper}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-white text-[#1F2430] border border-[#D3C9B8] hover:bg-[#F5EFE6]"
            >
              <Trophy className="w-3.5 h-3.5 text-[#D97706]" />
              Scores
            </button>
          </div>
        </div>

        {/* 5 Color-Coded Category Buttons */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {PICTIONARY_CATEGORIES.map((cat) => {
            const active = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => drawPromptFromCategory(cat.id)}
                className="rounded-xl px-3 py-2.5 text-left border-2 transition"
                style={{
                  backgroundColor: active ? cat.buttonBg : cat.softBg,
                  color: active ? '#FFFFFF' : cat.softText,
                  borderColor: active ? cat.buttonBg : cat.borderHex,
                }}
              >
                <div className="flex items-center justify-between">
                  <span className="font-display text-base font-extrabold">{cat.shortLabel}</span>
                  <span className="text-[10px] font-bold">
                    {PICTIONARY_PROMPTS_BY_CATEGORY[cat.id].length}
                  </span>
                </div>
                <div className="text-[11px] font-bold truncate mt-0.5">{cat.name}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Split: Left = Picturist Stage & Controls | Right = Synced 60s Timer */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 space-y-5">
          {/* Prompt Display Stage */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <div className="flex items-center gap-2">
                <span
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold border"
                  style={{
                    backgroundColor: catMeta.softBg,
                    color: catMeta.softText,
                    borderColor: catMeta.borderHex,
                  }}
                >
                  {catMeta.shortLabel} • {catMeta.name}
                </span>
                {isAllPlayActive && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-extrabold bg-[#FFF1F2] text-[#9F1239] border border-[#FECDD3]">
                    <Play className="w-3 h-3 fill-current" />
                    ALL PLAY!
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                {!sync.isLiveRoom && (
                  <button
                    type="button"
                    onClick={() => setPeekMode((m) => (m === 'hold' ? 'tap' : 'hold'))}
                    className="px-2.5 py-1 rounded-lg text-xs font-bold bg-white text-[#1F2430] border border-[#D3C9B8] hover:bg-[#F5EFE6]"
                  >
                    Mode: {peekMode === 'hold' ? 'Hold to Peek' : 'Tap to Reveal'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={startFiveSecondPreview}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold border transition ${
                    previewSecs !== null
                      ? 'bg-[#C2410C] text-white border-[#C2410C]'
                      : 'bg-[#FFF7ED] text-[#9A3412] border-[#FED7AA] hover:bg-[#FFEDD5]'
                  }`}
                >
                  <Clock className="w-3.5 h-3.5" />
                  {previewSecs !== null ? `Preview: ${previewSecs}s (Cancel)` : '5s Preview → 60s'}
                </button>
              </div>
            </div>

            {revealedToTable ? (
              <div className="cardstock-card rounded-2xl p-6 text-center border-2 border-[#D3C9B8]">
                <p className="text-xs font-extrabold uppercase tracking-wider text-[#525B6E] mb-1">
                  Revealed Prompt ({catMeta.name})
                </p>
                <div className="font-display text-4xl font-extrabold text-[#1F2430] py-3">
                  {currentPrompt.word}
                </div>
                <button
                  type="button"
                  onClick={() => drawPromptFromCategory(selectedCategory)}
                  className="mt-3 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white bg-[#1D4ED8] hover:bg-[#1E40AF]"
                >
                  <SkipForward className="w-4 h-4" />
                  Draw Next Prompt
                </button>
              </div>
            ) : sync.isLiveRoom && !hostCanSeePrompt ? (
              /* Fair-play Host Guesser Card when Guest(s) are the active Picturist(s) */
              <div className="cardstock-card rounded-2xl p-8 text-center space-y-3 border-2 border-dashed border-[#D3C9B8]">
                <div
                  className="mx-auto w-14 h-14 rounded-2xl flex items-center justify-center border-2"
                  style={{
                    backgroundColor: catMeta.softBg,
                    borderColor: catMeta.borderHex,
                    color: catMeta.softText,
                  }}
                >
                  <Palette className="w-7 h-7" />
                </div>
                <h3 className="font-display text-2xl font-extrabold text-[#1F2430]">
                  Prompt Sent Privately to {activePicturistNames}!
                </h3>
                <p className="text-sm text-[#525B6E] max-w-md mx-auto">
                  Hidden on your screen so you can guess fairly! Start the 60s timer when{' '}
                  <strong>{activePicturistNames}</strong> is ready to sketch.
                </p>
              </div>
            ) : sync.isLiveRoom && sync.myPrivate?.prompt ? (
              /* Live Host IS Picturist: reads strictly from sync.myPrivate */
              <div
                className="cardstock-card rounded-2xl p-6 border-2 text-center space-y-3"
                style={{ borderColor: catMeta.hex }}
              >
                <div className="flex items-center justify-between">
                  <span
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider border"
                    style={{
                      backgroundColor: catMeta.softBg,
                      color: catMeta.softText,
                      borderColor: catMeta.borderHex,
                    }}
                  >
                    {isAllPlayActive ? '▶ ALL PLAY — YOUR PROMPT' : '🎨 YOU ARE THE PICTURIST!'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setHideOwnPrompt((h) => !h)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-[#FAF7F2] text-[#1F2430] border border-[#D3C9B8]"
                  >
                    {hideOwnPrompt ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                    {hideOwnPrompt ? 'Show Prompt' : 'Hide'}
                  </button>
                </div>
                {hideOwnPrompt ? (
                  <div className="py-6 text-sm font-bold text-[#525B6E]">Prompt hidden</div>
                ) : (
                  <div className="whiteboard-frame rounded-2xl py-8 px-4">
                    <div className="font-display text-4xl sm:text-5xl font-extrabold text-[#1F2430] tracking-tight">
                      {sync.myPrivate.prompt.word}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              /* Solo Mode PrivacyCurtain */
              <PrivacyCurtain
                mode={peekMode}
                markerColorId={
                  currentPrompt.category === 'P'
                    ? 'marigold'
                    : currentPrompt.category === 'O'
                      ? 'cobalt'
                      : currentPrompt.category === 'D'
                        ? 'emerald'
                        : 'coral'
                }
                title="Picturist Eyes Only"
                subtitle="Remember: NO letters, NO numbers, NO talking, and NO gestures! Homophones are OK."
                revealLabel={
                  peekMode === 'hold' ? 'Hold to Peek at Drawing Prompt' : 'Tap to Reveal Prompt'
                }
                doneLabel="Hide Prompt & Start Sketching"
                resetKey={curtainKey}
              >
                <div className="text-center py-3">
                  <span
                    className="inline-block px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider mb-3 border"
                    style={{
                      backgroundColor: catMeta.softBg,
                      color: catMeta.softText,
                      borderColor: catMeta.borderHex,
                    }}
                  >
                    {catMeta.name}
                    {currentPrompt.allPlayTriangle ? ' • ▶ ALL PLAY' : ''}
                  </span>
                  <div className="font-display text-4xl sm:text-5xl font-extrabold text-[#1F2430] tracking-tight">
                    {currentPrompt.word}
                  </div>
                </div>
              </PrivacyCurtain>
            )}
          </div>

          {/* Got It / Skip / Missed Controls + Quick AwardPoints */}
          <div className="cardstock-card rounded-2xl p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={handleGotIt}
                className="inline-flex items-center justify-center gap-2 py-3.5 px-4 rounded-xl font-bold text-sm text-white bg-[#047857] hover:bg-[#065F46] shadow-xs transition"
              >
                <CheckCircle2 className="w-5 h-5" />
                Got It! (+1 pt)
              </button>
              <button
                type="button"
                onClick={() => drawPromptFromCategory(selectedCategory)}
                className="inline-flex items-center justify-center gap-2 py-3.5 px-4 rounded-xl font-bold text-sm text-[#1F2430] bg-white border-2 border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
              >
                <SkipForward className="w-4 h-4" />
                Skip / New Word
              </button>
              <button
                type="button"
                onClick={handleMissed}
                className="inline-flex items-center justify-center gap-2 py-3.5 px-4 rounded-xl font-bold text-sm text-white bg-[#BE123C] hover:bg-[#9F1239] shadow-xs transition"
              >
                <XCircle className="w-5 h-5" />
                Missed / Reveal
              </button>
            </div>

            {players.length > 0 && (
              <div className="pt-3 border-t border-[#E5DFD3] space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-extrabold uppercase tracking-wider text-[#525B6E]">
                    Award &ldquo;Got It!&rdquo; Point To:
                  </p>
                  {gotItStreak >= 2 && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]">
                      <Sparkles className="w-3 h-3" />
                      {gotItStreak}× Streak!
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {players.map((p) => {
                    const color = getMarkerColor(p.colorId);
                    const isSelected = p.id === selectedAwardPlayerId;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setSelectedAwardPlayerId(p.id);
                          playClick(soundEnabled);
                        }}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border-2 transition ${
                          isSelected
                            ? 'bg-[#1F2430] text-white border-[#1F2430]'
                            : 'bg-white text-[#1F2430] border-[#E5DFD3] hover:bg-[#FAF7F2]'
                        }`}
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full"
                          style={{ backgroundColor: color.hex }}
                        />
                        {p.name} ({p.score})
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {!revealedToTable && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setRevealedToTable(true)}
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#525B6E] hover:text-[#1F2430]"
                >
                  <Eye className="w-3.5 h-3.5" />
                  Reveal word to whole table
                </button>
              </div>
            )}
          </div>

          {/* Virtual 2–4 Team Pictionary Board Track */}
          <div className="cardstock-card rounded-2xl p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-base font-bold text-[#1F2430]">
                  Virtual Pictionary Track (2–4 Teams)
                </h3>
                <p className="text-xs text-[#525B6E]">
                  Start on AP (Opening All Play), then roll &amp; advance +{dieValue} only after a
                  correct guess!
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="inline-flex rounded-lg border border-[#D3C9B8] bg-[#FAF7F2] p-0.5">
                  {([2, 3, 4] as const).map((cnt) => (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() => {
                        setTeamCount(cnt);
                        playClick(soundEnabled);
                      }}
                      className={`px-2 py-1 rounded-md text-[11px] font-bold transition ${
                        teamCount === cnt
                          ? 'bg-[#1F2430] text-white'
                          : 'text-[#1F2430] hover:bg-white'
                      }`}
                    >
                      {cnt}T
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setTeamPositions({ teamA: 0, teamB: 0, teamC: 0, teamD: 0 });
                    setWinningTeam(null);
                    playClick(soundEnabled);
                  }}
                  className="p-1.5 rounded-lg bg-white text-[#1F2430] border border-[#D3C9B8] hover:bg-[#F5EFE6]"
                  title="Reset track"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {activeTeams.map((team) => (
                <button
                  key={team.key}
                  type="button"
                  onClick={() => advanceTeamOnTrack(team.key, dieValue)}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold text-white transition shadow-xs"
                  style={{ backgroundColor: team.bg }}
                >
                  {team.label} +{dieValue}
                </button>
              ))}
            </div>

            {teamsAtFinish.length > 0 && !winningTeam && (
              <div className="rounded-xl bg-[#FFFBEB] border border-[#FDE68A] p-3 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#92400E]">
                  🏁 On Finish Square! Guess the final word (or another team&apos;s All Play) to win:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {teamsAtFinish.map((team) => (
                    <button
                      key={team.key}
                      type="button"
                      onClick={() => {
                        setWinningTeam(team.key);
                        playChime(soundEnabled);
                      }}
                      className="px-3 py-1 rounded-lg text-xs font-bold text-white bg-[#047857] hover:bg-[#065F46]"
                    >
                      🏆 {team.label} Wins!
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-6 sm:grid-cols-12 gap-1.5">
              {TRACK_SQUARES.map((sq) => {
                const sqCat = PICTIONARY_CATEGORY_MAP[sq.category];
                return (
                  <button
                    key={sq.index}
                    type="button"
                    onClick={() => drawPromptFromCategory(sq.category)}
                    title={`Click to draw a ${sqCat.name} prompt`}
                    className="rounded-lg p-1.5 text-center border flex flex-col items-center justify-between min-h-[54px] hover:brightness-95 transition"
                    style={{
                      backgroundColor: sqCat.softBg,
                      borderColor: sqCat.borderHex,
                      color: sqCat.softText,
                    }}
                  >
                    <span className="text-[10px] font-extrabold leading-tight">{sq.label}</span>
                    <div className="flex flex-wrap items-center justify-center gap-0.5 mt-1">
                      {activeTeams.map(
                        (team) =>
                          teamPositions[team.key] === sq.index && (
                            <span
                              key={team.key}
                              className="w-4 h-4 rounded-full text-white text-[9px] font-extrabold flex items-center justify-center shadow-xs"
                              style={{ backgroundColor: team.bg }}
                              title={team.label}
                            >
                              {team.short}
                            </span>
                          )
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* RIGHT: Synchronized 60-Second Timer + Recent Sketches */}
        <div className="lg:col-span-5 space-y-5">
          <SyncedCircularClock
            totalSeconds={timerTotal}
            remainingSeconds={timerRemaining}
            running={timerRunning}
            finished={timerFinished}
            label="60-Second Pictionary Timer"
            canControl={true}
            onStart={() => startSketchTimer()}
            onPause={pauseSketchTimer}
            onReset={() => resetSketchTimer()}
            onSelectPreset={(sec) => resetSketchTimer(sec)}
          />

          {recentResults.length > 0 && (
            <div className="cardstock-card rounded-2xl p-5">
              <h3 className="font-display text-base font-bold text-[#1F2430] mb-2.5">
                Recent Rounds
              </h3>
              <div className="space-y-1.5">
                {recentResults.map((item, idx) => {
                  const meta = PICTIONARY_CATEGORY_MAP[item.category];
                  return (
                    <div
                      key={`${item.word}-${idx}`}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#EDE7DC] text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="px-1.5 py-0.5 rounded text-[10px] font-extrabold"
                          style={{
                            backgroundColor: meta.softBg,
                            color: meta.softText,
                            border: `1px solid ${meta.borderHex}`,
                          }}
                        >
                          {meta.shortLabel}
                        </span>
                        <span className="font-bold text-[#1F2430] truncate">{item.word}</span>
                      </div>
                      <span
                        className={`shrink-0 font-extrabold ${
                          item.hit ? 'text-[#047857]' : 'text-[#BE123C]'
                        }`}
                      >
                        {item.hit ? '✓ Guessed' : '✗ Missed'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default PictionaryCompanion;
