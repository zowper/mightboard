import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Crown,
  Stamp,
  Timer as TimerIcon,
  Play,
  Pause,
  RotateCcw,
  Trophy,
  Sparkles,
  Check,
  Shuffle,
  Users,
  Radio,
  BellRing,
  ArrowRight,
  Eye,
  EyeOff,
  Award,
  Flame,
  Sofa,
  Footprints,
  Plus,
  Trash2,
} from 'lucide-react';
import type { GameCompanionProps, MarkerColorId } from '../../types/game';
import { formatTimerClock } from '../../components/TimerWidget';
import { useGameSync } from '../../hooks/useGameSync';
import { getMarkerColor } from '../../utils/colors';
import { playBuzzer, playChime, playClick, playTick } from '../../utils/audio';
import {
  LIVE_FINAL_TASKS,
  ROAMING_TASKS,
  SEATED_TASKS,
  TASKMASTER_MODE_META,
  TASKMASTER_TASKS,
  type TaskmasterMode,
  type TaskmasterTask,
  type TaskmasterTimeSeconds,
} from '../data/taskmaster';

type TaskFilter = 'all' | TaskmasterMode;
type PodiumScore = 0 | 1 | 2 | 3 | 4 | 5;

interface TaskmasterContestant {
  id: string;
  name: string;
  colorId: MarkerColorId;
  isRealPlayer: boolean;
}

interface SyncedTaskTimer {
  running: boolean;
  endAtMs: number | null;
  remainingSeconds: number;
  totalSeconds: number;
  finished: boolean;
  syncedAtMs: number;
}

interface EpisodeTaskRecord {
  taskNumber: number;
  taskTitle: string;
  mode: TaskmasterMode;
  taskmasterName: string;
  scores: Record<string, PodiumScore>;
}

interface TaskmasterPublicState {
  episodeNumber: number;
  episodeTaskNumber: number;
  modeFilter: TaskFilter;
  envelopeOpened: boolean;
  taskMeta: {
    id: string;
    mode: TaskmasterMode;
    timeSeconds: TaskmasterTimeSeconds;
    isLiveFinal: boolean;
  };
  /** STRICTLY null until envelopeOpened === true so nobody sees spoilers before breaking the seal! */
  revealedTask: TaskmasterTask | null;
  taskmasterId: string | null;
  taskmasterName: string;
  rotateTaskmaster: boolean;
  taskmasterCompetes: boolean;
  roster: TaskmasterContestant[];
  activeContestantIds: string[];
  pendingScores: Record<string, PodiumScore>;
  taskBanked: boolean;
  episodeTotals: Record<string, number>;
  episodeHistory: EpisodeTaskRecord[];
  episodeComplete: boolean;
  timer: SyncedTaskTimer;
}

interface TaskmasterPrivateState {
  isTaskmaster: boolean;
}

const EPISODE_LENGTH = 5;

const FALLBACK_COLORS: MarkerColorId[] = [
  'crimson',
  'cobalt',
  'emerald',
  'marigold',
  'plum',
  'teal',
  'coral',
  'indigo',
];

const DEFAULT_FALLBACK_NAMES = ['Contestant 1', 'Contestant 2', 'Contestant 3', 'Contestant 4'];

const TIMER_PRESETS: { label: string; seconds: TaskmasterTimeSeconds }[] = [
  { label: '45s', seconds: 45 },
  { label: '60s', seconds: 60 },
  { label: '90s', seconds: 90 },
  { label: '2m', seconds: 120 },
  { label: '3m', seconds: 180 },
];

const PODIUM_BADGES: {
  value: PodiumScore;
  label: string;
  shortLabel: string;
  activeBg: string;
  activeBorder: string;
  inactiveText: string;
}[] = [
  {
    value: 5,
    label: '5',
    shortLabel: '5 pts',
    activeBg: '#B45309',
    activeBorder: '#92400E',
    inactiveText: '#92400E',
  },
  {
    value: 4,
    label: '4',
    shortLabel: '4 pts',
    activeBg: '#047857',
    activeBorder: '#065F46',
    inactiveText: '#065F46',
  },
  {
    value: 3,
    label: '3',
    shortLabel: '3 pts',
    activeBg: '#1D4ED8',
    activeBorder: '#1E40AF',
    inactiveText: '#1E40AF',
  },
  {
    value: 2,
    label: '2',
    shortLabel: '2 pts',
    activeBg: '#6D28D9',
    activeBorder: '#5B21B6',
    inactiveText: '#5B21B6',
  },
  {
    value: 1,
    label: '1',
    shortLabel: '1 pt',
    activeBg: '#475569',
    activeBorder: '#334155',
    inactiveText: '#334155',
  },
  {
    value: 0,
    label: '0 DQ!',
    shortLabel: '0 DQ!',
    activeBg: '#991B1B',
    activeBorder: '#7F1D1D',
    inactiveText: '#991B1B',
  },
];

function shuffle<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function getTasksForFilter(filter: TaskFilter): TaskmasterTask[] {
  if (filter === 'seated') return SEATED_TASKS;
  if (filter === 'roaming') return ROAMING_TASKS;
  return TASKMASTER_TASKS;
}

