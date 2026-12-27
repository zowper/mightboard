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
  Clock,
  Play,
  Pause,
  Timer as TimerIcon,
  BellRing,
  Radio,
  Users,
  Palette,
  Flag,
  BookmarkCheck,
} from 'lucide-react';
import type { GameCompanionProps } from '../../types/game';
import {
  ChoicePills,
  CollapsiblePanel,
  CompactScoreStrip,
  ConfirmButton,
  GameStepBar,
  GuestSyncCard,
  OptionsDisclosure,
  PassPhoneCard,
  PrimaryButton,
  RoundEndCard,
  SecondaryButton,
  StageCard,
} from '../../components/GameFlow';
import { formatTimerClock } from '../../components/TimerWidget';
import { useGameSync } from '../../hooks/useGameSync';
import { useLeaderboard } from '../../context/LeaderboardContext';
import {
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

type PictionaryPlayMode = 'classic' | 'coop';
type PictionaryCoopSubMode = 'relay' | 'blitz-5' | 'blitz-10';

interface CoopHistoryEntry {
  word: string;
  category: PictionaryCategoryId;
  sketcher: string;
  solved: boolean;
}

interface PictionaryCoopState {
  subMode: PictionaryCoopSubMode;
  solved: number;
  passes: number;
  streak: number;
  bestStreak: number;
  roundsPlayed: number;
  targetRounds: number | null;
  goal: number;
  finished: boolean;
  sketcherName: string;
  history: CoopHistoryEntry[];
}

const COOP_SUBMODE_META: Record<
  PictionaryCoopSubMode,
  {
    label: string;
    shortLabel: string;
    timerSecs: number;
    targetRounds: number | null;
    goal: number;
    description: string;
  }
> = {
  relay: {
    label: '10-Round Relay (60s × 10)',
    shortLabel: '10-Round Relay',
    timerSecs: 60,
    targetRounds: 10,
    goal: 8,
    description: '10 turns of 60 seconds each, rotating the Sketcher. Goal: 8+ words solved!',
  },
  'blitz-5': {
    label: '5-Min Speed Blitz',
    shortLabel: '5-Min Blitz',
    timerSecs: 300,
    targetRounds: null,
    goal: 15,
    description: 'One shared 5-minute sprint — sketch & solve as fast as you can! Goal: 15+ words!',
  },
  'blitz-10': {
    label: '10-Min Speed Blitz',
    shortLabel: '10-Min Blitz',
    timerSecs: 600,
    targetRounds: null,
    goal: 15,
    description: 'One shared 10-minute marathon sprint — rack up a massive team total! Goal: 15+ words!',
  },
};

const BLITZ_PRESETS = [
  { label: '3m', seconds: 180 },
  { label: '5m', seconds: 300 },
  { label: '8m', seconds: 480 },
  { label: '10m', seconds: 600 },
];

function getPictionaryCoopRank(
  solved: number,
  subMode: PictionaryCoopSubMode
): { title: string; subtitle: string; won: boolean } {
  if (subMode === 'relay') {
    if (solved >= 10)
      return {
        title: 'Sketch Telepathy Legends!',
        subtitle: 'A flawless 10/10 relay — every single sketch nailed under the clock!',
        won: true,
      };
    if (solved >= 8)
      return {
        title: 'Clock Beaters!',
        subtitle: 'Goal smashed! Your team’s visual shorthand is unstoppable.',
        won: true,
      };
    if (solved >= 6)
      return {
        title: 'Doodle Dynamos!',
        subtitle: 'So close to beating the clock — one hot streak away from victory!',
        won: false,
      };
    if (solved >= 4)
      return {
        title: 'Warm-Up Artists',
        subtitle: 'Solid teamwork! Keep those strokes bold and simple next run.',
        won: false,
      };
    return {
      title: 'Abstract Expressionists',
      subtitle: 'Picasso would be proud — even if nobody knew what that squiggle was!',
      won: false,
    };
  }
  if (solved >= 20)
    return {
      title: 'Lightning Sketch Legends!',
      subtitle: '20+ words in a single blitz — pure whiteboard magic!',
      won: true,
    };
  if (solved >= 15)
    return {
      title: 'Speed Blitz Champions!',
      subtitle: 'You beat the 15-word blitz goal with serious teamwork!',
      won: true,
    };
  if (solved >= 10)
    return {
      title: 'Rapid-Fire Illustrators!',
      subtitle: 'Great pace! Just a few more quick guesses to clear the 15-word target.',
      won: false,
    };
  if (solved >= 5)
    return {
      title: 'Speed Doodlers',
      subtitle: 'Nice rhythm — skip tricky prompts quickly to keep the momentum rolling!',
      won: false,
    };
  return {
    title: 'Warming Up the Markers',
    subtitle: 'Shake off the rust, grab fresh markers, and dive into another blitz!',
    won: false,
  };
}

interface SyncedSketchTimer {
  running: boolean;
  endAtMs: number | null;
  remainingSeconds: number;
  totalSeconds: number;
  finished: boolean;
  syncedAtMs: number;
}

interface PictionaryPublicState {
  playMode: PictionaryPlayMode;
  coop: PictionaryCoopState;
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
        <div className="mt-4 flex items-center gap-2.5 w-full justify-center">
          {!running ? (
            <button
              type="button"
              onClick={onStart}
              className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl font-bold text-sm text-white bg-[#C2410C] hover:bg-[#9A3412] shadow-sm transition min-w-[132px]"
            >
              <Play className="w-4 h-4 fill-current" />
              {finished
                ? 'Restart'
                : remainingSeconds < totalSeconds
                  ? 'Resume'
                  : `Start ${totalSeconds >= 60 ? formatTimerClock(totalSeconds) : `${totalSeconds}s`}`}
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
      )}
    </div>
  );
}

type TurnStep = 'peek' | 'sketch' | 'result';

const PictionaryCompanion: React.FC<GameCompanionProps> = ({
  game,
  players,
  awardPoints,
  soundEnabled,
}) => {
  const sync = useGameSync<PictionaryPublicState, PictionaryPrivateState>(game.id);
  const { addEntry } = useLeaderboard();

  const [turnStep, setTurnStep] = useState<TurnStep>('peek');
  const [lastOutcome, setLastOutcome] = useState<'hit' | 'miss' | null>(null);
  const [playMode, setPlayMode] = useState<PictionaryPlayMode>('classic');
  const [coopSubMode, setCoopSubMode] = useState<PictionaryCoopSubMode>('relay');
  const [coopSolved, setCoopSolved] = useState(0);
  const [coopPasses, setCoopPasses] = useState(0);
  const [coopStreak, setCoopStreak] = useState(0);
  const [coopBestStreak, setCoopBestStreak] = useState(0);
  const [coopRoundsPlayed, setCoopRoundsPlayed] = useState(0);
  const [coopFinished, setCoopFinished] = useState(false);
  const [coopSketcherIdx, setCoopSketcherIdx] = useState(0);
  const [coopHistory, setCoopHistory] = useState<CoopHistoryEntry[]>([]);
  const [savedCoopLeaderboard, setSavedCoopLeaderboard] = useState(false);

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
  const [peekMode, setPeekMode] = useState<'hold' | 'tap'>('hold');
  const [curtainKey, setCurtainKey] = useState(0);
  const [revealedToTable, setRevealedToTable] = useState(false);

  // Live Multi-Phone Picturist(s) & All Play Toggle (Zero-leak: only selected Picturists see prompt!)
  const [picturistMemberIds, setPicturistMemberIds] = useState<string[]>([]);
  const [manualAllPlay, setManualAllPlay] = useState<boolean>(false);
  const [hideOwnPrompt, setHideOwnPrompt] = useState<boolean>(false);
  const [sketchPeekOpen, setSketchPeekOpen] = useState<boolean>(false);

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
        if (playMode === 'coop' && coopSubMode !== 'relay') {
          setCoopFinished(true);
        }
      }
    }, 250);
    return () => window.clearInterval(id);
  }, [timerRunning, timerEndAtMs, playMode, coopSubMode]);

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

  const cancelPreview = useCallback(() => {
    if (previewTimerRef.current !== null) {
      window.clearInterval(previewTimerRef.current);
      previewTimerRef.current = null;
    }
    setPreviewSecs(null);
  }, []);

  const drawPromptFromCategory = useCallback(
    (cat: PictionaryCategoryId, silent = false) => {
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

      setSelectedCategory(cat);
      setRevealedToTable(false);
      setHideOwnPrompt(false);
      setSketchPeekOpen(false);
      setCurtainKey((k) => k + 1);
      if (!silent) playClick(soundRef.current);
    },
    [decks, cursors]
  );

  const isAllPlayActive =
    playMode === 'classic' &&
    (manualAllPlay || currentPrompt.category === 'AP' || !!currentPrompt.allPlayTriangle);

  const coopMeta = COOP_SUBMODE_META[coopSubMode];
  const coopActiveSketcherName = useMemo(() => {
    if (sync.isLiveRoom && sync.members.length > 0) {
      const active = sync.members.find((m) => picturistMemberIds.includes(m.id));
      return active?.name ?? sync.members[0].name;
    }
    if (players.length > 0) {
      return players[coopSketcherIdx % players.length].name;
    }
    return 'Active Sketcher';
  }, [sync.isLiveRoom, sync.members, picturistMemberIds, players, coopSketcherIdx]);

  const rotateCoopSketcher = useCallback(() => {
    if (sync.isLiveRoom && sync.members.length >= 2) {
      setPicturistMemberIds((prev) => {
        const primary = prev[0] ?? sync.members[0].id;
        const idx = sync.members.findIndex((m) => m.id === primary);
        const next = sync.members[(idx + 1) % sync.members.length];
        return [next.id];
      });
    } else if (players.length >= 2) {
      setCoopSketcherIdx((i) => (i + 1) % players.length);
    }
  }, [sync.isLiveRoom, sync.members, players.length]);

  const resetCoopRun = useCallback(
    (nextSubMode: PictionaryCoopSubMode = coopSubMode) => {
      const meta = COOP_SUBMODE_META[nextSubMode];
      cancelPreview();
      setCoopSubMode(nextSubMode);
      setCoopSolved(0);
      setCoopPasses(0);
      setCoopStreak(0);
      setCoopBestStreak(0);
      setCoopRoundsPlayed(0);
      setCoopFinished(false);
      setCoopHistory([]);
      setSavedCoopLeaderboard(false);
      resetSketchTimer(meta.timerSecs);
      setTurnStep('peek');
      setLastOutcome(null);
      if (sync.isLiveRoom && sync.members.length > 0 && picturistMemberIds.length > 1) {
        setPicturistMemberIds([picturistMemberIds[0]]);
      }
      drawPromptFromCategory(selectedCategory, true);
      playClick(soundRef.current);
    },
    [
      coopSubMode,
      cancelPreview,
      resetSketchTimer,
      sync.isLiveRoom,
      sync.members.length,
      picturistMemberIds,
      drawPromptFromCategory,
      selectedCategory,
    ]
  );

  const handlePlayModeSwitch = (nextMode: PictionaryPlayMode) => {
    if (nextMode === playMode) return;
    setPlayMode(nextMode);
    cancelPreview();
    if (nextMode === 'coop') {
      const meta = COOP_SUBMODE_META[coopSubMode];
      setCoopSolved(0);
      setCoopPasses(0);
      setCoopStreak(0);
      setCoopBestStreak(0);
      setCoopRoundsPlayed(0);
      setCoopFinished(false);
      setCoopHistory([]);
      setSavedCoopLeaderboard(false);
      resetSketchTimer(meta.timerSecs);
      if (sync.isLiveRoom && sync.members.length > 0 && picturistMemberIds.length > 1) {
        setPicturistMemberIds([picturistMemberIds[0]]);
      }
    } else {
      resetSketchTimer(60);
    }
    setTurnStep('peek');
    setLastOutcome(null);
    playClick(soundEnabled);
  };

  const handleCoopSolved = useCallback(() => {
    if (coopFinished) return;
    cancelPreview();
    const nextSolved = coopSolved + 1;
    const nextStreak = coopStreak + 1;
    const nextRounds = coopRoundsPlayed + 1;
    setCoopSolved(nextSolved);
    setCoopStreak(nextStreak);
    setCoopBestStreak((b) => Math.max(b, nextStreak));
    setCoopRoundsPlayed(nextRounds);
    setCoopHistory((prev) => [
      {
        word: currentPrompt.word,
        category: currentPrompt.category,
        sketcher: coopActiveSketcherName,
        solved: true,
      },
      ...prev.slice(0, 29),
    ]);
    playChime(soundRef.current);

    if (coopSubMode === 'relay') {
      resetSketchTimer(60);
      rotateCoopSketcher();
      if (nextRounds >= 10) {
        setCoopFinished(true);
        setTurnStep('result');
        window.setTimeout(() => playChime(soundRef.current), 220);
        return;
      }
      setTurnStep('peek');
    } else {
      rotateCoopSketcher();
    }
    drawPromptFromCategory(selectedCategory, true);
  }, [
    coopFinished,
    cancelPreview,
    coopSolved,
    coopStreak,
    coopRoundsPlayed,
    currentPrompt.word,
    currentPrompt.category,
    coopActiveSketcherName,
    coopSubMode,
    resetSketchTimer,
    rotateCoopSketcher,
    drawPromptFromCategory,
    selectedCategory,
  ]);

  const handleCoopSkip = useCallback(() => {
    if (coopFinished) return;
    cancelPreview();
    const nextRounds = coopRoundsPlayed + 1;
    setCoopPasses((p) => p + 1);
    setCoopStreak(0);
    setCoopRoundsPlayed(nextRounds);
    setCoopHistory((prev) => [
      {
        word: currentPrompt.word,
        category: currentPrompt.category,
        sketcher: coopActiveSketcherName,
        solved: false,
      },
      ...prev.slice(0, 29),
    ]);
    playClick(soundRef.current);

    if (coopSubMode === 'relay') {
      resetSketchTimer(60);
      rotateCoopSketcher();
      if (nextRounds >= 10) {
        setCoopFinished(true);
        setTurnStep('result');
        return;
      }
      setTurnStep('peek');
    }
    drawPromptFromCategory(selectedCategory, true);
  }, [
    coopFinished,
    cancelPreview,
    coopRoundsPlayed,
    currentPrompt.word,
    currentPrompt.category,
    coopActiveSketcherName,
    coopSubMode,
    resetSketchTimer,
    rotateCoopSketcher,
    drawPromptFromCategory,
    selectedCategory,
  ]);

  const handleSaveCoopLeaderboard = () => {
    if (savedCoopLeaderboard) return;
    const rank = getPictionaryCoopRank(coopSolved, coopSubMode);
    const rosterNames =
      sync.isLiveRoom && sync.members.length > 0
        ? sync.members.map((m) => m.name)
        : players.length > 0
          ? players.map((p) => p.name)
          : ['Co-op Team'];
    addEntry({
      gameId: game.id,
      date: new Date().toISOString().slice(0, 10),
      players: rosterNames.map((name) => ({
        name,
        score: coopSolved,
        isWinner: rank.won,
      })),
      teamOrGroupScore: coopSolved,
      denominator: coopMeta.targetRounds ?? undefined,
      details: {
        mode: coopMeta.shortLabel,
        passes: coopPasses,
        bestStreak: coopBestStreak,
      },
      comment: `${coopMeta.shortLabel}: ${coopSolved} solved (${coopPasses} skipped, ${coopBestStreak}× best streak) — ${rank.title}`,
    });
    setSavedCoopLeaderboard(true);
    playChime(soundEnabled);
  };

  // Receive actions ONLY from designated active Picturist(s)
  useEffect(() => {
    if (!sync.isHost) return;
    sync.onAction((from, type) => {
      const allowed = picturistMemberIds.includes(from.id);
      if (!allowed) return;
      if (type === 'skip-word') {
        if (playMode === 'coop') {
          handleCoopSkip();
        } else {
          drawPromptFromCategory(selectedCategory);
        }
      } else if (type === 'coop-solved' && playMode === 'coop') {
        handleCoopSolved();
      } else if (type === 'start-timer') {
        startSketchTimer();
      } else if (type === 'pause-timer') {
        pauseSketchTimer();
      }
    });
  }, [
    sync,
    picturistMemberIds,
    playMode,
    selectedCategory,
    drawPromptFromCategory,
    handleCoopSolved,
    handleCoopSkip,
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
      activeNames.length > 0 ? activeNames.join(' & ') : sync.me?.name ?? 'Sketcher';

    const publicPayload: PictionaryPublicState = {
      playMode,
      coop: {
        subMode: coopSubMode,
        solved: coopSolved,
        passes: coopPasses,
        streak: coopStreak,
        bestStreak: coopBestStreak,
        roundsPlayed: coopRoundsPlayed,
        targetRounds: coopMeta.targetRounds,
        goal: coopMeta.goal,
        finished: coopFinished,
        sketcherName: coopActiveSketcherName,
        history: coopHistory,
      },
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
    playMode,
    coopSubMode,
    coopSolved,
    coopPasses,
    coopStreak,
    coopBestStreak,
    coopRoundsPlayed,
    coopMeta.targetRounds,
    coopMeta.goal,
    coopFinished,
    coopActiveSketcherName,
    coopHistory,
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
        setTurnStep('sketch');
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

  const handleMarkClassicOutcome = (outcome: 'hit' | 'miss') => {
    cancelPreview();
    pauseSketchTimer();
    setLastOutcome(outcome);
    setRevealedToTable(true);
    setTurnStep('result');
    if (outcome === 'hit') {
      playChime(soundEnabled);
    } else {
      playBuzzer(soundEnabled);
    }
  };

  const handleCommitClassicAndNext = () => {
    if (lastOutcome === 'hit') {
      setRecentResults((prev) => [
        { word: currentPrompt.word, category: currentPrompt.category, hit: true },
        ...prev.slice(0, 7),
      ]);
      setGotItStreak((s) => s + 1);
      setRoundCount((r) => r + 1);
      if (selectedAwardPlayerId) {
        awardPoints(
          selectedAwardPlayerId,
          1,
          `Pictionary (${currentPrompt.category}: ${currentPrompt.word})`
        );
      }
    } else if (lastOutcome === 'miss') {
      setRecentResults((prev) => [
        { word: currentPrompt.word, category: currentPrompt.category, hit: false },
        ...prev.slice(0, 7),
      ]);
      setGotItStreak(0);
      setRoundCount((r) => r + 1);
    }
    resetSketchTimer();
    setLastOutcome(null);
    setTurnStep('peek');
    drawPromptFromCategory(selectedCategory);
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
        <GuestSyncCard
          title="Syncing Pictionary…"
          message="Waiting for Host to pick the category and Sketcher."
        />
      );
    }

    const catMeta = PICTIONARY_CATEGORY_MAP[pub.selectedCategory];
    const amPicturist = !!priv?.isPicturist && !!priv.prompt;
    const guestTeams = TEAM_META.slice(0, pub.teamCount);
    const isGuestCoop = pub.playMode === 'coop';
    const guestCoop = pub.coop;
    const guestCoopMeta = COOP_SUBMODE_META[guestCoop.subMode];
    const guestCoopRank = getPictionaryCoopRank(guestCoop.solved, guestCoop.subMode);

    return (
      <div className="space-y-3.5">
        {/* Compact Guest Status Strip */}
        <CompactScoreStrip
          left={isGuestCoop ? guestCoopMeta.shortLabel : `Round ${pub.roundCount}`}
          items={[
            { label: catMeta.shortLabel, value: catMeta.name, tone: 'amber' },
            {
              label: 'Sketcher',
              value: isGuestCoop ? guestCoop.sketcherName : pub.picturistNamesLabel,
              tone: 'neutral',
            },
            ...(isGuestCoop
              ? [
                  {
                    label: 'Solved',
                    value: `${guestCoop.solved}/${guestCoop.goal}+`,
                    tone: 'emerald' as const,
                  },
                ]
              : []),
          ]}
          right={
            !isGuestCoop && pub.allPlayActive ? (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-[#FFF1F2] text-[#9F1239] border border-[#FECDD3]">
                ALL PLAY
              </span>
            ) : undefined
          }
        />

        {/* Guest Co-op Finish Banner */}
        {isGuestCoop && guestCoop.finished && (
          <div className="rounded-2xl bg-[#ECFDF5] border-2 border-[#059669] p-5 text-center space-y-1.5">
            <div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#065F46]">
              <Trophy className="w-4 h-4" />
              Co-op Complete • {guestCoop.solved} Solved
            </div>
            <h3 className="font-display text-2xl font-extrabold text-[#1F2430]">
              {guestCoopRank.title}
            </h3>
            <p className="text-sm text-[#525B6E]">{guestCoopRank.subtitle}</p>
          </div>
        )}

        {!isGuestCoop && pub.winningTeam && (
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
                    {pub.allPlayActive ? '▶ ALL PLAY — YOUR PROMPT' : '🎨 YOU ARE THE SKETCHER!'}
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
                      {isGuestCoop ? 'Start Co-op Clock' : 'Start 60s Timer'}
                    </button>
                  )}
                  {isGuestCoop && !guestCoop.finished && (
                    <button
                      type="button"
                      onClick={() => sync.sendAction('coop-solved')}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-[#047857] hover:bg-[#065F46]"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Guessed It! (+1)
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => sync.sendAction('skip-word')}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold bg-white text-[#1F2430] border border-[#D3C9B8] hover:bg-[#F5EFE6]"
                  >
                    <SkipForward className="w-3.5 h-3.5" />
                    {isGuestCoop ? 'Skip / Miss' : 'Skip / New Word'}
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

            {/* Virtual Track (Classic) OR Co-op Team History (Co-op) */}
            {!isGuestCoop ? (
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
            ) : (
              guestCoop.history.length > 0 && (
                <div className="cardstock-card rounded-2xl p-5">
                  <h3 className="font-display text-base font-bold text-[#1F2430] mb-2.5">
                    Co-op Run History ({guestCoop.solved} Solved)
                  </h3>
                  <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
                    {guestCoop.history.map((item, idx) => {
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
                            <span className="text-[11px] text-[#525B6E] truncate">
                              · {item.sketcher}
                            </span>
                          </div>
                          <span
                            className={`shrink-0 font-extrabold ${
                              item.solved ? 'text-[#047857]' : 'text-[#BE123C]'
                            }`}
                          >
                            {item.solved ? '✓ Solved' : '↷ Skipped'}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )
            )}
          </div>

          <div className="lg:col-span-5 space-y-5">
            <SyncedCircularClock
              totalSeconds={pub.timer.totalSeconds}
              remainingSeconds={guestRemaining}
              running={pub.timer.running}
              finished={guestFinished}
              label={
                isGuestCoop
                  ? `${guestCoopMeta.shortLabel} Clock`
                  : '60-Second Pictionary Timer'
              }
              canControl={false}
            />

            {!isGuestCoop && pub.recentResults.length > 0 && (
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
      .join(' & ') || 'Sketcher';

  const coopRank = getPictionaryCoopRank(coopSolved, coopSubMode);
  const stepIndex = turnStep === 'peek' ? 0 : turnStep === 'sketch' ? 1 : 2;
  const activeMarkerColor =
    currentPrompt.category === 'P'
      ? ('marigold' as const)
      : currentPrompt.category === 'O'
        ? ('cobalt' as const)
        : currentPrompt.category === 'D'
          ? ('emerald' as const)
          : ('coral' as const);

  return (
    <div className="space-y-3">
      {/* Compact 1-Line Status Strip */}
      <CompactScoreStrip
        left={
          playMode === 'coop'
            ? coopMeta.targetRounds
              ? `Relay ${Math.min(coopRoundsPlayed + (coopFinished ? 0 : 1), coopMeta.targetRounds)}/${coopMeta.targetRounds}`
              : coopMeta.shortLabel
            : `Round ${roundCount}`
        }
        items={
          playMode === 'coop'
            ? [
                { label: 'Solved', value: `${coopSolved}/${coopMeta.goal}+`, tone: 'emerald' },
                { label: 'Streak', value: `${coopStreak}×`, tone: 'amber' },
                { label: 'Sketcher', value: coopActiveSketcherName, tone: 'neutral' },
              ]
            : [
                ...(gotItStreak >= 2
                  ? [{ label: 'Streak', value: `${gotItStreak}×`, tone: 'amber' as const }]
                  : []),
                ...(isAllPlayActive
                  ? [{ label: 'Mode', value: 'ALL PLAY', tone: 'coral' as const }]
                  : [{ label: 'Category', value: catMeta.shortLabel, tone: 'neutral' as const }]),
              ]
        }
        right={
          sync.isLiveRoom ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
              <Radio className="w-3 h-3" />
              {sync.members.length}
            </span>
          ) : undefined
        }
      />

      {/* 3-Step Turn Wizard Bar */}
      <GameStepBar
        steps={['Peek Prompt', `${formatTimerClock(timerTotal)} Sketch`, 'Result & Next']}
        currentStep={stepIndex}
        accentColor={game.accentColor}
        onBack={
          turnStep === 'sketch'
            ? () => {
                pauseSketchTimer();
                setTurnStep('peek');
              }
            : turnStep === 'result' && !coopFinished
              ? () => {
                  setRevealedToTable(false);
                  setLastOutcome(null);
                  setTurnStep('sketch');
                }
              : undefined
        }
      />

      {/* Finish Winner Banner (Classic Teams Track) */}
      {playMode === 'classic' && winningTeam && (
        <RoundEndCard
          eyebrow="Track Champion"
          title={`🏆 ${TEAM_META.find((t) => t.key === winningTeam)?.label} Wins Pictionary!`}
          tone="emerald"
          primaryAction={{
            label: 'New Track Race',
            onClick: () => {
              setWinningTeam(null);
              setTeamPositions({ teamA: 0, teamB: 0, teamC: 0, teamD: 0 });
              setTurnStep('peek');
              drawPromptFromCategory('AP');
            },
            icon: <RotateCcw className="w-4 h-4" />,
          }}
        />
      )}

      {/* Co-op Finish Rank Banner */}
      {playMode === 'coop' && coopFinished && (
        <RoundEndCard
          eyebrow={`${coopMeta.shortLabel} · ${coopSolved} Solved · Best ${coopBestStreak}× Streak`}
          title={coopRank.title}
          detail={coopRank.subtitle}
          tone={coopRank.won ? 'emerald' : 'amber'}
          hideHallOfFame
          primaryAction={{
            label: `Play Fresh ${coopMeta.shortLabel}`,
            onClick: () => resetCoopRun(coopSubMode),
            icon: <RotateCcw className="w-4 h-4" />,
          }}
          secondaryAction={{
            label: savedCoopLeaderboard ? 'Saved!' : 'Save to Leaderboard',
            onClick: handleSaveCoopLeaderboard,
            icon: <BookmarkCheck className="w-4 h-4" />,
            disabled: savedCoopLeaderboard,
          }}
        />
      )}

      {/* STEP 1: PEEK PROMPT */}
      {turnStep === 'peek' && !coopFinished && (
        <div className="space-y-3">
          {/* Compact Category Chip Strip */}
          <div className="flex flex-wrap items-center gap-1.5">
            {PICTIONARY_CATEGORIES.map((cat) => {
              const active = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => drawPromptFromCategory(cat.id)}
                  className="px-3 py-1.5 rounded-xl text-xs font-extrabold border-2 transition"
                  style={{
                    backgroundColor: active ? cat.buttonBg : cat.softBg,
                    color: active ? '#FFFFFF' : cat.softText,
                    borderColor: active ? cat.buttonBg : cat.borderHex,
                  }}
                >
                  {cat.shortLabel} · {cat.name.split('/')[0].trim()}{' '}
                  <span className="opacity-75">({PICTIONARY_PROMPTS_BY_CATEGORY[cat.id].length})</span>
                </button>
              );
            })}
          </div>

          {sync.isLiveRoom && !hostCanSeePrompt ? (
            <StageCard
              eyebrow={catMeta.name}
              title={`Prompt Sent to ${activePicturistNames}`}
              hint="Hidden on your screen so you can guess fairly!"
              accentColor={catMeta.hex}
            >
              <div className="py-2 text-center">
                {previewSecs !== null && (
                  <span className="inline-block px-3 py-1 rounded-full text-xs font-extrabold bg-[#FFF7ED] text-[#9A3412] border border-[#FED7AA]">
                    5s Preview: {previewSecs}s…
                  </span>
                )}
              </div>
            </StageCard>
          ) : sync.isLiveRoom && sync.myPrivate?.prompt ? (
            <StageCard
              eyebrow={isAllPlayActive ? '▶ ALL PLAY — YOUR PROMPT' : '🎨 YOU ARE THE SKETCHER'}
              title={catMeta.name}
              accentColor={catMeta.hex}
              headerAction={
                <SecondaryButton
                  size="sm"
                  variant="outline"
                  icon={hideOwnPrompt ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  onClick={() => setHideOwnPrompt((h) => !h)}
                >
                  {hideOwnPrompt ? 'Show' : 'Hide'}
                </SecondaryButton>
              }
            >
              {hideOwnPrompt ? (
                <div className="py-5 text-center text-sm font-bold text-[#525B6E]">Prompt hidden</div>
              ) : (
                <div className="whiteboard-frame rounded-xl py-6 px-4 text-center">
                  <div className="font-display text-3xl sm:text-4xl font-extrabold text-[#1F2430]">
                    {sync.myPrivate.prompt.word}
                  </div>
                </div>
              )}
            </StageCard>
          ) : (
            <PassPhoneCard
              mode={peekMode}
              markerColorId={activeMarkerColor}
              stepBadge={isAllPlayActive ? '▶ ALL PLAY' : catMeta.name}
              title="Sketcher Eyes Only"
              hint="Peek privately, then start the sketch clock."
              revealLabel={peekMode === 'hold' ? 'Hold to Peek Prompt' : 'Tap to Peek Prompt'}
              doneLabel="Hide Prompt"
              resetKey={curtainKey}
            >
              <div className="text-center py-2">
                <span
                  className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-extrabold uppercase mb-2 border"
                  style={{
                    backgroundColor: catMeta.softBg,
                    color: catMeta.softText,
                    borderColor: catMeta.borderHex,
                  }}
                >
                  {catMeta.name}
                </span>
                <div className="font-display text-3xl sm:text-4xl font-extrabold text-[#1F2430] tracking-tight">
                  {currentPrompt.word}
                </div>
              </div>
            </PassPhoneCard>
          )}

          {/* Primary CTA to launch Step 2 */}
          <div className="flex items-center gap-2">
            <PrimaryButton
              tone="amber"
              size="lg"
              className="flex-1"
              icon={<Play className="w-5 h-5 fill-current" />}
              onClick={() => {
                cancelPreview();
                setTurnStep('sketch');
                startSketchTimer(timerTotal);
              }}
            >
              Start {formatTimerClock(timerTotal)} Sketch
            </PrimaryButton>
            <SecondaryButton
              size="lg"
              variant="outline"
              icon={<SkipForward className="w-4 h-4" />}
              onClick={() => drawPromptFromCategory(selectedCategory)}
              title="Skip to new word"
            >
              Skip
            </SecondaryButton>
          </div>
        </div>
      )}

      {/* STEP 2: 60s SKETCH CLOCK */}
      {turnStep === 'sketch' && !coopFinished && (
        <div className="space-y-3">
          <SyncedCircularClock
            totalSeconds={timerTotal}
            remainingSeconds={timerRemaining}
            running={timerRunning}
            finished={timerFinished}
            label={
              playMode === 'coop'
                ? `${coopMeta.shortLabel} · ${coopActiveSketcherName}`
                : `${catMeta.name} Sketch Clock`
            }
            canControl={true}
            onStart={() => startSketchTimer()}
            onPause={pauseSketchTimer}
            onReset={() => resetSketchTimer()}
          />

          {/* Quick Zero-Leak Mid-Sketch Peek (essential for Speed Blitz & quick reminders) */}
          {hostCanSeePrompt ? (
            <div className="cardstock-card rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-2.5">
              <div className="min-w-0 flex-1">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#525B6E] block">
                  {playMode === 'coop' && coopSubMode !== 'relay'
                    ? `Current Word · ${coopActiveSketcherName}`
                    : `${catMeta.name} Prompt`}
                </span>
                {sketchPeekOpen ? (
                  <span className="font-display text-xl sm:text-2xl font-extrabold text-[#1F2430] break-words">
                    {currentPrompt.word}
                  </span>
                ) : (
                  <span className="text-xs font-semibold text-[#525B6E]">
                    Hidden from guessers — hold or tap to peek
                  </span>
                )}
              </div>
              <button
                type="button"
                onPointerDown={() => {
                  if (peekMode === 'hold') setSketchPeekOpen(true);
                }}
                onPointerUp={() => {
                  if (peekMode === 'hold') setSketchPeekOpen(false);
                }}
                onPointerLeave={() => {
                  if (peekMode === 'hold') setSketchPeekOpen(false);
                }}
                onClick={() => {
                  if (peekMode === 'tap') {
                    setSketchPeekOpen((v) => !v);
                    playClick(soundEnabled);
                  }
                }}
                className="select-none touch-none inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold bg-[#FAF7F2] text-[#1F2430] border border-[#D3C9B8] hover:bg-[#EFE7DA] transition shrink-0"
              >
                {sketchPeekOpen ? (
                  <>
                    <EyeOff className="w-3.5 h-3.5" />
                    {peekMode === 'hold' ? 'Peeking…' : 'Hide Word'}
                  </>
                ) : (
                  <>
                    <Eye className="w-3.5 h-3.5 text-[#C2410C]" />
                    {peekMode === 'hold' ? 'Hold to Peek' : 'Peek Word'}
                  </>
                )}
              </button>
            </div>
          ) : (
            <div className="rounded-2xl px-4 py-2.5 bg-[#FAF7F2] border border-[#E5DFD3] text-center text-xs font-bold text-[#525B6E]">
              Secret prompt visible only on <strong className="text-[#1F2430]">{activePicturistNames}</strong>&apos;s phone
            </div>
          )}

          {/* Verdict / Speed Controls */}
          {playMode === 'coop' ? (
            <StageCard padding="compact">
              <div className="space-y-2.5">
                <div className="grid grid-cols-2 gap-2.5">
                  <PrimaryButton
                    tone="emerald"
                    size="lg"
                    fullWidth
                    icon={<CheckCircle2 className="w-5 h-5" />}
                    onClick={handleCoopSolved}
                  >
                    Guessed! (+1)
                  </PrimaryButton>
                  <SecondaryButton
                    variant="outline"
                    size="lg"
                    fullWidth
                    icon={<SkipForward className="w-4 h-4 text-[#BE123C]" />}
                    onClick={handleCoopSkip}
                  >
                    Skip / Miss
                  </SecondaryButton>
                </div>
                <div className="flex items-center justify-between text-xs pt-1">
                  <span className="font-bold text-[#525B6E]">
                    Sketcher: <strong className="text-[#1F2430]">{coopActiveSketcherName}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      pauseSketchTimer();
                      setCoopFinished(true);
                      setTurnStep('result');
                      playChime(soundEnabled);
                    }}
                    className="inline-flex items-center gap-1 font-bold text-[#9A3412] hover:underline"
                  >
                    <Flag className="w-3.5 h-3.5" />
                    Finish Run
                  </button>
                </div>
              </div>
            </StageCard>
          ) : (
            <div className="grid grid-cols-2 gap-2.5">
              <PrimaryButton
                tone="emerald"
                size="lg"
                fullWidth
                icon={<CheckCircle2 className="w-5 h-5" />}
                onClick={() => handleMarkClassicOutcome('hit')}
              >
                Got It! (+1)
              </PrimaryButton>
              <PrimaryButton
                tone="coral"
                size="lg"
                fullWidth
                icon={<XCircle className="w-5 h-5" />}
                onClick={() => handleMarkClassicOutcome('miss')}
              >
                Missed / Reveal
              </PrimaryButton>
            </div>
          )}
        </div>
      )}

      {/* STEP 3: RESULT & NEXT (Classic) */}
      {turnStep === 'result' && playMode === 'classic' && (
        <RoundEndCard
          eyebrow={catMeta.name}
          title={currentPrompt.word}
          detail={
            lastOutcome === 'hit'
              ? 'Nailed it! Confirm who gets +1 point and draw the next prompt.'
              : 'Time up or missed — ready for the next turn.'
          }
          tone={lastOutcome === 'hit' ? 'emerald' : 'coral'}
          hideHallOfFame
          primaryAction={{
            label: lastOutcome === 'hit' && players.length > 0 ? 'Award +1 & Next Prompt' : 'Next Prompt',
            onClick: handleCommitClassicAndNext,
            icon: <SkipForward className="w-4 h-4" />,
          }}
        >
          {lastOutcome === 'hit' && players.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E]">
                Award +1 Point To:
              </p>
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
        </RoundEndCard>
      )}

      {/* OPTIONS DISCLOSURE (Collapsed by Default) */}
      <OptionsDisclosure
        label="Options"
        summary={[
          playMode === 'coop' ? coopMeta.shortLabel : 'Classic',
          formatTimerClock(timerTotal),
          peekMode === 'hold' ? 'Hold Peek' : 'Tap Peek',
        ]}
      >
        <ChoicePills<PictionaryPlayMode>
          label="Play Mode"
          value={playMode}
          onChange={handlePlayModeSwitch}
          accentColor={game.accentColor}
          options={[
            { value: 'classic', label: 'Classic Teams' },
            { value: 'coop', label: 'Co-op: Beat the Clock' },
          ]}
        />

        {playMode === 'coop' && (
          <ChoicePills<PictionaryCoopSubMode>
            label="Co-op Format"
            value={coopSubMode}
            onChange={(subKey) => resetCoopRun(subKey)}
            size="sm"
            options={(Object.keys(COOP_SUBMODE_META) as PictionaryCoopSubMode[]).map((k) => ({
              value: k,
              label: COOP_SUBMODE_META[k].shortLabel,
            }))}
          />
        )}

        <ChoicePills<number>
          label="Timer Duration"
          value={timerTotal}
          onChange={(sec) => {
            resetSketchTimer(sec);
            playClick(soundEnabled);
          }}
          size="sm"
          options={(playMode === 'coop' && coopSubMode !== 'relay'
            ? BLITZ_PRESETS
            : SKETCH_PRESETS
          ).map((p) => ({ value: p.seconds, label: p.label }))}
        />

        {!sync.isLiveRoom && (
          <ChoicePills<'hold' | 'tap'>
            label="Peek Style"
            value={peekMode}
            onChange={(m) => {
              setPeekMode(m);
              playClick(soundEnabled);
            }}
            size="sm"
            options={[
              { value: 'hold', label: 'Hold to Peek' },
              { value: 'tap', label: 'Tap to Reveal' },
            ]}
          />
        )}

        <div className="flex flex-wrap gap-2 pt-2 border-t border-[#EDE7DC]">
          <SecondaryButton
            size="sm"
            variant={previewSecs !== null ? 'warm' : 'outline'}
            icon={<Clock className="w-3.5 h-3.5" />}
            onClick={startFiveSecondPreview}
          >
            {previewSecs !== null
              ? `5s Preview: ${previewSecs}s (Cancel)`
              : `5s Preview → ${formatTimerClock(timerTotal)} Clock`}
          </SecondaryButton>

          {playMode === 'classic' && (
            <SecondaryButton
              size="sm"
              variant={isAllPlayActive ? 'danger' : 'outline'}
              onClick={() => {
                setManualAllPlay((v) => !v);
                playClick(soundEnabled);
              }}
            >
              {isAllPlayActive ? '▶ All Play ON' : 'All Play OFF'}
            </SecondaryButton>
          )}

          {playMode === 'coop' && (
            <ConfirmButton
              label="Reset Run"
              confirmLabel="Confirm Reset?"
              icon={<RotateCcw className="w-3.5 h-3.5" />}
              onConfirm={() => resetCoopRun(coopSubMode)}
            />
          )}
        </div>

        {/* Co-op Local Sketcher Rotation */}
        {playMode === 'coop' && !sync.isLiveRoom && players.length > 0 && (
          <div className="pt-2 border-t border-[#EDE7DC] space-y-1.5">
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E]">
              Active Sketcher
            </div>
            <div className="flex flex-wrap gap-1.5">
              {players.map((p, idx) => {
                const active = idx === coopSketcherIdx % players.length;
                const col = getMarkerColor(p.colorId);
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setCoopSketcherIdx(idx);
                      playClick(soundEnabled);
                    }}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold border transition ${
                      active
                        ? 'bg-[#C2410C] text-white border-[#C2410C]'
                        : 'bg-white text-[#1F2430] border-[#D3C9B8]'
                    }`}
                  >
                    <span
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: active ? '#FFFFFF' : col.hex }}
                    />
                    {p.name}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Live Multi-Phone Picturist Selector */}
        {sync.isLiveRoom && sync.isHost && (
          <div className="pt-2 border-t border-[#EDE7DC] space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E] inline-flex items-center gap-1">
                <Users className="w-3.5 h-3.5" />
                {isAllPlayActive ? 'All-Play Sketchers' : 'Active Sketcher'}
              </span>
              {sync.members.length >= 2 && (
                <button
                  type="button"
                  onClick={rotatePicturist}
                  className="text-xs font-bold text-[#C2410C] hover:underline"
                >
                  Rotate →
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {sync.members.map((m) => {
                const color = getMarkerColor(m.colorId);
                const selected = picturistMemberIds.includes(m.id);
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => toggleMemberAsPicturist(m.id)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold border transition ${
                      selected
                        ? 'bg-[#1F2430] text-white border-[#1F2430]'
                        : 'bg-white text-[#1F2430] border-[#D3C9B8]'
                    }`}
                  >
                    <span
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: color.hex }}
                    />
                    {m.name}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </OptionsDisclosure>

      {/* BOARD TRACK & DIE DISCLOSURE (Classic Mode) */}
      {playMode === 'classic' && (
        <OptionsDisclosure
          label="Board Track & Die (Classic Race)"
          summary={[`${teamCount} Teams`, `Die: ${dieValue}`, 'Start → Finish']}
          icon={<Dices className="w-4 h-4 text-[#C2410C]" />}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <PrimaryButton
              size="sm"
              tone="ink"
              disabled={rollingDie}
              icon={<Dices className="w-4 h-4" />}
              onClick={rollDieOnly}
              className={rollingDie ? 'animate-wobble' : ''}
            >
              Roll Die: {dieValue}
            </PrimaryButton>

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
              <ConfirmButton
                label="Reset Track"
                confirmLabel="Confirm Reset?"
                icon={<RotateCcw className="w-3.5 h-3.5" />}
                onConfirm={() => {
                  setTeamPositions({ teamA: 0, teamB: 0, teamC: 0, teamD: 0 });
                  setWinningTeam(null);
                  playClick(soundEnabled);
                }}
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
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
            <div className="rounded-xl bg-[#FFFBEB] border border-[#FDE68A] p-2.5 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#92400E]">On Finish Square!</span>
              <div className="flex flex-wrap gap-1.5">
                {teamsAtFinish.map((team) => (
                  <button
                    key={team.key}
                    type="button"
                    onClick={() => {
                      setWinningTeam(team.key);
                      playChime(soundEnabled);
                    }}
                    className="px-3 py-1 rounded-lg text-xs font-bold text-white bg-[#047857]"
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
                  className="rounded-lg p-1.5 text-center border flex flex-col items-center justify-between min-h-[50px] hover:brightness-95 transition"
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
                            className="w-4 h-4 rounded-full text-white text-[9px] font-extrabold flex items-center justify-center"
                            style={{ backgroundColor: team.bg }}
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
        </OptionsDisclosure>
      )}

      {/* COLLAPSIBLE RECENT HISTORY */}
      {playMode === 'classic' && recentResults.length > 0 && (
        <CollapsiblePanel title="Recent Rounds" badge={recentResults.length}>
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
        </CollapsiblePanel>
      )}

      {playMode === 'coop' && coopHistory.length > 0 && (
        <CollapsiblePanel
          title="Co-op Run History"
          badge={`${coopSolved} Solved · ${coopPasses} Skipped`}
        >
          <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
            {coopHistory.map((item, idx) => {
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
                    <span className="text-[11px] text-[#525B6E] truncate">· {item.sketcher}</span>
                  </div>
                  <span
                    className={`shrink-0 font-extrabold ${
                      item.solved ? 'text-[#047857]' : 'text-[#BE123C]'
                    }`}
                  >
                    {item.solved ? '✓' : '↷'}
                  </span>
                </div>
              );
            })}
          </div>
        </CollapsiblePanel>
      )}
    </div>
  );
};

export default PictionaryCompanion;