function TaskTimerPanel({
  totalSeconds,
  remainingSeconds,
  running,
  finished,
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
  canControl: boolean;
  onStart: () => void;
  onPause: () => void;
  onReset: () => void;
  onSelectPreset: (secs: TaskmasterTimeSeconds) => void;
}) {
  const progress = totalSeconds > 0 ? remainingSeconds / totalSeconds : 0;
  const isUrgent = remainingSeconds > 0 && remainingSeconds <= 10;
  const ringRadius = 74;
  const circumference = 2 * Math.PI * ringRadius;
  const dashOffset = circumference * (1 - Math.max(0, Math.min(1, progress)));

  const ringColor =
    finished || isUrgent
      ? '#B91C1C'
      : remainingSeconds <= Math.min(20, totalSeconds * 0.25)
        ? '#B45309'
        : '#991B1B';

  return (
    <div className="cardstock-card rounded-2xl p-5 flex flex-col items-center">
      <div className="w-full flex items-center justify-between mb-3">
        <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#525B6E]">
          <TimerIcon className="w-4 h-4 text-[#991B1B]" />
          Official Task Clock
        </span>
        {!canControl && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
            <Radio className="w-2.5 h-2.5" />
            Synced
          </span>
        )}
      </div>

      <div className="relative w-44 h-44 flex items-center justify-center">
        <svg className="w-full h-full -rotate-90" viewBox="0 0 176 176">
          <circle cx={88} cy={88} r={ringRadius} fill="none" stroke="#EDE7DC" strokeWidth={11} />
          <circle
            cx={88}
            cy={88}
            r={ringRadius}
            fill="none"
            stroke={ringColor}
            strokeWidth={11}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            className="transition-all duration-300 ease-linear"
          />
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span
            className={`font-display text-4xl font-extrabold tabular-nums tracking-tight ${
              finished || isUrgent ? 'text-[#991B1B]' : 'text-[#1F2430]'
            }`}
          >
            {formatTimerClock(remainingSeconds)}
          </span>
          <span className="mt-1 text-[11px] font-bold uppercase tracking-wider text-[#525B6E]">
            {finished ? (
              <span className="inline-flex items-center gap-1 text-[#991B1B]">
                <BellRing className="w-3.5 h-3.5" /> Buzzer!
              </span>
            ) : running ? (
              'Time Running'
            ) : remainingSeconds === totalSeconds ? (
              'Auto-Loaded'
            ) : (
              'Paused'
            )}
          </span>
        </div>
      </div>

      {canControl && (
        <>
          <div className="mt-4 flex items-center gap-2 w-full justify-center">
            {!running ? (
              <button
                type="button"
                onClick={onStart}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm text-white bg-[#991B1B] hover:bg-[#7F1D1D] shadow-sm transition min-w-[130px]"
              >
                <Play className="w-4 h-4 fill-current" />
                {finished
                  ? 'Restart'
                  : remainingSeconds < totalSeconds
                    ? 'Resume'
                    : 'Start Clock'}
              </button>
            ) : (
              <button
                type="button"
                onClick={onPause}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm text-white bg-[#B45309] hover:bg-[#92400E] shadow-sm transition min-w-[130px]"
              >
                <Pause className="w-4 h-4 fill-current" />
                Pause
              </button>
            )}
            <button
              type="button"
              onClick={onReset}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl font-bold text-sm text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
            >
              <RotateCcw className="w-4 h-4" />
              Reset
            </button>
          </div>

          <div className="mt-3.5 w-full grid grid-cols-5 gap-1.5">
            {TIMER_PRESETS.map((preset) => {
              const active = totalSeconds === preset.seconds;
              return (
                <button
                  key={preset.seconds}
                  type="button"
                  onClick={() => onSelectPreset(preset.seconds)}
                  className={`py-1.5 rounded-lg text-xs font-extrabold border transition ${
                    active
                      ? 'bg-[#1F2430] text-white border-[#1F2430]'
                      : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#F5EFE6]'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

function WaxSealEnvelope({
  taskNumber,
  mode,
  timeSeconds,
  isLiveFinal,
  envelopeOpened,
  revealedTask,
  canControl,
  showJudgeTip,
  onToggleJudgeTip,
  onBreakSeal,
  onReseal,
  onDrawAnother,
  onDrawLiveFinal,
}: {
  taskNumber: number;
  mode: TaskmasterMode;
  timeSeconds: TaskmasterTimeSeconds;
  isLiveFinal: boolean;
  envelopeOpened: boolean;
  revealedTask: TaskmasterTask | null;
  canControl: boolean;
  showJudgeTip: boolean;
  onToggleJudgeTip: () => void;
  onBreakSeal: () => void;
  onReseal?: () => void;
  onDrawAnother?: () => void;
  onDrawLiveFinal?: () => void;
}) {
  const modeLabel = mode === 'seated' ? 'Seated · Whiteboard' : 'Living-Room Roaming';

  if (!envelopeOpened || !revealedTask) {
    return (
      <div className="relative rounded-3xl border-2 border-[#D6C7AF] bg-[#FFFDF7] shadow-md overflow-hidden">
        {/* Crisp decorative gold inner hairline */}
        <div className="pointer-events-none absolute inset-3 rounded-2xl border border-[#E6D5B8]" />

        {/* Subtle SVG triangular envelope flap */}
        <svg
          aria-hidden="true"
          viewBox="0 0 600 180"
          preserveAspectRatio="none"
          className="pointer-events-none absolute top-0 left-0 w-full h-36 opacity-75"
        >
          <polygon points="0,0 600,0 300,155" fill="#F8F1E3" stroke="#DCCBA8" strokeWidth="2" />
          <line x1="0" y1="0" x2="300" y2="155" stroke="#D4BE94" strokeWidth="1.5" />
          <line x1="600" y1="0" x2="300" y2="155" stroke="#D4BE94" strokeWidth="1.5" />
        </svg>

        <div className="relative z-10 px-6 py-8 sm:px-10 sm:py-10 flex flex-col items-center text-center">
          <div className="flex flex-wrap items-center justify-center gap-2 mb-5">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA]">
              <Crown className="w-3.5 h-3.5" />
              Task {taskNumber} of {EPISODE_LENGTH}
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-white text-[#1F2430] border border-[#D3C9B8]">
              {mode === 'seated' ? (
                <Sofa className="w-3.5 h-3.5 text-[#1D4ED8]" />
              ) : (
                <Footprints className="w-3.5 h-3.5 text-[#047857]" />
              )}
              {modeLabel}
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]">
              <TimerIcon className="w-3.5 h-3.5" />
              {timeSeconds >= 60 ? formatTimerClock(timeSeconds) : `${timeSeconds}s`}
            </span>
            {isLiveFinal && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-extrabold bg-[#B45309] text-white">
                <Flame className="w-3.5 h-3.5" />
                Live Studio Final
              </span>
            )}
          </div>

          <p className="font-display text-xs font-extrabold uppercase tracking-[0.22em] text-[#7A6A53] mb-2">
            Strictly Confidential · Sealed Task Brief
          </p>
          <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1F2430] mb-6 max-w-md">
            Ready to Face the Taskmaster?
          </h3>

          {/* Embossed Crimson Wax Seal Button */}
          {canControl ? (
            <button
              type="button"
              onClick={onBreakSeal}
              className="group relative flex flex-col items-center justify-center w-40 h-40 rounded-full text-white shadow-lg transition-all duration-200 hover:scale-105 active:scale-95 focus:outline-none focus-visible:ring-4 focus-visible:ring-[#FCA5A5]"
              style={{
                background:
                  'radial-gradient(circle at 32% 30%, #DC2626 0%, #991B1B 62%, #7F1D1D 100%)',
                boxShadow:
                  '0 10px 25px rgba(153, 27, 27, 0.35), inset 0 2px 6px rgba(255, 255, 255, 0.28), inset 0 -4px 10px rgba(69, 10, 10, 0.5)',
                border: '4px solid #7F1D1D',
              }}
            >
              <span className="pointer-events-none absolute inset-2 rounded-full border-2 border-dashed border-[#FECACA]/55" />
              <Stamp className="w-8 h-8 mb-1.5 text-[#FEF2F2] transition-transform group-hover:rotate-6" />
              <span className="font-display text-base font-extrabold leading-tight tracking-wide">
                Break the
                <br />
                Seal!
              </span>
            </button>
          ) : (
            <div
              className="relative flex flex-col items-center justify-center w-36 h-36 rounded-full text-white shadow-md opacity-95"
              style={{
                background:
                  'radial-gradient(circle at 32% 30%, #DC2626 0%, #991B1B 62%, #7F1D1D 100%)',
                border: '4px solid #7F1D1D',
              }}
            >
              <span className="pointer-events-none absolute inset-2 rounded-full border-2 border-dashed border-[#FECACA]/50" />
              <Stamp className="w-7 h-7 mb-1 text-[#FEF2F2]" />
              <span className="font-display text-sm font-extrabold">Sealed</span>
              <span className="text-[10px] font-semibold text-[#FEE2E2] mt-0.5">
                Awaiting Taskmaster
              </span>
            </div>
          )}

          {canControl && (
            <div className="mt-7 flex flex-wrap items-center justify-center gap-2">
              {onDrawAnother && (
                <button
                  type="button"
                  onClick={onDrawAnother}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
                >
                  <Shuffle className="w-3.5 h-3.5" />
                  Swap Envelope
                </button>
              )}
              {onDrawLiveFinal && (
                <button
                  type="button"
                  onClick={onDrawLiveFinal}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-[#92400E] bg-[#FFFBEB] border border-[#FDE68A] hover:bg-[#FEF3C7] transition"
                >
                  <Flame className="w-3.5 h-3.5" />
                  Draw Live Studio Final
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  // Opened Parchment Task Letter
  return (
    <div className="relative rounded-3xl border-2 border-[#B91C1C] bg-[#FFFDF7] shadow-md overflow-hidden">
      <div className="h-2.5 w-full bg-gradient-to-r from-[#991B1B] via-[#D97706] to-[#991B1B]" />
      <div className="p-6 sm:p-8 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#991B1B] text-white">
              <Crown className="w-3.5 h-3.5" />
              Task {taskNumber} of {EPISODE_LENGTH}
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#FAF7F2] text-[#1F2430] border border-[#D3C9B8]">
              {revealedTask.mode === 'seated' ? (
                <Sofa className="w-3.5 h-3.5 text-[#1D4ED8]" />
              ) : (
                <Footprints className="w-3.5 h-3.5 text-[#047857]" />
              )}
              {modeLabel}
            </span>
            {revealedTask.isLiveFinal && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-extrabold bg-[#B45309] text-white">
                <Flame className="w-3.5 h-3.5" />
                Live Final
              </span>
            )}
          </div>

          {canControl && (
            <div className="flex items-center gap-1.5">
              {onReseal && (
                <button
                  type="button"
                  onClick={onReseal}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-bold text-[#525B6E] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
                >
                  Reseal
                </button>
              )}
              {onDrawAnother && (
                <button
                  type="button"
                  onClick={onDrawAnother}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
                >
                  <Shuffle className="w-3.5 h-3.5" />
                  New Task
                </button>
              )}
            </div>
          )}
        </div>

        {/* Parchment Letter Body */}
        <div className="rounded-2xl border border-[#E6D5B8] bg-white p-6 sm:p-7 text-center shadow-inner space-y-4">
          <p className="font-display text-xs font-extrabold uppercase tracking-[0.2em] text-[#991B1B]">
            {revealedTask.title}
          </p>
          <p className="font-display text-xl sm:text-2xl font-extrabold text-[#1F2430] leading-snug">
            {revealedTask.wording}
          </p>
          <div className="pt-2 border-t border-[#F0E6D2]">
            <p className="font-display text-lg sm:text-xl font-extrabold italic text-[#991B1B]">
              &ldquo;You have{' '}
              {revealedTask.timeSeconds >= 60 && revealedTask.timeSeconds % 60 === 0
                ? `${revealedTask.timeSeconds / 60} ${
                    revealedTask.timeSeconds === 60 ? 'minute' : 'minutes'
                  }`
                : `${revealedTask.timeSeconds} seconds`}
              . Your time starts now.&rdquo;
            </p>
          </div>
        </div>

        {/* Taskmaster's Secret Judging Tip */}
        <div className="rounded-xl bg-[#FFFBEB] border border-[#FDE68A] p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#92400E]">
              <Sparkles className="w-3.5 h-3.5" />
              Taskmaster&apos;s Judging Tip
            </span>
            <button
              type="button"
              onClick={onToggleJudgeTip}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold text-[#92400E] bg-white border border-[#FDE68A] hover:bg-[#FEF3C7] transition"
            >
              {showJudgeTip ? (
                <>
                  <EyeOff className="w-3.5 h-3.5" /> Hide Tip
                </>
              ) : (
                <>
                  <Eye className="w-3.5 h-3.5" /> Show Tip
                </>
              )}
            </button>
          </div>
          {showJudgeTip && (
            <p className="mt-2 text-sm font-medium text-[#78350F] leading-relaxed">
              {revealedTask.judgeTip}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

const TaskmasterModule: React.FC<GameCompanionProps> = ({
  game,
  players,
  awardPoints,
  openScorekeeper,
  soundEnabled,
}) => {
  const sync = useGameSync<TaskmasterPublicState, TaskmasterPrivateState>(game.id);

  // Fallback editable local contestants when no global players/live members exist
  const [fallbackNames, setFallbackNames] = useState<string[]>(DEFAULT_FALLBACK_NAMES);
  const [newFallbackName, setNewFallbackName] = useState('');

  // Mode Filter & Shuffled Deck
  const [modeFilter, setModeFilter] = useState<TaskFilter>('all');
  const [deck, setDeck] = useState<TaskmasterTask[]>(() => shuffle(TASKMASTER_TASKS));
  const [deckIndex, setDeckIndex] = useState(0);
  const [currentTask, setCurrentTask] = useState<TaskmasterTask>(() => deck[0]);

  // Episode State (5 Tasks per Episode)
  const [episodeNumber, setEpisodeNumber] = useState(1);
  const [episodeTaskNumber, setEpisodeTaskNumber] = useState(1);
  const [envelopeOpened, setEnvelopeOpened] = useState(false);
  const [showJudgeTip, setShowJudgeTip] = useState(true);

  // Taskmaster Role Settings
  const [rotateTaskmaster, setRotateTaskmaster] = useState(true);
  const [taskmasterCompetes, setTaskmasterCompetes] = useState(false);
  const [taskmasterId, setTaskmasterId] = useState<string | null>(null);

  // Judging & Scoreboard
  const [pendingScores, setPendingScores] = useState<Record<string, PodiumScore>>({});
  const [taskBanked, setTaskBanked] = useState(false);
  const [episodeTotals, setEpisodeTotals] = useState<Record<string, number>>({});
  const [episodeHistory, setEpisodeHistory] = useState<EpisodeTaskRecord[]>([]);
  const [episodeComplete, setEpisodeComplete] = useState(false);

  // Synchronized Task Timer (Host-authoritative)
  const [timerTotal, setTimerTotal] = useState<TaskmasterTimeSeconds>(
    () => currentTask.timeSeconds
  );
  const [timerRemaining, setTimerRemaining] = useState<number>(() => currentTask.timeSeconds);
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerFinished, setTimerFinished] = useState(false);
  const [timerEndAtMs, setTimerEndAtMs] = useState<number | null>(null);

  // Guest lockstep clock state
  const [guestRemaining, setGuestRemaining] = useState(60);
  const [guestFinished, setGuestFinished] = useState(false);
  const guestLocalEndRef = useRef<number | null>(null);

  const soundRef = useRef(soundEnabled);
  soundRef.current = soundEnabled;

  // Unified roster (Live members > Global players > Local fallback contestants)
  const roster: TaskmasterContestant[] = useMemo(() => {
    if (sync.isLiveRoom && sync.members.length > 0) {
      return sync.members.map((m) => ({
        id: m.id,
        name: m.name,
        colorId: m.colorId,
        isRealPlayer: players.some((p) => p.id === m.id),
      }));
    }
    if (players.length > 0) {
      return players.map((p) => ({
        id: p.id,
        name: p.name,
        colorId: p.colorId,
        isRealPlayer: true,
      }));
    }
    return fallbackNames.map((name, idx) => ({
      id: `tm-local-${idx + 1}`,
      name,
      colorId: FALLBACK_COLORS[idx % FALLBACK_COLORS.length],
      isRealPlayer: false,
    }));
  }, [sync.isLiveRoom, sync.members, players, fallbackNames]);

  // Keep valid Taskmaster selected
  useEffect(() => {
    if (roster.length === 0) return;
    if (!taskmasterId || !roster.some((r) => r.id === taskmasterId)) {
      setTaskmasterId(roster[0].id);
    }
  }, [roster, taskmasterId]);

  const currentTaskmaster = useMemo(
    () => roster.find((r) => r.id === taskmasterId) ?? roster[0] ?? null,
    [roster, taskmasterId]
  );

  const activeContestants = useMemo(() => {
    if (taskmasterCompetes || !currentTaskmaster || roster.length <= 1) {
      return roster;
    }
    return roster.filter((r) => r.id !== currentTaskmaster.id);
  }, [roster, currentTaskmaster, taskmasterCompetes]);

  // Reset Timer Helper
  const resetTimerTo = useCallback((secs: TaskmasterTimeSeconds) => {
    setTimerRunning(false);
    setTimerFinished(false);
    setTimerEndAtMs(null);
    setTimerTotal(secs);
    setTimerRemaining(secs);
  }, []);

  const startTimer = useCallback(() => {
    const startFrom = timerRemaining <= 0 ? timerTotal : timerRemaining;
    setTimerFinished(false);
    setTimerRemaining(startFrom);
    setTimerEndAtMs(Date.now() + startFrom * 1000);
    setTimerRunning(true);
    playChime(soundRef.current);
  }, [timerRemaining, timerTotal]);

  const pauseTimer = useCallback(() => {
    if (timerEndAtMs) {
      setTimerRemaining(Math.max(0, Math.ceil((timerEndAtMs - Date.now()) / 1000)));
    }
    setTimerRunning(false);
    setTimerEndAtMs(null);
  }, [timerEndAtMs]);

  // Host Timer Tick Loop (urgent 10s ticks + buzzer)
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
          else if (secs <= 10) playTick(false, soundRef.current);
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

  // Draw Next Task
  const drawNextTask = useCallback(
    (filterOverride?: TaskFilter, preferLiveFinal = false) => {
      const activeFilter = filterOverride ?? modeFilter;
      let nextTask: TaskmasterTask;

      if (preferLiveFinal) {
        const pool =
          activeFilter === 'all'
            ? LIVE_FINAL_TASKS
            : LIVE_FINAL_TASKS.filter((t) => t.mode === activeFilter);
        const candidates = pool.filter((t) => t.id !== currentTask.id);
        const pickPool = candidates.length > 0 ? candidates : pool.length > 0 ? pool : LIVE_FINAL_TASKS;
        nextTask = pickPool[Math.floor(Math.random() * pickPool.length)];
      } else {
        const filteredPool = getTasksForFilter(activeFilter);
        const nextIdx = deckIndex + 1;
        if (nextIdx >= deck.length || (filterOverride && filterOverride !== modeFilter)) {
          const fresh = shuffle(filteredPool);
          const pick = fresh.find((t) => t.id !== currentTask.id) ?? fresh[0];
          setDeck(fresh);
          setDeckIndex(0);
          nextTask = pick;
        } else {
          // Ensure drawn task matches activeFilter
          const candidate = deck[nextIdx];
          if (activeFilter === 'all' || candidate.mode === activeFilter) {
            setDeckIndex(nextIdx);
            nextTask = candidate;
          } else {
            const fresh = shuffle(filteredPool);
            setDeck(fresh);
            setDeckIndex(0);
            nextTask = fresh[0];
          }
        }
      }

      setCurrentTask(nextTask);
      setEnvelopeOpened(false);
      setPendingScores({});
      setTaskBanked(false);
      resetTimerTo(nextTask.timeSeconds);
      playClick(soundRef.current);
    },
    [modeFilter, currentTask.id, deck, deckIndex, resetTimerTo]
  );

  const handleFilterChange = (nextFilter: TaskFilter) => {
    if (nextFilter === modeFilter) return;
    setModeFilter(nextFilter);
    drawNextTask(nextFilter, false);
  };

  const handleBreakSeal = useCallback(() => {
    setEnvelopeOpened(true);
    resetTimerTo(currentTask.timeSeconds);
    playChime(soundRef.current);
  }, [currentTask.timeSeconds, resetTimerTo]);

  const handleSetScore = useCallback((contestantId: string, score: PodiumScore) => {
    setPendingScores((prev) => ({
      ...prev,
      [contestantId]: score,
    }));
    playClick(soundRef.current);
  }, []);

  const handleBankTaskScores = useCallback(() => {
    if (taskBanked) return;
    const finalized: Record<string, PodiumScore> = {};
    activeContestants.forEach((c) => {
      finalized[c.id] = pendingScores[c.id] ?? 0;
    });

    // Update Episode Scoreboard
    setEpisodeTotals((prev) => {
      const next = { ...prev };
      Object.entries(finalized).forEach(([cid, pts]) => {
        next[cid] = (next[cid] ?? 0) + pts;
      });
      return next;
    });

    // Sync points with global Scorekeeper for real players
    activeContestants.forEach((c) => {
      const pts = finalized[c.id] ?? 0;
      if (pts > 0 && players.some((p) => p.id === c.id)) {
        awardPoints(c.id, pts, `Taskmaster Ep.${episodeNumber} T${episodeTaskNumber}: ${currentTask.title}`);
      }
    });

    setEpisodeHistory((prev) => [
      ...prev,
      {
        taskNumber: episodeTaskNumber,
        taskTitle: currentTask.title,
        mode: currentTask.mode,
        taskmasterName: currentTaskmaster?.name ?? 'Taskmaster',
        scores: finalized,
      },
    ]);

    setTaskBanked(true);
    if (episodeTaskNumber >= EPISODE_LENGTH) {
      setEpisodeComplete(true);
    }
    playChime(soundRef.current);
  }, [
    taskBanked,
    activeContestants,
    pendingScores,
    players,
    awardPoints,
    episodeNumber,
    episodeTaskNumber,
    currentTask.title,
    currentTask.mode,
    currentTaskmaster?.name,
  ]);

  const handleAdvanceToNextTask = useCallback(() => {
    if (episodeTaskNumber >= EPISODE_LENGTH) {
      setEpisodeComplete(true);
      return;
    }
    const nextNum = episodeTaskNumber + 1;
    setEpisodeTaskNumber(nextNum);

    if (rotateTaskmaster && roster.length >= 2 && currentTaskmaster) {
      const idx = roster.findIndex((r) => r.id === currentTaskmaster.id);
      const nextTM = roster[(idx + 1) % roster.length];
      setTaskmasterId(nextTM.id);
    }

    drawNextTask(modeFilter, nextNum === EPISODE_LENGTH);
  }, [
    episodeTaskNumber,
    rotateTaskmaster,
    roster,
    currentTaskmaster,
    drawNextTask,
    modeFilter,
  ]);

  const handleStartNewEpisode = useCallback(() => {
    setEpisodeNumber((n) => n + 1);
    setEpisodeTaskNumber(1);
    setEpisodeTotals({});
    setEpisodeHistory([]);
    setEpisodeComplete(false);
    setPendingScores({});
    setTaskBanked(false);
    drawNextTask(modeFilter, false);
    playChime(soundRef.current);
  }, [drawNextTask, modeFilter]);

  const handleAddFallbackContestant = () => {
    const trimmed = newFallbackName.trim();
    if (!trimmed || fallbackNames.length >= 10) return;
    setFallbackNames((prev) => [...prev, trimmed]);
    setNewFallbackName('');
    playClick(soundEnabled);
  };

  const handleRemoveFallbackContestant = (index: number) => {
    if (fallbackNames.length <= 2) return;
    setFallbackNames((prev) => prev.filter((_, i) => i !== index));
    playClick(soundEnabled);
  };

  // Host accepts live actions from Guest Taskmaster!
  useEffect(() => {
    if (!sync.isLiveRoom || !sync.isHost) return;
    sync.onAction((from, type, payload) => {
      if (!currentTaskmaster || from.id !== currentTaskmaster.id) return;
      if (type === 'break-seal') {
        handleBreakSeal();
      } else if (type === 'reseal') {
        setEnvelopeOpened(false);
        resetTimerTo(currentTask.timeSeconds);
      } else if (type === 'draw-task') {
        drawNextTask(modeFilter, false);
      } else if (type === 'draw-live-final') {
        drawNextTask(modeFilter, true);
      } else if (type === 'timer-start') {
        startTimer();
      } else if (type === 'timer-pause') {
        pauseTimer();
      } else if (type === 'timer-reset') {
        resetTimerTo(timerTotal);
      } else if (type === 'timer-preset') {
        const secs = (payload as { seconds?: TaskmasterTimeSeconds } | undefined)?.seconds;
        if (secs && [45, 60, 90, 120, 180].includes(secs)) {
          resetTimerTo(secs);
        }
      } else if (type === 'set-score') {
        const data = payload as { contestantId?: string; score?: PodiumScore } | undefined;
        if (data?.contestantId && typeof data.score === 'number' && data.score >= 0 && data.score <= 5) {
          handleSetScore(data.contestantId, data.score);
        }
      } else if (type === 'bank-scores') {
        handleBankTaskScores();
      } else if (type === 'next-task') {
        handleAdvanceToNextTask();
      } else if (type === 'new-episode') {
        handleStartNewEpisode();
      }
    });
  });

  // Host publishes synced Live Table state (STRICT ZERO-LEAK before seal break!)
  useEffect(() => {
    if (!sync.isLiveRoom || !sync.isHost) return;

    const publicState: TaskmasterPublicState = {
      episodeNumber,
      episodeTaskNumber,
      modeFilter,
      envelopeOpened,
      taskMeta: {
        id: currentTask.id,
        mode: currentTask.mode,
        timeSeconds: currentTask.timeSeconds,
        isLiveFinal: Boolean(currentTask.isLiveFinal),
      },
      revealedTask: envelopeOpened ? currentTask : null,
      taskmasterId: currentTaskmaster?.id ?? null,
      taskmasterName: currentTaskmaster?.name ?? 'Taskmaster',
      rotateTaskmaster,
      taskmasterCompetes,
      roster,
      activeContestantIds: activeContestants.map((c) => c.id),
      pendingScores,
      taskBanked,
      episodeTotals,
      episodeHistory,
      episodeComplete,
      timer: {
        running: timerRunning,
        endAtMs: timerEndAtMs,
        remainingSeconds: timerRemaining,
        totalSeconds: timerTotal,
        finished: timerFinished,
        syncedAtMs: Date.now(),
      },
    };

    const privateByMemberId: Record<string, TaskmasterPrivateState> = {};
    sync.members.forEach((m) => {
      privateByMemberId[m.id] = {
        isTaskmaster: Boolean(currentTaskmaster && m.id === currentTaskmaster.id),
      };
    });

    sync.publishState(publicState, privateByMemberId);
  }, [
    sync.isLiveRoom,
    sync.isHost,
    sync.members,
    sync.publishState,
    episodeNumber,
    episodeTaskNumber,
    modeFilter,
    envelopeOpened,
    currentTask,
    currentTaskmaster?.id,
    currentTaskmaster?.name,
    rotateTaskmaster,
    taskmasterCompetes,
    roster,
    activeContestants,
    pendingScores,
    taskBanked,
    episodeTotals,
    episodeHistory,
    episodeComplete,
    timerRunning,
    timerEndAtMs,
    timerRemaining,
    timerTotal,
    timerFinished,
  ]);

  // Sorted Episode Leaderboard (Host)
  const rankedLeaderboard = useMemo(() => {
    return [...roster]
      .map((c) => ({
        ...c,
        total: episodeTotals[c.id] ?? 0,
      }))
      .sort((a, b) => b.total - a.total);
  }, [roster, episodeTotals]);

  const topScore = rankedLeaderboard[0]?.total ?? 0;
  const champions = rankedLeaderboard.filter((c) => c.total === topScore && topScore > 0);

  const assignedCounts = useMemo(() => {
    const used = new Set<number>();
    activeContestants.forEach((c) => {
      const val = pendingScores[c.id];
      if (val !== undefined && val > 0) used.add(val);
    });
    return used;
  }, [activeContestants, pendingScores]);

  const allScored =
    activeContestants.length > 0 &&
    activeContestants.every((c) => pendingScores[c.id] !== undefined);

  // ==================== GUEST LIVE TABLE VIEW ====================
  if (sync.isGuest) {
    const pub = sync.publicState;
    const priv = sync.myPrivate;

    if (!pub) {
      return (
        <div className="cardstock-card rounded-2xl p-8 text-center space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA]">
            <Radio className="w-3.5 h-3.5 animate-pulse" />
            Live Table · Room {sync.roomCode}
          </div>
          <h3 className="font-display text-2xl font-extrabold text-[#1F2430]">
            Summoning the Taskmaster…
          </h3>
        </div>
      );
    }

    const amTaskmaster = Boolean(priv?.isTaskmaster || (sync.me && pub.taskmasterId === sync.me.id));
    const guestContestants = pub.roster.filter((c) => pub.activeContestantIds.includes(c.id));
    const guestRanked = [...pub.roster]
      .map((c) => ({ ...c, total: pub.episodeTotals[c.id] ?? 0 }))
      .sort((a, b) => b.total - a.total);
    const guestTop = guestRanked[0]?.total ?? 0;
    const guestChamps = guestRanked.filter((c) => c.total === guestTop && guestTop > 0);

    return (
      <div className="space-y-5">
        {/* Guest Status Bar */}
        <div className="cardstock-card rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
              <Radio className="w-3.5 h-3.5" />
              Live Episode {pub.episodeNumber} · Task {pub.episodeTaskNumber}/{EPISODE_LENGTH}
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA]">
              <Crown className="w-3.5 h-3.5" />
              Taskmaster: {pub.taskmasterName}
              {amTaskmaster ? ' (You!)' : ''}
            </span>
          </div>
          <button
            type="button"
            onClick={openScorekeeper}
            className="inline-flex items-center gap-1 text-xs font-bold text-[#1D4ED8] hover:underline"
          >
            <Trophy className="w-3.5 h-3.5" />
            Scoreboard
          </button>
        </div>

        {/* Episode Champion Banner (Guest) */}
        {pub.episodeComplete && (
          <div className="rounded-3xl border-2 border-[#D97706] bg-gradient-to-br from-[#FFFBEB] via-[#FEF3C7] to-[#FFFDF7] p-6 sm:p-8 text-center shadow-md space-y-3">
            <div className="mx-auto w-14 h-14 rounded-2xl bg-[#B45309] text-white flex items-center justify-center shadow-sm">
              <Crown className="w-8 h-8" />
            </div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#991B1B] text-white">
              Golden Crown Episode {pub.episodeNumber} Champion
            </span>
            <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-[#1F2430]">
              {guestChamps.length > 0
                ? guestChamps.map((c) => c.name).join(' & ')
                : 'Episode Complete!'}
            </h2>
            <p className="text-sm font-bold text-[#92400E]">
              {guestTop} Episode Points across all 5 Tasks!
            </p>
            {amTaskmaster && (
              <button
                type="button"
                onClick={() => sync.sendAction('new-episode')}
                className="mt-2 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-extrabold text-sm text-white bg-[#991B1B] hover:bg-[#7F1D1D] transition"
              >
                <Sparkles className="w-4 h-4" />
                Start Episode {pub.episodeNumber + 1}
              </button>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 space-y-5">
            <WaxSealEnvelope
              taskNumber={pub.episodeTaskNumber}
              mode={pub.taskMeta.mode}
              timeSeconds={pub.taskMeta.timeSeconds}
              isLiveFinal={pub.taskMeta.isLiveFinal}
              envelopeOpened={pub.envelopeOpened}
              revealedTask={pub.revealedTask}
              canControl={amTaskmaster}
              showJudgeTip={showJudgeTip}
              onToggleJudgeTip={() => setShowJudgeTip((v) => !v)}
              onBreakSeal={() => sync.sendAction('break-seal')}
              onReseal={amTaskmaster ? () => sync.sendAction('reseal') : undefined}
              onDrawAnother={amTaskmaster ? () => sync.sendAction('draw-task') : undefined}
              onDrawLiveFinal={amTaskmaster ? () => sync.sendAction('draw-live-final') : undefined}
            />

            {/* Podium Judgment View for Guest (Interactive if Guest is Taskmaster!) */}
            {pub.envelopeOpened && (
              <div className="cardstock-card rounded-2xl p-5 sm:p-6 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-lg font-extrabold text-[#1F2430]">
                      5-4-3-2-1-0 Podium Judgment
                    </h3>
                    <p className="text-xs text-[#525B6E]">
                      {amTaskmaster
                        ? 'You are the Taskmaster — award points from 5 down to 0 DQ!'
                        : `Live verdicts from ${pub.taskmasterName}`}
                    </p>
                  </div>
                  {pub.taskBanked && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-extrabold bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
                      <Check className="w-3.5 h-3.5" />
                      Banked
                    </span>
                  )}
                </div>

                <div className="space-y-2.5">
                  {guestContestants.map((c) => {
                    const color = getMarkerColor(c.colorId);
                    const assigned = pub.pendingScores[c.id];
                    return (
                      <div
                        key={c.id}
                        className="rounded-xl border border-[#E5DFD3] bg-[#FAF7F2] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="w-3.5 h-3.5 rounded-full shrink-0"
                            style={{ backgroundColor: color.hex }}
                          />
                          <span className="font-bold text-sm text-[#1F2430] truncate">{c.name}</span>
                        </div>

                        {amTaskmaster && !pub.taskBanked ? (
                          <div className="flex flex-wrap gap-1.5">
                            {PODIUM_BADGES.map((badge) => {
                              const selected = assigned === badge.value;
                              return (
                                <button
                                  key={badge.value}
                                  type="button"
                                  onClick={() =>
                                    sync.sendAction('set-score', {
                                      contestantId: c.id,
                                      score: badge.value,
                                    })
                                  }
                                  className="px-2.5 py-1.5 rounded-lg text-xs font-extrabold border transition min-w-[38px]"
                                  style={
                                    selected
                                      ? {
                                          backgroundColor: badge.activeBg,
                                          borderColor: badge.activeBorder,
                                          color: '#FFFFFF',
                                        }
                                      : {
                                          backgroundColor: '#FFFFFF',
                                          borderColor: '#D3C9B8',
                                          color: badge.inactiveText,
                                        }
                                  }
                                >
                                  {badge.label}
                                </button>
                              );
                            })}
                          </div>
                        ) : (
                          <span className="inline-flex items-center px-3 py-1 rounded-lg text-xs font-extrabold bg-white border border-[#D3C9B8] text-[#1F2430]">
                            {assigned === undefined
                              ? 'Awaiting judgment…'
                              : assigned === 0
                                ? '0 DQ!'
                                : `+${assigned} ${assigned === 1 ? 'pt' : 'pts'}`}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>

                {amTaskmaster && !pub.taskBanked && (
                  <button
                    type="button"
                    onClick={() => sync.sendAction('bank-scores')}
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-extrabold text-sm text-white bg-[#047857] hover:bg-[#065F46] shadow-sm transition"
                  >
                    <Check className="w-4 h-4" />
                    Bank Task {pub.episodeTaskNumber} Points
                  </button>
                )}

                {amTaskmaster && pub.taskBanked && !pub.episodeComplete && (
                  <button
                    type="button"
                    onClick={() => sync.sendAction('next-task')}
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-extrabold text-sm text-white bg-[#1F2430] hover:bg-[#11151D] shadow-sm transition"
                  >
                    Next Task ({pub.episodeTaskNumber + 1} / {EPISODE_LENGTH})
                    <ArrowRight className="w-4 h-4" />
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="lg:col-span-5 space-y-5">
            <TaskTimerPanel
              totalSeconds={pub.timer.totalSeconds}
              remainingSeconds={guestRemaining}
              running={pub.timer.running}
              finished={guestFinished}
              canControl={amTaskmaster}
              onStart={() => sync.sendAction('timer-start')}
              onPause={() => sync.sendAction('timer-pause')}
              onReset={() => sync.sendAction('timer-reset')}
              onSelectPreset={(seconds) => sync.sendAction('timer-preset', { seconds })}
            />

            {/* Episode Scoreboard */}
            <div className="cardstock-card rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-extrabold text-[#1F2430] flex items-center gap-2">
                  <Award className="w-4 h-4 text-[#B45309]" />
                  Episode {pub.episodeNumber} Standings
                </h3>
                <span className="text-xs font-bold text-[#525B6E]">
                  {pub.episodeHistory.length}/{EPISODE_LENGTH} Tasks
                </span>
              </div>
              <div className="space-y-2">
                {guestRanked.map((entry, idx) => {
                  const color = getMarkerColor(entry.colorId);
                  return (
                    <div
                      key={entry.id}
                      className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#E5DFD3]"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-6 h-6 rounded-full bg-white border border-[#D3C9B8] text-xs font-extrabold text-[#1F2430] flex items-center justify-center">
                          {idx + 1}
                        </span>
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: color.hex }}
                        />
                        <span className="font-bold text-sm text-[#1F2430] truncate">
                          {entry.name}
                        </span>
                      </div>
                      <span className="font-display text-base font-extrabold text-[#991B1B] tabular-nums">
                        {entry.total} pts
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ==================== HOST / SOLO FULL INTERACTIVE STUDIO ====================
  return (
    <div className="space-y-5">
      {/* Top Episode Control Strip */}
      <div className="cardstock-card rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#991B1B] text-white">
              <Crown className="w-3.5 h-3.5" />
              Episode {episodeNumber}
            </span>
            {/* 5-Task Progress Pips */}
            <div className="flex items-center gap-1">
              {Array.from({ length: EPISODE_LENGTH }, (_, idx) => {
                const n = idx + 1;
                const done = episodeHistory.some((h) => h.taskNumber === n);
                const current = n === episodeTaskNumber;
                return (
                  <span
                    key={n}
                    className={`w-7 h-7 rounded-lg text-xs font-extrabold flex items-center justify-center border transition ${
                      done
                        ? 'bg-[#047857] text-white border-[#065F46]'
                        : current
                          ? 'bg-[#FFFBEB] text-[#92400E] border-[#D97706] ring-2 ring-[#FDE68A]'
                          : 'bg-[#FAF7F2] text-[#525B6E] border-[#E5DFD3]'
                    }`}
                    title={`Task ${n}`}
                  >
                    {done ? <Check className="w-3.5 h-3.5" /> : n === 5 ? '★' : n}
                  </span>
                );
              })}
            </div>
            {sync.isLiveRoom && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-extrabold bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
                <Radio className="w-3 h-3" />
                Room {sync.roomCode}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={openScorekeeper}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
            >
              <Trophy className="w-3.5 h-3.5 text-[#B45309]" />
              Global Scorekeeper
            </button>
            <button
              type="button"
              onClick={handleStartNewEpisode}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] hover:bg-[#FEE2E2] transition"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              New Episode
            </button>
          </div>
        </div>

        {/* Prop Filter Bar */}
        <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[#EDE7DC]">
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E] mr-1">
            Task Deck:
          </span>
          {(['all', 'seated', 'roaming'] as TaskFilter[]).map((filterKey) => {
            const active = modeFilter === filterKey;
            const count =
              filterKey === 'all'
                ? TASKMASTER_TASKS.length
                : filterKey === 'seated'
                  ? SEATED_TASKS.length
                  : ROAMING_TASKS.length;
            return (
              <button
                key={filterKey}
                type="button"
                onClick={() => handleFilterChange(filterKey)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold border transition ${
                  active
                    ? 'bg-[#1F2430] text-white border-[#1F2430] shadow-sm'
                    : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#F5EFE6]'
                }`}
              >
                {filterKey === 'seated' && <Sofa className="w-3.5 h-3.5" />}
                {filterKey === 'roaming' && <Footprints className="w-3.5 h-3.5" />}
                {TASKMASTER_MODE_META[filterKey].label}
                <span
                  className={`px-1.5 py-0.5 rounded-md text-[10px] font-extrabold ${
                    active ? 'bg-white/20 text-white' : 'bg-[#FAF7F2] text-[#525B6E]'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Golden Crown Episode Champion Banner */}
      {episodeComplete && (
        <div className="rounded-3xl border-2 border-[#D97706] bg-gradient-to-br from-[#FFFBEB] via-[#FEF3C7] to-[#FFFDF7] p-6 sm:p-8 text-center shadow-md space-y-3">
          <div className="mx-auto w-16 h-16 rounded-2xl bg-[#B45309] text-white flex items-center justify-center shadow-sm">
            <Crown className="w-9 h-9" />
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#991B1B] text-white">
            Golden Crown · Episode {episodeNumber} Champion
          </span>
          <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-[#1F2430]">
            {champions.length > 0
              ? champions.map((c) => c.name).join(' & ')
              : 'Episode Complete!'}
          </h2>
          <p className="text-sm font-bold text-[#92400E] max-w-lg mx-auto">
            {champions.length > 1
              ? `Tied at the top with ${topScore} points! Settle the tie with one sudden-death Live Studio Final, or share the Golden Crown!`
              : `Crowned with ${topScore} glorious points across 5 unforgettable tasks!`}
          </p>
          <div className="pt-2 flex flex-wrap justify-center gap-2.5">
            <button
              type="button"
              onClick={handleStartNewEpisode}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl font-extrabold text-sm text-white bg-[#991B1B] hover:bg-[#7F1D1D] shadow-sm transition"
            >
              <Sparkles className="w-4 h-4" />
              Start Episode {episodeNumber + 1}
            </button>
            <button
              type="button"
              onClick={openScorekeeper}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl font-bold text-sm text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
            >
              <Trophy className="w-4 h-4 text-[#B45309]" />
              View Overall Leaderboard
            </button>
          </div>
        </div>
      )}

      {/* Main Two-Column Stage */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left Column: Envelope + Podium Judgment */}
        <div className="lg:col-span-7 space-y-5">
          <WaxSealEnvelope
            taskNumber={episodeTaskNumber}
            mode={currentTask.mode}
            timeSeconds={currentTask.timeSeconds}
            isLiveFinal={Boolean(currentTask.isLiveFinal)}
            envelopeOpened={envelopeOpened}
            revealedTask={currentTask}
            canControl={true}
            showJudgeTip={showJudgeTip}
            onToggleJudgeTip={() => setShowJudgeTip((v) => !v)}
            onBreakSeal={handleBreakSeal}
            onReseal={() => {
              setEnvelopeOpened(false);
              resetTimerTo(currentTask.timeSeconds);
              playClick(soundEnabled);
            }}
            onDrawAnother={() => drawNextTask(modeFilter, false)}
            onDrawLiveFinal={() => drawNextTask(modeFilter, true)}
          />

          {/* 5-4-3-2-1-0 Podium Judgment Panel */}
          <div className="cardstock-card rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold uppercase tracking-wider bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA] mb-1">
                  <Crown className="w-3 h-3" />
                  Taskmaster: {currentTaskmaster?.name ?? 'Judge'}
                </span>
                <h3 className="font-display text-xl font-extrabold text-[#1F2430]">
                  5-4-3-2-1-0 Podium Judgment
                </h3>
                <p className="text-xs text-[#525B6E]">
                  Award points from <strong>5</strong> (most brilliant) down to{' '}
                  <strong>0 DQ!</strong> — ties and whimsical rulings are strictly encouraged.
                </p>
              </div>
              {taskBanked && (
                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-extrabold bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
                  <Check className="w-3.5 h-3.5" />
                  Points Banked!
                </span>
              )}
            </div>

            {/* Podium Slot Tracker */}
            {!taskBanked && (
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold text-[#525B6E]">
                <span>Podium slots used:</span>
                {[5, 4, 3, 2, 1].map((slot) => {
                  const used = assignedCounts.has(slot);
                  return (
                    <span
                      key={slot}
                      className={`px-2 py-0.5 rounded-md border text-[11px] font-extrabold ${
                        used
                          ? 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]'
                          : 'bg-white text-[#6B7280] border-[#D3C9B8]'
                      }`}
                    >
                      {slot} {used ? '✓' : ''}
                    </span>
                  );
                })}
              </div>
            )}

            {/* Contestant Rows */}
            <div className="space-y-2.5">
              {activeContestants.map((contestant) => {
                const color = getMarkerColor(contestant.colorId);
                const selectedScore = pendingScores[contestant.id];
                const epScore = episodeTotals[contestant.id] ?? 0;

                return (
                  <div
                    key={contestant.id}
                    className="rounded-xl border border-[#E5DFD3] bg-[#FAF7F2] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-3.5 h-3.5 rounded-full shrink-0"
                        style={{ backgroundColor: color.hex }}
                      />
                      <div className="min-w-0">
                        <p className="font-bold text-sm text-[#1F2430] truncate">
                          {contestant.name}
                        </p>
                        <p className="text-[11px] font-semibold text-[#525B6E]">
                          Episode total: {epScore} pts
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {PODIUM_BADGES.map((badge) => {
                        const isSelected = selectedScore === badge.value;
                        return (
                          <button
                            key={badge.value}
                            type="button"
                            disabled={taskBanked}
                            onClick={() => handleSetScore(contestant.id, badge.value)}
                            className="px-2.5 py-1.5 rounded-lg text-xs font-extrabold border transition disabled:opacity-75 min-w-[38px]"
                            style={
                              isSelected
                                ? {
                                    backgroundColor: badge.activeBg,
                                    borderColor: badge.activeBorder,
                                    color: '#FFFFFF',
                                  }
                                : {
                                    backgroundColor: '#FFFFFF',
                                    borderColor: '#D3C9B8',
                                    color: badge.inactiveText,
                                  }
                            }
                          >
                            {badge.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Bank / Advance Actions */}
            <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              {!taskBanked ? (
                <button
                  type="button"
                  onClick={handleBankTaskScores}
                  disabled={!envelopeOpened}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-extrabold text-sm text-white bg-[#047857] hover:bg-[#065F46] disabled:opacity-50 shadow-sm transition"
                >
                  <Check className="w-4 h-4" />
                  {allScored
                    ? `Bank Task ${episodeTaskNumber} Points`
                    : `Bank Task ${episodeTaskNumber} Points (Unscored = 0)`}
                </button>
              ) : !episodeComplete ? (
                <button
                  type="button"
                  onClick={handleAdvanceToNextTask}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-extrabold text-sm text-white bg-[#1F2430] hover:bg-[#11151D] shadow-sm transition"
                >
                  {episodeTaskNumber === EPISODE_LENGTH - 1
                    ? 'Advance to Task 5 · Live Studio Final!'
                    : `Next Task (${episodeTaskNumber + 1} / ${EPISODE_LENGTH})`}
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleStartNewEpisode}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-extrabold text-sm text-white bg-[#B45309] hover:bg-[#92400E] shadow-sm transition"
                >
                  <Crown className="w-4 h-4" />
                  Start New 5-Task Episode
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Auto-Loaded Timer + Taskmaster Chair + 5-Task Episode Scoreboard */}
        <div className="lg:col-span-5 space-y-5">
          <TaskTimerPanel
            totalSeconds={timerTotal}
            remainingSeconds={timerRemaining}
            running={timerRunning}
            finished={timerFinished}
            canControl={true}
            onStart={startTimer}
            onPause={pauseTimer}
            onReset={() => resetTimerTo(timerTotal)}
            onSelectPreset={(secs) => {
              resetTimerTo(secs);
              playClick(soundEnabled);
            }}
          />

          {/* Taskmaster Chair Selector */}
          <div className="cardstock-card rounded-2xl p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-base font-extrabold text-[#1F2430] flex items-center gap-2">
                <Crown className="w-4 h-4 text-[#991B1B]" />
                The Taskmaster&apos;s Chair
              </h3>
              <div className="inline-flex rounded-xl border border-[#D3C9B8] bg-[#FAF7F2] p-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setRotateTaskmaster(true);
                    playClick(soundEnabled);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold transition ${
                    rotateTaskmaster
                      ? 'bg-[#1F2430] text-white'
                      : 'text-[#525B6E] hover:text-[#1F2430]'
                  }`}
                >
                  Rotating
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRotateTaskmaster(false);
                    playClick(soundEnabled);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold transition ${
                    !rotateTaskmaster
                      ? 'bg-[#1F2430] text-white'
                      : 'text-[#525B6E] hover:text-[#1F2430]'
                  }`}
                >
                  Fixed
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {roster.map((member) => {
                const isTM = currentTaskmaster?.id === member.id;
                const color = getMarkerColor(member.colorId);
                return (
                  <button
                    key={member.id}
                    type="button"
                    onClick={() => {
                      setTaskmasterId(member.id);
                      playClick(soundEnabled);
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold border transition ${
                      isTM
                        ? 'bg-[#991B1B] text-white border-[#7F1D1D] shadow-sm'
                        : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#F5EFE6]'
                    }`}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: isTM ? '#FEF08A' : color.hex }}
                    />
                    {member.name}
                    {isTM && <Crown className="w-3 h-3 text-[#FEF08A]" />}
                  </button>
                );
              })}
            </div>

            <label className="flex items-center justify-between gap-3 pt-2 border-t border-[#EDE7DC] cursor-pointer">
              <span className="text-xs font-bold text-[#1F2430]">
                Taskmaster also competes for points
              </span>
              <input
                type="checkbox"
                checked={taskmasterCompetes}
                onChange={(e) => {
                  setTaskmasterCompetes(e.target.checked);
                  playClick(soundEnabled);
                }}
                className="w-4 h-4 accent-[#991B1B] rounded"
              />
            </label>

            {/* Quick Local Roster Editor when no global players exist */}
            {!sync.isLiveRoom && players.length === 0 && (
              <div className="pt-3 border-t border-[#EDE7DC] space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#525B6E] flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5" />
                  Quick Tabletop Contestants
                </p>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={newFallbackName}
                    onChange={(e) => setNewFallbackName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleAddFallbackContestant();
                    }}
                    placeholder="Add contestant name..."
                    className="flex-1 px-3 py-1.5 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-xs font-medium focus:outline-none focus:ring-2 focus:ring-[#991B1B]"
                  />
                  <button
                    type="button"
                    onClick={handleAddFallbackContestant}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-extrabold text-white bg-[#1F2430] hover:bg-[#11151D] transition"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {fallbackNames.map((name, idx) => (
                    <span
                      key={`${name}-${idx}`}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FAF7F2] border border-[#E5DFD3] text-xs font-bold text-[#1F2430]"
                    >
                      {name}
                      {fallbackNames.length > 2 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveFallbackContestant(idx)}
                          className="text-[#991B1B] hover:text-[#7F1D1D]"
                          aria-label={`Remove ${name}`}
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* 5-Task Episode Scoreboard */}
          <div className="cardstock-card rounded-2xl p-5 space-y-3.5">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-extrabold text-[#1F2430] flex items-center gap-2">
                <Award className="w-4 h-4 text-[#B45309]" />
                5-Task Episode Scoreboard
              </h3>
              <span className="text-xs font-bold text-[#525B6E]">
                {episodeHistory.length}/{EPISODE_LENGTH} Logged
              </span>
            </div>

            <div className="space-y-2">
              {rankedLeaderboard.map((entry, idx) => {
                const color = getMarkerColor(entry.colorId);
                const isLeader = idx === 0 && entry.total > 0;
                return (
                  <div
                    key={entry.id}
                    className={`rounded-xl border px-3 py-2.5 flex items-center justify-between gap-2 ${
                      isLeader
                        ? 'bg-[#FFFBEB] border-[#FDE68A]'
                        : 'bg-[#FAF7F2] border-[#E5DFD3]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-6 h-6 rounded-full text-xs font-extrabold flex items-center justify-center shrink-0 ${
                          isLeader
                            ? 'bg-[#B45309] text-white'
                            : 'bg-white border border-[#D3C9B8] text-[#1F2430]'
                        }`}
                      >
                        {isLeader ? <Crown className="w-3.5 h-3.5" /> : idx + 1}
                      </span>
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: color.hex }}
                      />
                      <span className="font-bold text-sm text-[#1F2430] truncate">
                        {entry.name}
                      </span>
                    </div>
                    <span className="font-display text-base font-extrabold text-[#991B1B] tabular-nums shrink-0">
                      {entry.total} pts
                    </span>
                  </div>
                );
              })}
            </div>

            {episodeHistory.length > 0 && (
              <div className="pt-3 border-t border-[#EDE7DC] space-y-1.5">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E]">
                  Completed Episode Tasks
                </p>
                {episodeHistory.map((rec) => (
                  <div
                    key={rec.taskNumber}
                    className="px-3 py-2 rounded-xl bg-white border border-[#E5DFD3] text-xs flex items-center justify-between gap-2"
                  >
                    <span className="font-bold text-[#1F2430] truncate">
                      T{rec.taskNumber}: {rec.taskTitle}
                    </span>
                    <span className="text-[11px] font-semibold text-[#525B6E] shrink-0">
                      TM: {rec.taskmasterName}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default TaskmasterModule;
