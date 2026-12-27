import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BellRing,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Crown,
  Dices,
  Eye,
  EyeOff,
  Mic,
  Orbit,
  Palette,
  Pause,
  Play,
  RotateCcw,
  Shuffle,
  SpellCheck,
  XCircle,
  Zap,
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
  PassPhoneCard,
  PrimaryButton,
  RoundEndCard,
  SecondaryButton,
  StageCard,
} from '../../components/GameFlow';
import { formatTimerClock } from '../../components/TimerWidget';
import { useGameSync } from '../../hooks/useGameSync';
import { getMarkerColor } from '../../utils/colors';
import { playBuzzer, playChime, playClick, playTick } from '../../utils/audio';
import {
  CRANIUM_CARDS_BY_DECK,
  CRANIUM_DECKS,
  CRANIUM_DECK_MAP,
  type CraniumCard,
  type CraniumDeckColor,
} from '../data/cranium';

type OrbitLength = 12 | 16;
type FinaleMode = 'quick' | 'classic';
type SpaceColor = CraniumDeckColor | 'purple';
type DieFace = CraniumDeckColor | 'purple';
type TeamKey = 'teamA' | 'teamB' | 'teamC' | 'teamD';
type TurnStep = 'draw' | 'play' | 'roll';

interface BoardSpace {
  index: number;
  color: SpaceColor;
  label: string;
  isStart?: boolean;
  isCentral?: boolean;
  isPlanet?: boolean;
}

interface TeamConfig {
  key: TeamKey;
  name: string;
  short: string;
  colorId: MarkerColorId;
}

interface SyncedCraniumTimer {
  running: boolean;
  endAtMs: number | null;
  remainingSeconds: number;
  totalSeconds: number;
  finished: boolean;
  syncedAtMs: number;
}

interface CraniumTurnLog {
  teamName: string;
  deck: CraniumDeckColor;
  challengeType: string;
  success: boolean;
  note: string;
}

interface CraniumPublicState {
  orbitLength: OrbitLength;
  finaleMode: FinaleMode;
  teamCount: 2 | 3 | 4;
  teams: TeamConfig[];
  teamPositions: Record<TeamKey, number>;
  centralProgress: Record<TeamKey, CraniumDeckColor[]>;
  activeTeamIdx: number;
  selectedDeck: CraniumDeckColor;
  currentCardMeta: {
    id: string;
    deck: CraniumDeckColor;
    challengeType: CraniumCard['challengeType'];
    allPlay: boolean;
  };
  /** For reader decks question is public; answer stays null until answerRevealed! */
  publicPrompt: string | null;
  publicOptions: string[] | null;
  answerRevealed: boolean;
  revealedAnswer: string | null;
  revealedNote: string | null;
  performerMemberId: string | null;
  performerName: string;
  dieUnlocked: boolean;
  dieBonusTeamKey: TeamKey | null;
  dieFace: DieFace;
  rollingDie: boolean;
  lastMoveBanner: string | null;
  winningTeam: TeamKey | null;
  turnCount: number;
  recentLog: CraniumTurnLog[];
  timer: SyncedCraniumTimer;
}

interface CraniumPrivateState {
  isPerformer: boolean;
  secretCard: CraniumCard | null;
}

const DEFAULT_TEAMS: TeamConfig[] = [
  { key: 'teamA', name: 'Rocket Brains', short: '1', colorId: 'coral' },
  { key: 'teamB', name: 'Cosmic Doodlers', short: '2', colorId: 'cobalt' },
  { key: 'teamC', name: 'Star Hummers', short: '3', colorId: 'emerald' },
  { key: 'teamD', name: 'Word Wizards', short: '4', colorId: 'marigold' },
];

const DIE_FACES: {
  face: DieFace;
  label: string;
  shortLabel: string;
  bg: string;
}[] = [
  { face: 'blue', label: 'Creative Cat (Blue)', shortLabel: 'Blue', bg: '#1D4ED8' },
  { face: 'red', label: 'Data Head (Red)', shortLabel: 'Red', bg: '#B91C1C' },
  { face: 'yellow', label: 'Word Worm (Yellow)', shortLabel: 'Yellow', bg: '#A16207' },
  { face: 'green', label: 'Star Performer (Green)', shortLabel: 'Green', bg: '#047857' },
  { face: 'purple', label: 'Purple Planet (Wild!)', shortLabel: 'Purple', bg: '#6D28D9' },
];

const DIE_FACE_MAP: Record<DieFace, (typeof DIE_FACES)[number]> = DIE_FACES.reduce(
  (acc, item) => {
    acc[item.face] = item;
    return acc;
  },
  {} as Record<DieFace, (typeof DIE_FACES)[number]>
);

const TIMER_PRESETS = [30, 45, 60, 90] as const;

function shuffle<T>(list: readonly T[]): T[] {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildOrbitTrack(length: OrbitLength): BoardSpace[] {
  const quickColors: SpaceColor[] = [
    'purple',
    'blue',
    'red',
    'yellow',
    'green',
    'purple',
    'blue',
    'red',
    'yellow',
    'green',
    'purple',
    'purple',
  ];
  const classicColors: SpaceColor[] = [
    'purple',
    'blue',
    'red',
    'yellow',
    'green',
    'purple',
    'blue',
    'red',
    'yellow',
    'green',
    'purple',
    'blue',
    'red',
    'yellow',
    'green',
    'purple',
  ];
  const pattern = length === 12 ? quickColors : classicColors;
  return pattern.map((color, index) => {
    const isStart = index === 0;
    const isCentral = index === pattern.length - 1;
    const isPlanet = color === 'purple';
    const label = isStart
      ? 'Start'
      : isCentral
        ? 'Central'
        : isPlanet
          ? 'Planet'
          : color === 'blue'
            ? 'Cat'
            : color === 'red'
              ? 'Data'
              : color === 'yellow'
                ? 'Word'
                : 'Star';
    return { index, color, label, isStart, isCentral, isPlanet };
  });
}

function getSpaceFill(color: SpaceColor): { fill: string; stroke: string; text: string } {
  switch (color) {
    case 'blue':
      return { fill: '#2563EB', stroke: '#1E40AF', text: '#FFFFFF' };
    case 'red':
      return { fill: '#DC2626', stroke: '#991B1B', text: '#FFFFFF' };
    case 'yellow':
      return { fill: '#CA8A04', stroke: '#854D0E', text: '#FFFFFF' };
    case 'green':
      return { fill: '#059669', stroke: '#065F46', text: '#FFFFFF' };
    case 'purple':
      return { fill: '#7C3AED', stroke: '#5B21B6', text: '#FFFFFF' };
  }
}

function getDeckIcon(deck: CraniumDeckColor) {
  switch (deck) {
    case 'blue':
      return <Palette className="w-4 h-4" />;
    case 'red':
      return <BookOpen className="w-4 h-4" />;
    case 'yellow':
      return <SpellCheck className="w-4 h-4" />;
    case 'green':
      return <Mic className="w-4 h-4" />;
  }
}

function getOrbitCoordinates(count: number): { x: number; y: number }[] {
  if (count === 12) {
    return [
      { x: 64, y: 78 },
      { x: 184, y: 56 },
      { x: 308, y: 74 },
      { x: 432, y: 56 },
      { x: 556, y: 74 },
      { x: 682, y: 102 },
      { x: 650, y: 204 },
      { x: 526, y: 224 },
      { x: 404, y: 202 },
      { x: 282, y: 224 },
      { x: 162, y: 202 },
      { x: 74, y: 214 },
    ];
  }
  return [
    { x: 58, y: 66 },
    { x: 162, y: 48 },
    { x: 268, y: 62 },
    { x: 374, y: 48 },
    { x: 480, y: 62 },
    { x: 586, y: 48 },
    { x: 686, y: 84 },
    { x: 696, y: 168 },
    { x: 610, y: 214 },
    { x: 512, y: 186 },
    { x: 416, y: 226 },
    { x: 320, y: 186 },
    { x: 224, y: 226 },
    { x: 132, y: 182 },
    { x: 74, y: 146 },
    { x: 146, y: 118 },
  ];
}

function PlanetCraniumBoard({
  spaces,
  teams,
  teamPositions,
  activeTeamKey,
  canNudge,
  onNudgeTeam,
}: {
  spaces: BoardSpace[];
  teams: TeamConfig[];
  teamPositions: Record<TeamKey, number>;
  activeTeamKey: TeamKey;
  canNudge: boolean;
  onNudgeTeam?: (key: TeamKey, delta: -1 | 1) => void;
}) {
  const coords = useMemo(() => getOrbitCoordinates(spaces.length), [spaces.length]);
  const pathD = useMemo(() => {
    if (coords.length === 0) return '';
    return coords.map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x} ${pt.y}`).join(' ');
  }, [coords]);

  const teamsBySpace = useMemo(() => {
    const map = new Map<number, TeamConfig[]>();
    teams.forEach((team) => {
      const pos = Math.max(0, Math.min(spaces.length - 1, teamPositions[team.key] ?? 0));
      const existing = map.get(pos) ?? [];
      existing.push(team);
      map.set(pos, existing);
    });
    return map;
  }, [teams, teamPositions, spaces.length]);

  const tokenOffsets = [
    { dx: -14, dy: -16 },
    { dx: 14, dy: -16 },
    { dx: -14, dy: 14 },
    { dx: 14, dy: 14 },
  ];

  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-[#E5DFD3] bg-[#FAF7F2] p-2 overflow-x-auto">
        <svg
          viewBox="0 0 760 272"
          className="w-full min-w-[480px] h-auto select-none"
          role="img"
          aria-label="Planet Cranium virtual board track"
        >
          <ellipse
            cx="380"
            cy="136"
            rx="340"
            ry="108"
            fill="none"
            stroke="#E5DFD3"
            strokeWidth="1.5"
            strokeDasharray="6 6"
          />
          <path
            d={pathD}
            fill="none"
            stroke="#D3C9B8"
            strokeWidth="14"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d={pathD}
            fill="none"
            stroke="#FFFDF9"
            strokeWidth="8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {spaces.map((space, i) => {
            const pt = coords[i];
            const palette = getSpaceFill(space.color);
            const r = space.isCentral ? 31 : space.isPlanet ? 23 : 19;
            return (
              <g key={space.index}>
                {space.isCentral && (
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={38}
                    fill="#F5F3FF"
                    stroke="#A78BFA"
                    strokeWidth="2.5"
                    strokeDasharray="5 4"
                  />
                )}
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={r}
                  fill={palette.fill}
                  stroke={palette.stroke}
                  strokeWidth="3"
                />
                <text
                  x={pt.x}
                  y={space.isCentral ? pt.y - 3 : pt.y + 4}
                  textAnchor="middle"
                  fill={palette.text}
                  fontSize={space.isCentral ? '10' : '9.5'}
                  fontWeight="800"
                  fontFamily="system-ui, sans-serif"
                >
                  {space.isCentral ? 'CRANIUM' : space.label.toUpperCase()}
                </text>
                {space.isCentral && (
                  <text
                    x={pt.x}
                    y={pt.y + 10}
                    textAnchor="middle"
                    fill="#FEF08A"
                    fontSize="9"
                    fontWeight="800"
                    fontFamily="system-ui, sans-serif"
                  >
                    CENTRAL
                  </text>
                )}
              </g>
            );
          })}
          {Array.from(teamsBySpace.entries()).map(([spaceIdx, spaceTeams]) => {
            const pt = coords[spaceIdx];
            return spaceTeams.map((team, tIdx) => {
              const offset =
                spaceTeams.length === 1
                  ? { dx: 0, dy: -24 }
                  : tokenOffsets[tIdx % tokenOffsets.length];
              const cx = pt.x + offset.dx;
              const cy = pt.y + offset.dy;
              const color = getMarkerColor(team.colorId);
              const isActive = team.key === activeTeamKey;

              return (
                <g key={team.key} style={{ transition: 'transform 350ms ease' }}>
                  {isActive && (
                    <circle
                      cx={cx}
                      cy={cy}
                      r={16}
                      fill="none"
                      stroke={color.hex}
                      strokeWidth="2.5"
                      opacity="0.7"
                    />
                  )}
                  <circle
                    cx={cx}
                    cy={cy}
                    r={12}
                    fill={color.buttonBg}
                    stroke="#FFFFFF"
                    strokeWidth="2.5"
                  />
                  <text
                    x={cx}
                    y={cy + 4}
                    textAnchor="middle"
                    fill="#FFFFFF"
                    fontSize="11"
                    fontWeight="900"
                    fontFamily="system-ui, sans-serif"
                  >
                    {team.short}
                  </text>
                </g>
              );
            });
          })}
        </svg>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {teams.map((team) => {
          const color = getMarkerColor(team.colorId);
          const pos = Math.max(0, Math.min(spaces.length - 1, teamPositions[team.key] ?? 0));
          const space = spaces[pos];
          const isActive = team.key === activeTeamKey;
          return (
            <div
              key={team.key}
              className={`rounded-xl border-2 px-2.5 py-2 flex items-center justify-between gap-2 ${
                isActive ? 'bg-white' : 'bg-[#FAF7F2] border-[#E5DFD3]'
              }`}
              style={isActive ? { borderColor: color.hex } : undefined}
            >
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="w-6 h-6 rounded-full text-xs font-extrabold text-white flex items-center justify-center shrink-0"
                  style={{ backgroundColor: color.buttonBg }}
                >
                  {team.short}
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-[#1F2430] truncate">{team.name}</p>
                  <p className="text-[10px] font-bold text-[#525B6E]">
                    {space.isCentral ? '★ Central' : `${pos + 1}/${spaces.length} · ${space.label}`}
                  </p>
                </div>
              </div>

              {canNudge && onNudgeTeam && (
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={pos <= 0}
                    onClick={() => onNudgeTeam(team.key, -1)}
                    className="p-1 rounded-md bg-white border border-[#D3C9B8] text-[#1F2430] hover:bg-[#F5EFE6] disabled:opacity-40"
                    aria-label={`Move ${team.name} back`}
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={pos >= spaces.length - 1}
                    onClick={() => onNudgeTeam(team.key, 1)}
                    className="p-1 rounded-md bg-white border border-[#D3C9B8] text-[#1F2430] hover:bg-[#F5EFE6] disabled:opacity-40"
                    aria-label={`Move ${team.name} forward`}
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function InlineSandTimer({
  totalSeconds,
  remainingSeconds,
  running,
  finished,
  canControl,
  onStart,
  onPause,
  onReset,
}: {
  totalSeconds: number;
  remainingSeconds: number;
  running: boolean;
  finished: boolean;
  canControl: boolean;
  onStart: () => void;
  onPause: () => void;
  onReset: () => void;
}) {
  const pct = totalSeconds > 0 ? Math.max(0, Math.min(100, (remainingSeconds / totalSeconds) * 100)) : 0;
  const isUrgent = remainingSeconds > 0 && remainingSeconds <= 10;

  return (
    <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] p-3 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className={`font-display text-2xl font-extrabold tabular-nums ${
              finished || isUrgent ? 'text-[#B91C1C]' : 'text-[#1F2430]'
            }`}
          >
            {formatTimerClock(remainingSeconds)}
          </span>
          {finished && (
            <span className="inline-flex items-center gap-1 text-xs font-extrabold text-[#B91C1C]">
              <BellRing className="w-3.5 h-3.5" /> Time&apos;s Up!
            </span>
          )}
        </div>

        {canControl && (
          <div className="flex items-center gap-1.5">
            {!running ? (
              <PrimaryButton
                size="sm"
                tone="plum"
                icon={<Play className="w-3.5 h-3.5 fill-current" />}
                onClick={onStart}
              >
                {finished ? 'Restart' : remainingSeconds < totalSeconds ? 'Resume' : `Start ${totalSeconds}s`}
              </PrimaryButton>
            ) : (
              <PrimaryButton
                size="sm"
                tone="amber"
                icon={<Pause className="w-3.5 h-3.5 fill-current" />}
                onClick={onPause}
              >
                Pause
              </PrimaryButton>
            )}
            <SecondaryButton
              size="sm"
              icon={<RotateCcw className="w-3.5 h-3.5" />}
              onClick={onReset}
              aria-label="Reset timer"
            >
              Reset
            </SecondaryButton>
          </div>
        )}
      </div>

      <div className="h-2 w-full rounded-full bg-[#EDE7DC] overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-300 ease-linear"
          style={{
            width: `${pct}%`,
            backgroundColor: finished || isUrgent ? '#DC2626' : '#6D28D9',
          }}
        />
      </div>
    </div>
  );
}

const CraniumModule: React.FC<GameCompanionProps> = ({
  game,
  players,
  awardPoints,
  soundEnabled,
}) => {
  const sync = useGameSync<CraniumPublicState, CraniumPrivateState>(game.id);

  const [orbitLength, setOrbitLength] = useState<OrbitLength>(12);
  const [finaleMode, setFinaleMode] = useState<FinaleMode>('classic');
  const [teamCount, setTeamCount] = useState<2 | 3 | 4>(2);
  const [teamConfigs, setTeamConfigs] = useState<TeamConfig[]>(DEFAULT_TEAMS);

  const spaces = useMemo(() => buildOrbitTrack(orbitLength), [orbitLength]);
  const activeTeams = useMemo(() => teamConfigs.slice(0, teamCount), [teamConfigs, teamCount]);

  const [teamPositions, setTeamPositions] = useState<Record<TeamKey, number>>({
    teamA: 0,
    teamB: 0,
    teamC: 0,
    teamD: 0,
  });

  const [centralProgress, setCentralProgress] = useState<Record<TeamKey, CraniumDeckColor[]>>({
    teamA: [],
    teamB: [],
    teamC: [],
    teamD: [],
  });

  const [activeTeamIdx, setActiveTeamIdx] = useState(0);
  const [winningTeam, setWinningTeam] = useState<TeamKey | null>(null);
  const [turnCount, setTurnCount] = useState(1);
  const [recentLog, setRecentLog] = useState<CraniumTurnLog[]>([]);
  const [lastMoveBanner, setLastMoveBanner] = useState<string | null>(null);
  const [turnStep, setTurnStep] = useState<TurnStep>('draw');
  const [rollFinishedForTurn, setRollFinishedForTurn] = useState(false);

  const [decks, setDecks] = useState<Record<CraniumDeckColor, CraniumCard[]>>(() => ({
    blue: shuffle(CRANIUM_CARDS_BY_DECK.blue),
    red: shuffle(CRANIUM_CARDS_BY_DECK.red),
    yellow: shuffle(CRANIUM_CARDS_BY_DECK.yellow),
    green: shuffle(CRANIUM_CARDS_BY_DECK.green),
  }));
  const [cursors, setCursors] = useState<Record<CraniumDeckColor, number>>({
    blue: 1,
    red: 0,
    yellow: 0,
    green: 0,
  });

  const [selectedDeck, setSelectedDeck] = useState<CraniumDeckColor>('blue');
  const [currentCard, setCurrentCard] = useState<CraniumCard>(() => decks.blue[0]);
  const [manualAllPlay, setManualAllPlay] = useState(false);
  const [answerRevealed, setAnswerRevealed] = useState(false);
  const [curtainKey, setCurtainKey] = useState(0);

  const [performerMemberId, setPerformerMemberId] = useState<string | null>(null);

  const [dieUnlocked, setDieUnlocked] = useState(false);
  const [dieBonusTeamKey, setDieBonusTeamKey] = useState<TeamKey | null>(null);
  const [dieFace, setDieFace] = useState<DieFace>('purple');
  const [rollingDie, setRollingDie] = useState(false);
  const rollIntervalRef = useRef<number | null>(null);

  const [awardPlayerId, setAwardPlayerId] = useState<string>(() => players[0]?.id ?? '');
  const [awardedVictoryPoints, setAwardedVictoryPoints] = useState(false);

  const [timerTotal, setTimerTotal] = useState(60);
  const [timerRemaining, setTimerRemaining] = useState(60);
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerFinished, setTimerFinished] = useState(false);
  const [timerEndAtMs, setTimerEndAtMs] = useState<number | null>(null);

  const [guestRemaining, setGuestRemaining] = useState(60);
  const [guestFinished, setGuestFinished] = useState(false);
  const guestLocalEndRef = useRef<number | null>(null);

  const soundRef = useRef(soundEnabled);
  soundRef.current = soundEnabled;

  useEffect(() => {
    if (players.length > 0 && !players.some((p) => p.id === awardPlayerId)) {
      setAwardPlayerId(players[0].id);
    }
  }, [players, awardPlayerId]);

  useEffect(() => {
    if (!sync.isLiveRoom || !sync.isHost || sync.members.length === 0) return;
    if (!performerMemberId || !sync.members.some((m) => m.id === performerMemberId)) {
      setPerformerMemberId(sync.members[0].id);
    }
  }, [sync.isLiveRoom, sync.isHost, sync.members, performerMemberId]);

  useEffect(() => {
    return () => {
      if (rollIntervalRef.current !== null) window.clearInterval(rollIntervalRef.current);
    };
  }, []);

  // Host Timer Loop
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

  const activeTeam = activeTeams[activeTeamIdx % activeTeams.length];
  const activeSpaceIdx = Math.max(
    0,
    Math.min(spaces.length - 1, teamPositions[activeTeam.key] ?? 0)
  );
  const activeSpace = spaces[activeSpaceIdx];
  const inCraniumCentral = Boolean(activeSpace.isCentral);
  const canChooseAnyDeck = Boolean(activeSpace.isPlanet || activeSpace.isCentral);
  const anyTeamAtCentral = activeTeams.some(
    (t) => (teamPositions[t.key] ?? 0) >= spaces.length - 1
  );

  const isAllPlay = !inCraniumCentral && (manualAllPlay || Boolean(currentCard.allPlay));
  const deckMeta = CRANIUM_DECK_MAP[currentCard.deck];

  const resetTimer = useCallback(
    (secs?: number) => {
      const dur = secs ?? timerTotal;
      setTimerRunning(false);
      setTimerFinished(false);
      setTimerEndAtMs(null);
      setTimerTotal(dur);
      setTimerRemaining(dur);
    },
    [timerTotal]
  );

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

  const drawCard = useCallback(
    (deckColor: CraniumDeckColor, silent = false) => {
      const stack = decks[deckColor];
      const idx = cursors[deckColor];
      if (idx >= stack.length) {
        const fresh = shuffle(CRANIUM_CARDS_BY_DECK[deckColor]);
        setDecks((prev) => ({ ...prev, [deckColor]: fresh }));
        setCursors((prev) => ({ ...prev, [deckColor]: 1 }));
        setCurrentCard(fresh[0]);
      } else {
        setCurrentCard(stack[idx]);
        setCursors((prev) => ({ ...prev, [deckColor]: idx + 1 }));
      }
      setSelectedDeck(deckColor);
      setManualAllPlay(false);
      setAnswerRevealed(false);
      setCurtainKey((k) => k + 1);
      resetTimer(timerTotal);
      if (!silent) playClick(soundRef.current);
    },
    [decks, cursors, resetTimer, timerTotal]
  );

  const advanceToNextTeam = useCallback(
    (nextTeamOffset = 1) => {
      const nextIdx = (activeTeamIdx + nextTeamOffset) % activeTeams.length;
      const nextTeam = activeTeams[nextIdx];
      const nextPos = Math.max(0, Math.min(spaces.length - 1, teamPositions[nextTeam.key] ?? 0));
      const nextSpace = spaces[nextPos];
      setActiveTeamIdx(nextIdx);
      setTurnCount((t) => t + 1);
      setDieUnlocked(false);
      setDieBonusTeamKey(null);
      setRollFinishedForTurn(false);
      setTurnStep('draw');
      if (nextSpace.color !== 'purple') {
        setSelectedDeck(nextSpace.color);
      } else if (nextSpace.isCentral) {
        const completed = centralProgress[nextTeam.key] ?? [];
        const remainingColor =
          CRANIUM_DECKS.find((d) => !completed.includes(d.id))?.id ?? selectedDeck;
        setSelectedDeck(remainingColor);
      }
    },
    [activeTeamIdx, activeTeams, spaces, teamPositions, centralProgress, selectedDeck]
  );

  const handleOrbitLengthChange = (nextLen: OrbitLength) => {
    if (nextLen === orbitLength) return;
    setOrbitLength(nextLen);
    const maxIdx = nextLen - 1;
    setTeamPositions((prev) => ({
      teamA: Math.min(prev.teamA, maxIdx),
      teamB: Math.min(prev.teamB, maxIdx),
      teamC: Math.min(prev.teamC, maxIdx),
      teamD: Math.min(prev.teamD, maxIdx),
    }));
    playClick(soundEnabled);
  };

  const handleNudgeTeam = (key: TeamKey, delta: -1 | 1) => {
    const nextPos = Math.max(0, Math.min(spaces.length - 1, (teamPositions[key] ?? 0) + delta));
    setTeamPositions((prev) => ({
      ...prev,
      [key]: nextPos,
    }));
    if (key === activeTeam.key) {
      const landed = spaces[nextPos];
      if (landed.color !== 'purple') {
        setSelectedDeck(landed.color);
      } else if (landed.isCentral) {
        const completed = centralProgress[key] ?? [];
        const remainingColor = CRANIUM_DECKS.find((d) => !completed.includes(d.id))?.id;
        if (remainingColor) setSelectedDeck(remainingColor);
      }
    }
    playClick(soundEnabled);
  };

  const handleDrawAndPlay = (deckColor: CraniumDeckColor) => {
    drawCard(deckColor);
    setTurnStep('play');
  };

  const handleRegularSuccess = () => {
    if (winningTeam) return;
    setTimerRunning(false);
    setTimerEndAtMs(null);
    playChime(soundEnabled);

    if (inCraniumCentral) {
      const already = centralProgress[activeTeam.key] ?? [];
      const updated = already.includes(currentCard.deck)
        ? already
        : [...already, currentCard.deck];
      setCentralProgress((prev) => ({ ...prev, [activeTeam.key]: updated }));

      const won = finaleMode === 'quick' || updated.length >= 4;
      setRecentLog((prev) => [
        {
          teamName: activeTeam.name,
          deck: currentCard.deck,
          challengeType: currentCard.challengeType,
          success: true,
          note: won ? 'Cranium Central VICTORY!' : `Central ${updated.length}/4`,
        },
        ...prev.slice(0, 14),
      ]);

      if (won) {
        setWinningTeam(activeTeam.key);
        setLastMoveBanner(`${activeTeam.name} conquered Cranium Central!`);
        window.setTimeout(() => playChime(soundRef.current), 240);
      } else {
        setLastMoveBanner(
          `${activeTeam.name} cleared ${CRANIUM_DECK_MAP[currentCard.deck].name} (${updated.length}/4)!`
        );
        const nextNeeded = CRANIUM_DECKS.find((d) => !updated.includes(d.id))?.id ?? 'blue';
        setSelectedDeck(nextNeeded);
        setTurnStep('draw');
      }
      return;
    }

    setDieUnlocked(true);
    setDieBonusTeamKey(activeTeam.key);
    setRollFinishedForTurn(false);
    setTurnStep('roll');
    setLastMoveBanner(`${activeTeam.name} nailed it! Roll the Color Die!`);
    setRecentLog((prev) => [
      {
        teamName: activeTeam.name,
        deck: currentCard.deck,
        challengeType: currentCard.challengeType,
        success: true,
        note: 'Unlocked Color Die',
      },
      ...prev.slice(0, 14),
    ]);
  };

  const handleCardMissed = () => {
    if (winningTeam) return;
    setTimerRunning(false);
    setTimerEndAtMs(null);
    setAnswerRevealed(true);
    playClick(soundEnabled);
    setLastMoveBanner(`${activeTeam.name} missed — next team's turn.`);
    setRecentLog((prev) => [
      {
        teamName: activeTeam.name,
        deck: currentCard.deck,
        challengeType: currentCard.challengeType,
        success: false,
        note: 'Turn passed',
      },
      ...prev.slice(0, 14),
    ]);
    advanceToNextTeam(1);
  };

  const handleAllPlayWinner = (winnerKey: TeamKey | 'none') => {
    if (winningTeam) return;
    setTimerRunning(false);
    setTimerEndAtMs(null);

    if (winnerKey === 'none') {
      setLastMoveBanner('All-Play stumped everyone!');
      advanceToNextTeam(1);
      return;
    }

    const winnerTeam = activeTeams.find((t) => t.key === winnerKey) ?? activeTeam;
    playChime(soundEnabled);
    setDieUnlocked(true);
    setDieBonusTeamKey(winnerTeam.key);
    setRollFinishedForTurn(false);
    setTurnStep('roll');
    setLastMoveBanner(`⚡ All-Play Winner: ${winnerTeam.name}! Roll Bonus Die!`);
  };

  const handleRollColorDie = () => {
    if (!dieUnlocked || rollingDie || winningTeam) return;
    const rollerKey = dieBonusTeamKey ?? activeTeam.key;
    const rollerTeam = activeTeams.find((t) => t.key === rollerKey) ?? activeTeam;

    setRollingDie(true);
    let ticks = 0;
    const faceOrder: DieFace[] = ['blue', 'red', 'yellow', 'green', 'purple'];
    const finalFace = faceOrder[Math.floor(Math.random() * faceOrder.length)];

    if (rollIntervalRef.current !== null) window.clearInterval(rollIntervalRef.current);
    rollIntervalRef.current = window.setInterval(() => {
      ticks += 1;
      setDieFace(faceOrder[ticks % faceOrder.length]);
      playTick(false, soundRef.current);

      if (ticks >= 12) {
        if (rollIntervalRef.current !== null) {
          window.clearInterval(rollIntervalRef.current);
          rollIntervalRef.current = null;
        }
        setDieFace(finalFace);
        setRollingDie(false);
        playChime(soundRef.current);

        const currentPos = teamPositions[rollerTeam.key] ?? 0;
        let nextPos = spaces.length - 1;
        for (let i = currentPos + 1; i < spaces.length; i++) {
          if (spaces[i].isCentral || spaces[i].color === finalFace) {
            nextPos = i;
            break;
          }
        }

        const landedSpace = spaces[nextPos];
        setTeamPositions((prev) => ({
          ...prev,
          [rollerTeam.key]: nextPos,
        }));

        const faceLabel = DIE_FACE_MAP[finalFace].label;
        setLastMoveBanner(
          landedSpace.isCentral
            ? `🎲 ${faceLabel} — ${rollerTeam.name} reached CRANIUM CENTRAL!`
            : `🎲 ${faceLabel} — ${rollerTeam.name} moved to Space ${nextPos + 1} (${landedSpace.label})!`
        );

        setDieUnlocked(false);
        setRollFinishedForTurn(true);
      }
    }, 85);
  };

  const handleToggleCentralColor = (teamKey: TeamKey, color: CraniumDeckColor) => {
    setCentralProgress((prev) => {
      const current = prev[teamKey] ?? [];
      const exists = current.includes(color);
      const next = exists ? current.filter((c) => c !== color) : [...current, color];
      if (!exists && (finaleMode === 'quick' || next.length >= 4)) {
        setWinningTeam(teamKey);
        playChime(soundEnabled);
      }
      return { ...prev, [teamKey]: next };
    });
    playClick(soundEnabled);
  };

  const handleResetGame = () => {
    setTeamPositions({ teamA: 0, teamB: 0, teamC: 0, teamD: 0 });
    setCentralProgress({ teamA: [], teamB: [], teamC: [], teamD: [] });
    setActiveTeamIdx(0);
    setWinningTeam(null);
    setTurnCount(1);
    setRecentLog([]);
    setLastMoveBanner(null);
    setDieUnlocked(false);
    setDieBonusTeamKey(null);
    setRollFinishedForTurn(false);
    setTurnStep('draw');
    setAwardedVictoryPoints(false);
    drawCard('blue', true);
    playChime(soundEnabled);
  };

  const handleAwardWinnerGlobalPoints = () => {
    if (!awardPlayerId || awardedVictoryPoints) return;
    const teamLabel = winningTeam
      ? (activeTeams.find((t) => t.key === winningTeam)?.name ?? 'Cranium Winner')
      : 'Cranium';
    awardPoints(awardPlayerId, 5, `Cranium Champion (${teamLabel})`);
    setAwardedVictoryPoints(true);
    playChime(soundEnabled);
  };

  // Host publishes Live Table State with STRICT ZERO-LEAK PRIVACY!
  useEffect(() => {
    if (!sync.isLiveRoom || !sync.isHost) return;

    const isPeekDeck = deckMeta.privacyMode === 'peek';
    const performerMember =
      sync.members.find((m) => m.id === performerMemberId) ?? sync.members[0] ?? null;

    const publicState: CraniumPublicState = {
      orbitLength,
      finaleMode,
      teamCount,
      teams: activeTeams,
      teamPositions,
      centralProgress,
      activeTeamIdx,
      selectedDeck,
      currentCardMeta: {
        id: currentCard.id,
        deck: currentCard.deck,
        challengeType: currentCard.challengeType,
        allPlay: isAllPlay,
      },
      publicPrompt: !isPeekDeck || answerRevealed ? currentCard.prompt : null,
      publicOptions: !isPeekDeck && currentCard.options ? currentCard.options : null,
      answerRevealed,
      revealedAnswer: answerRevealed ? currentCard.answer : null,
      revealedNote: answerRevealed ? currentCard.note : null,
      performerMemberId: performerMember?.id ?? null,
      performerName: performerMember?.name ?? 'Active Performer',
      dieUnlocked,
      dieBonusTeamKey,
      dieFace,
      rollingDie,
      lastMoveBanner,
      winningTeam,
      turnCount,
      recentLog: recentLog.slice(0, 8),
      timer: {
        running: timerRunning,
        endAtMs: timerEndAtMs,
        remainingSeconds: timerRemaining,
        totalSeconds: timerTotal,
        finished: timerFinished,
        syncedAtMs: Date.now(),
      },
    };

    const privateByMemberId: Record<string, CraniumPrivateState> = {};
    sync.members.forEach((m) => {
      const isPerformer = Boolean(performerMember && m.id === performerMember.id);
      privateByMemberId[m.id] = {
        isPerformer,
        secretCard: isPerformer && isPeekDeck ? currentCard : null,
      };
    });

    sync.publishState(publicState, privateByMemberId);
  }, [
    sync.isLiveRoom,
    sync.isHost,
    sync.members,
    sync.publishState,
    deckMeta.privacyMode,
    performerMemberId,
    orbitLength,
    finaleMode,
    teamCount,
    activeTeams,
    teamPositions,
    centralProgress,
    activeTeamIdx,
    selectedDeck,
    currentCard,
    isAllPlay,
    answerRevealed,
    dieUnlocked,
    dieBonusTeamKey,
    dieFace,
    rollingDie,
    lastMoveBanner,
    winningTeam,
    turnCount,
    recentLog,
    timerRunning,
    timerEndAtMs,
    timerRemaining,
    timerTotal,
    timerFinished,
  ]);

  // ==================== GUEST LIVE TABLE VIEW ====================
  if (sync.isGuest) {
    const pub = sync.publicState;
    const priv = sync.myPrivate;

    if (!pub) {
      return <GuestSyncCard title="Syncing Cranium…" />;
    }

    const guestSpaces = buildOrbitTrack(pub.orbitLength);
    const guestActiveTeam = pub.teams[pub.activeTeamIdx % pub.teams.length] ?? pub.teams[0];
    const guestDeckMeta = CRANIUM_DECK_MAP[pub.currentCardMeta.deck];
    const guestDieMeta = DIE_FACE_MAP[pub.dieFace];
    const amPerformer = Boolean(priv?.isPerformer && priv?.secretCard);
    const guestPos = pub.teamPositions[guestActiveTeam.key] ?? 0;

    return (
      <div className="space-y-3">
        <CompactScoreStrip
          left={`Turn ${pub.turnCount}`}
          items={[
            {
              label: guestActiveTeam.name,
              value: `${guestPos + 1}/${guestSpaces.length}`,
              dotColor: getMarkerColor(guestActiveTeam.colorId).hex,
              tone: 'plum',
            },
          ]}
        />

        {pub.winningTeam && (
          <RoundEndCard
            eyebrow="Planet Cranium Champions"
            title={`${pub.teams.find((t) => t.key === pub.winningTeam)?.name ?? 'Champions'} Win!`}
            tone="plum"
            icon={<Crown className="w-5 h-5" />}
            waitingMessage="Waiting for Host to start a new game…"
          />
        )}

        {pub.lastMoveBanner && <InlineTip tone="warm">{pub.lastMoveBanner}</InlineTip>}

        <StageCard
          accentColor={guestDeckMeta.hex}
          eyebrow={`${guestDeckMeta.name} · ${pub.currentCardMeta.challengeType}`}
          headerAction={
            pub.currentCardMeta.allPlay ? (
              <span className="px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-[#B45309] text-white">
                ⚡ All-Play
              </span>
            ) : undefined
          }
        >
          <div className="space-y-3">
            {amPerformer && priv?.secretCard ? (
              <PassPhoneCard
                mode="hold"
                playerName={sync.me?.name}
                markerColorId={guestDeckMeta.id === 'blue' ? 'cobalt' : 'emerald'}
                title="Your Secret Clue"
                hint="Hold to peek privately."
                revealLabel="Hold to Peek Clue"
                resetKey={priv.secretCard.id}
              >
                <div className="text-center space-y-1.5">
                  <h3 className="font-display text-3xl font-extrabold text-[#1F2430]">
                    {priv.secretCard.prompt}
                  </h3>
                  {priv.secretCard.answer !== priv.secretCard.prompt && (
                    <p className="inline-block px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
                      Team must guess: {priv.secretCard.answer}
                    </p>
                  )}
                  <p className="text-xs font-semibold text-[#525B6E]">{priv.secretCard.note}</p>
                </div>
              </PassPhoneCard>
            ) : pub.publicPrompt ? (
              <div className="rounded-xl border border-[#E5DFD3] bg-[#FAF7F2] p-4 space-y-2.5 text-center">
                <h3 className="font-display text-xl font-extrabold text-[#1F2430] leading-snug">
                  {pub.publicPrompt}
                </h3>
                {pub.publicOptions && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-left">
                    {pub.publicOptions.map((opt, idx) => {
                      const isCorrect = Boolean(pub.answerRevealed && opt === pub.revealedAnswer);
                      return (
                        <div
                          key={opt}
                          className={`px-3 py-2 rounded-xl border text-sm font-bold ${
                            isCorrect
                              ? 'bg-[#ECFDF5] border-[#059669] text-[#065F46]'
                              : 'bg-white border-[#D3C9B8] text-[#1F2430]'
                          }`}
                        >
                          <span className="font-extrabold text-[#6D28D9] mr-1.5">
                            {String.fromCharCode(65 + idx)}.
                          </span>
                          {opt}
                        </div>
                      );
                    })}
                  </div>
                )}
                {pub.answerRevealed && pub.revealedAnswer && (
                  <div className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] p-3">
                    <p
                      className={`font-display text-lg font-extrabold text-[#065F46] ${
                        pub.currentCardMeta.challengeType === 'Spell Backwards' ? 'tracking-wider' : ''
                      }`}
                    >
                      {pub.revealedAnswer}
                    </p>
                    {pub.revealedNote && (
                      <p className="text-xs font-medium text-[#047857] mt-0.5">
                        {pub.revealedNote}
                      </p>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-xl border-2 border-dashed border-[#D3C9B8] bg-[#FAF7F2] p-5 text-center">
                <p className="font-display text-lg font-extrabold text-[#1F2430]">
                  Eyes on {pub.performerName}!
                </p>
              </div>
            )}

            <InlineSandTimer
              totalSeconds={pub.timer.totalSeconds}
              remainingSeconds={guestRemaining}
              running={pub.timer.running}
              finished={guestFinished}
              canControl={false}
              onStart={() => {}}
              onPause={() => {}}
              onReset={() => {}}
            />

            {(pub.rollingDie || pub.dieUnlocked) && (
              <div className="flex items-center justify-center gap-3 pt-1">
                <div
                  className="w-12 h-12 rounded-xl flex items-center justify-center text-white font-display text-xs font-extrabold"
                  style={{ backgroundColor: guestDieMeta.bg }}
                >
                  {guestDieMeta.shortLabel}
                </div>
                <span className="text-xs font-bold text-[#1F2430]">
                  {pub.rollingDie ? 'Rolling Color Die…' : 'Color Die Unlocked!'}
                </span>
              </div>
            )}
          </div>
        </StageCard>

        <CollapsiblePanel title="Track Map" icon={<Orbit className="w-4 h-4" />}>
          <PlanetCraniumBoard
            spaces={guestSpaces}
            teams={pub.teams}
            teamPositions={pub.teamPositions}
            activeTeamKey={guestActiveTeam.key}
            canNudge={false}
          />
        </CollapsiblePanel>
      </div>
    );
  }

  // ==================== HOST / SOLO 3-STEP TURN WIZARD ====================
  const activeDieMeta = DIE_FACE_MAP[dieFace];
  const rollerTeam = dieBonusTeamKey
    ? (activeTeams.find((t) => t.key === dieBonusTeamKey) ?? activeTeam)
    : activeTeam;
  const nextTeamName = activeTeams[(activeTeamIdx + 1) % activeTeams.length]?.name ?? 'Next Team';
  const stepIndex = turnStep === 'draw' ? 0 : turnStep === 'play' ? 1 : 2;
  const chosenDeckMeta = CRANIUM_DECK_MAP[selectedDeck];

  return (
    <div className="space-y-3">
      {/* Compact Score Strip */}
      <CompactScoreStrip
        left={`Turn ${turnCount}`}
        items={[
          {
            label: activeTeam.name,
            value: activeSpace.isCentral
              ? 'Central'
              : `Space ${activeSpaceIdx + 1}/${spaces.length}`,
            dotColor: getMarkerColor(activeTeam.colorId).hex,
            tone: 'plum',
          },
        ]}
      />

      {/* 3-Step Turn Wizard Bar */}
      {!winningTeam && (
        <GameStepBar
          steps={['Draw Card', 'Play Challenge', 'Roll Die']}
          currentStep={stepIndex}
          accentColor="#6D28D9"
          onBack={turnStep === 'play' ? () => setTurnStep('draw') : undefined}
        />
      )}

      {/* Options Disclosure */}
      <OptionsDisclosure
        summary={[`${teamCount} Teams`, `${orbitLength} Spaces`, `${timerTotal}s`]}
      >
        <div className="flex flex-wrap gap-3">
          <ChoicePills
            label="Game Length"
            value={orbitLength}
            onChange={handleOrbitLengthChange}
            accentColor="#6D28D9"
            size="sm"
            options={[
              { value: 12, label: '12 Spaces' },
              { value: 16, label: '16 Spaces' },
            ]}
          />

          <ChoicePills
            label="Teams"
            value={teamCount}
            onChange={(cnt) => {
              setTeamCount(cnt);
              setActiveTeamIdx(0);
              playClick(soundEnabled);
            }}
            accentColor="#6D28D9"
            size="sm"
            options={[
              { value: 2, label: '2' },
              { value: 3, label: '3' },
              { value: 4, label: '4' },
            ]}
          />
        </div>

        <ChoicePills
          label="Central Finale"
          value={finaleMode}
          onChange={(m) => {
            setFinaleMode(m);
            playClick(soundEnabled);
          }}
          accentColor="#6D28D9"
          size="sm"
          options={[
            { value: 'quick', label: 'Quick (1 Card)' },
            { value: 'classic', label: 'Classic (4 Colors)' },
          ]}
        />

        <ChoicePills
          label="Timer Duration"
          value={timerTotal}
          onChange={(secs) => {
            resetTimer(secs);
            playClick(soundEnabled);
          }}
          accentColor="#6D28D9"
          size="sm"
          options={TIMER_PRESETS.map((s) => ({ value: s, label: `${s}s` }))}
        />

        <ChoicePills
          label="Active Team"
          value={activeTeam.key}
          onChange={(key) => {
            const idx = activeTeams.findIndex((t) => t.key === key);
            if (idx >= 0) {
              setActiveTeamIdx(idx);
              const pos = Math.max(0, Math.min(spaces.length - 1, teamPositions[key] ?? 0));
              const sp = spaces[pos];
              if (sp.color !== 'purple') {
                setSelectedDeck(sp.color);
              } else if (sp.isCentral) {
                const completed = centralProgress[key] ?? [];
                const remainingColor = CRANIUM_DECKS.find((d) => !completed.includes(d.id))?.id;
                if (remainingColor) setSelectedDeck(remainingColor);
              }
              playClick(soundEnabled);
            }
          }}
          accentColor="#6D28D9"
          size="sm"
          options={activeTeams.map((t) => ({ value: t.key, label: t.name }))}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {activeTeams.map((team, idx) => (
            <input
              key={team.key}
              type="text"
              value={team.name}
              aria-label={`Team ${idx + 1} Name`}
              onChange={(e) => {
                const val = e.target.value;
                setTeamConfigs((prev) =>
                  prev.map((item) => (item.key === team.key ? { ...item, name: val } : item))
                );
              }}
              className="w-full px-3 py-1.5 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-xs font-bold focus:outline-none focus:ring-2 focus:ring-[#6D28D9]"
            />
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          {!inCraniumCentral && (
            <SecondaryButton
              size="sm"
              variant={isAllPlay ? 'warm' : 'outline'}
              icon={<Zap className="w-3.5 h-3.5" />}
              onClick={() => {
                setManualAllPlay((v) => !v);
                playClick(soundEnabled);
              }}
            >
              All-Play: {isAllPlay ? 'On' : 'Off'}
            </SecondaryButton>
          )}
          <ConfirmButton
            label="New Game"
            confirmLabel="Confirm Reset?"
            icon={<RotateCcw className="w-3.5 h-3.5" />}
            onConfirm={handleResetGame}
          />
        </div>
      </OptionsDisclosure>

      {lastMoveBanner && <InlineTip tone="warm">{lastMoveBanner}</InlineTip>}

      {/* Victory Banner */}
      {winningTeam ? (
        <RoundEndCard
          eyebrow="Planet Cranium Champions"
          title={`${activeTeams.find((t) => t.key === winningTeam)?.name ?? 'Champions'} Win!`}
          tone="plum"
          icon={<Crown className="w-5 h-5" />}
          primaryAction={{
            label: 'Play Another Game',
            onClick: handleResetGame,
            icon: <RotateCcw className="w-4 h-4" />,
          }}
        >
          {players.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={awardPlayerId}
                onChange={(e) => setAwardPlayerId(e.target.value)}
                className="flex-1 min-w-[140px] px-3 py-2 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-xs font-bold"
              >
                {players.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
              <PrimaryButton
                size="sm"
                tone="emerald"
                disabled={awardedVictoryPoints}
                icon={<Check className="w-3.5 h-3.5" />}
                onClick={handleAwardWinnerGlobalPoints}
              >
                {awardedVictoryPoints ? '+5 Awarded' : 'Award +5 Bonus'}
              </PrimaryButton>
            </div>
          )}
        </RoundEndCard>
      ) : turnStep === 'draw' ? (
        /* STEP 1: Draw Card */
        <StageCard
          eyebrow={`${activeTeam.name} · ${
            activeSpace.isCentral ? 'Cranium Central' : activeSpace.label
          }`}
          title={canChooseAnyDeck ? 'Choose a Deck' : `Ready for ${chosenDeckMeta.name}`}
          accentColor={chosenDeckMeta.hex}
          footer={
            <PrimaryButton
              fullWidth
              size="lg"
              accentColor={chosenDeckMeta.buttonBg}
              icon={getDeckIcon(selectedDeck)}
              onClick={() => handleDrawAndPlay(selectedDeck)}
            >
              Draw {chosenDeckMeta.name} Card
            </PrimaryButton>
          }
        >
          {canChooseAnyDeck ? (
            <div className="grid grid-cols-2 gap-2">
              {CRANIUM_DECKS.map((deck) => {
                const active = selectedDeck === deck.id;
                const cleared =
                  inCraniumCentral && (centralProgress[activeTeam.key] ?? []).includes(deck.id);
                return (
                  <button
                    key={deck.id}
                    type="button"
                    onClick={() => {
                      setSelectedDeck(deck.id);
                      playClick(soundEnabled);
                    }}
                    className="rounded-xl p-3 text-left border-2 transition flex flex-col gap-1"
                    style={
                      active
                        ? {
                            backgroundColor: deck.buttonBg,
                            borderColor: deck.buttonBg,
                            color: '#FFFFFF',
                          }
                        : {
                            backgroundColor: deck.softBg,
                            borderColor: deck.borderHex,
                            color: deck.softText,
                          }
                    }
                  >
                    <div className="flex items-center justify-between">
                      {getDeckIcon(deck.id)}
                      {cleared && <Check className="w-3.5 h-3.5" />}
                    </div>
                    <span className="font-display text-sm font-extrabold leading-tight">
                      {deck.name}
                    </span>
                    <span className="text-[10px] font-semibold opacity-80 leading-snug">
                      {CRANIUM_CARDS_BY_DECK[deck.id].length} cards
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div
              className="rounded-xl p-4 border-2 flex items-center justify-between gap-3"
              style={{
                backgroundColor: chosenDeckMeta.softBg,
                borderColor: chosenDeckMeta.borderHex,
                color: chosenDeckMeta.softText,
              }}
            >
              <div className="flex items-center gap-2.5">
                <span
                  className="w-10 h-10 rounded-xl text-white flex items-center justify-center shrink-0"
                  style={{ backgroundColor: chosenDeckMeta.buttonBg }}
                >
                  {getDeckIcon(chosenDeckMeta.id)}
                </span>
                <div>
                  <div className="font-display text-base font-extrabold text-[#1F2430]">
                    {chosenDeckMeta.name}
                  </div>
                  <div className="text-xs font-bold opacity-80">
                    Space {activeSpaceIdx + 1} of {spaces.length}
                  </div>
                </div>
              </div>
            </div>
          )}
        </StageCard>
      ) : turnStep === 'play' ? (
        /* STEP 2: Play Challenge */
        <StageCard
          accentColor={deckMeta.hex}
          eyebrow={
            <span className="inline-flex items-center gap-1.5">
              <span>{deckMeta.name}</span>
              <span>·</span>
              <span>{currentCard.challengeType}</span>
              {isAllPlay && (
                <span className="px-1.5 py-0.5 rounded bg-[#B45309] text-white text-[10px]">
                  ⚡ ALL-PLAY
                </span>
              )}
            </span>
          }
          headerAction={
            <SecondaryButton
              size="sm"
              variant="ghost"
              icon={<Shuffle className="w-3.5 h-3.5" />}
              onClick={() => drawCard(selectedDeck)}
            >
              Skip
            </SecondaryButton>
          }
          footer={
            isAllPlay ? (
              <div className="w-full space-y-2">
                <p className="text-xs font-extrabold uppercase tracking-wider text-[#92400E]">
                  ⚡ Tap All-Play Winner:
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {activeTeams.map((team) => (
                    <PrimaryButton
                      key={team.key}
                      size="sm"
                      fullWidth
                      accentColor={getMarkerColor(team.colorId).buttonBg}
                      onClick={() => handleAllPlayWinner(team.key)}
                    >
                      {team.name}
                    </PrimaryButton>
                  ))}
                  <SecondaryButton
                    size="sm"
                    fullWidth
                    onClick={() => handleAllPlayWinner('none')}
                  >
                    Nobody
                  </SecondaryButton>
                </div>
              </div>
            ) : (
              <div className="w-full grid grid-cols-2 gap-2">
                <PrimaryButton
                  fullWidth
                  tone="emerald"
                  size="lg"
                  icon={<CheckCircle2 className="w-4 h-4" />}
                  onClick={handleRegularSuccess}
                >
                  {inCraniumCentral ? 'Cleared!' : 'Got It!'}
                </PrimaryButton>
                <SecondaryButton
                  fullWidth
                  variant="danger"
                  size="lg"
                  icon={<XCircle className="w-4 h-4" />}
                  onClick={handleCardMissed}
                >
                  Missed
                </SecondaryButton>
              </div>
            )
          }
        >
          <div className="space-y-3">
            {/* Live Room Performer Picker */}
            {sync.isLiveRoom && deckMeta.privacyMode === 'peek' && sync.members.length > 0 && (
              <ChoicePills
                label="Send Secret Clue Privately To"
                value={performerMemberId ?? ''}
                onChange={(id) => {
                  setPerformerMemberId(id);
                  playClick(soundEnabled);
                }}
                accentColor={deckMeta.buttonBg}
                size="sm"
                options={sync.members.map((m) => ({ value: m.id, label: m.name }))}
              />
            )}

            {/* Peek Deck vs Reader Deck */}
            {deckMeta.privacyMode === 'peek' ? (
              <div className="space-y-2.5">
                <PassPhoneCard
                  mode="hold"
                  markerColorId={deckMeta.id === 'blue' ? 'cobalt' : 'emerald'}
                  title={currentCard.challengeType}
                  hint={
                    isAllPlay
                      ? 'One performer per team peeks privately.'
                      : 'Hold to peek privately.'
                  }
                  revealLabel="Hold to Peek Clue"
                  resetKey={curtainKey}
                >
                  <div className="text-center space-y-1.5">
                    <h3 className="font-display text-3xl font-extrabold text-[#1F2430]">
                      {currentCard.prompt}
                    </h3>
                    {currentCard.answer !== currentCard.prompt && (
                      <p className="inline-block px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
                        Team must guess: {currentCard.answer}
                      </p>
                    )}
                    <p className="text-xs font-semibold text-[#525B6E]">{currentCard.note}</p>
                  </div>
                </PassPhoneCard>

                <div className="flex justify-end">
                  <SecondaryButton
                    size="sm"
                    variant="ghost"
                    icon={
                      answerRevealed ? (
                        <EyeOff className="w-3.5 h-3.5" />
                      ) : (
                        <Eye className="w-3.5 h-3.5" />
                      )
                    }
                    onClick={() => {
                      setAnswerRevealed((v) => !v);
                      playClick(soundEnabled);
                    }}
                  >
                    {answerRevealed ? 'Hide Clue' : 'Reveal to Table'}
                  </SecondaryButton>
                </div>

                {answerRevealed && (
                  <div className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] p-3 text-center">
                    <p className="font-display text-lg font-extrabold text-[#065F46]">
                      {currentCard.answer}
                    </p>
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-xl border border-[#E5DFD3] bg-[#FAF7F2] p-4 space-y-3">
                <h3 className="font-display text-lg sm:text-xl font-extrabold text-[#1F2430] leading-snug text-center">
                  {currentCard.prompt}
                </h3>

                {currentCard.options && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {currentCard.options.map((opt, idx) => {
                      const isCorrect = answerRevealed && opt === currentCard.answer;
                      return (
                        <div
                          key={opt}
                          className={`px-3 py-2 rounded-xl border text-sm font-bold ${
                            isCorrect
                              ? 'bg-[#ECFDF5] border-[#059669] text-[#065F46]'
                              : 'bg-white border-[#D3C9B8] text-[#1F2430]'
                          }`}
                        >
                          <span className="font-extrabold mr-1.5 text-[#6D28D9]">
                            {String.fromCharCode(65 + idx)}.
                          </span>
                          {opt}
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="pt-2 border-t border-[#E5DFD3] flex flex-col items-center gap-2">
                  <SecondaryButton
                    size="sm"
                    icon={
                      answerRevealed ? (
                        <EyeOff className="w-3.5 h-3.5" />
                      ) : (
                        <Eye className="w-3.5 h-3.5" />
                      )
                    }
                    onClick={() => {
                      setAnswerRevealed((v) => !v);
                      playClick(soundEnabled);
                    }}
                  >
                    {answerRevealed ? 'Hide Answer' : 'Reveal Answer'}
                  </SecondaryButton>

                  {answerRevealed && (
                    <div className="w-full rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] p-3 text-center">
                      <p
                        className={`font-display text-lg font-extrabold text-[#065F46] ${
                          currentCard.challengeType === 'Spell Backwards' ? 'tracking-wider' : ''
                        }`}
                      >
                        {currentCard.answer}
                      </p>
                      <p className="text-xs font-semibold text-[#047857] mt-0.5">
                        {currentCard.note}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Sleek Inline 60s Sand Timer */}
            <InlineSandTimer
              totalSeconds={timerTotal}
              remainingSeconds={timerRemaining}
              running={timerRunning}
              finished={timerFinished}
              canControl={true}
              onStart={startTimer}
              onPause={pauseTimer}
              onReset={() => resetTimer(timerTotal)}
            />
          </div>
        </StageCard>
      ) : (
        /* STEP 3: Roll Color Die */
        <StageCard
          eyebrow={rollerTeam.name}
          title={rollFinishedForTurn ? 'Position Updated!' : 'Roll the Color Die'}
          accentColor={activeDieMeta.bg}
          footer={
            rollFinishedForTurn ? (
              <PrimaryButton
                fullWidth
                size="lg"
                tone="plum"
                trailingIcon={<ArrowRight className="w-4 h-4" />}
                onClick={() => advanceToNextTeam(1)}
              >
                Next Team ({nextTeamName})
              </PrimaryButton>
            ) : (
              <PrimaryButton
                fullWidth
                size="lg"
                tone="plum"
                disabled={rollingDie}
                icon={<Dices className="w-5 h-5" />}
                onClick={handleRollColorDie}
              >
                {rollingDie ? 'Rolling…' : `Roll Color Die for ${rollerTeam.name}`}
              </PrimaryButton>
            )
          }
        >
          <div className="py-4 flex flex-col items-center space-y-2.5">
            <div
              className={`w-24 h-24 rounded-3xl flex flex-col items-center justify-center text-white shadow-lg border-4 border-white transition-transform duration-150 ${
                rollingDie ? 'scale-110 rotate-12' : 'scale-100'
              }`}
              style={{ backgroundColor: activeDieMeta.bg }}
            >
              <Dices className="w-8 h-8 mb-1" />
              <span className="font-display text-sm font-extrabold uppercase tracking-wide">
                {activeDieMeta.shortLabel}
              </span>
            </div>
            <p className="text-sm font-extrabold text-[#1F2430]">{activeDieMeta.label}</p>
          </div>
        </StageCard>
      )}

      {/* Cranium Central Finale Checklist — ONLY shown once a team reaches Central */}
      {anyTeamAtCentral && !winningTeam && (
        <StageCard
          eyebrow={finaleMode === 'quick' ? 'Quick Finale (1 Card)' : '4-Color Gauntlet'}
          title="Cranium Central Finale"
          accentColor="#6D28D9"
        >
          <div className="space-y-2">
            {activeTeams
              .filter((team) => (teamPositions[team.key] ?? 0) >= spaces.length - 1)
              .map((team) => {
                const done = centralProgress[team.key] ?? [];
                return (
                  <div
                    key={team.key}
                    className="rounded-xl border border-[#C4B5FD] bg-[#F5F3FF] p-2.5 flex items-center justify-between gap-2"
                  >
                    <span className="text-xs font-extrabold text-[#1F2430] truncate">
                      {team.name}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {CRANIUM_DECKS.map((deck) => {
                        const checked = done.includes(deck.id);
                        return (
                          <button
                            key={deck.id}
                            type="button"
                            onClick={() => handleToggleCentralColor(team.key, deck.id)}
                            title={`${team.name}: ${deck.name}`}
                            className="w-7 h-7 rounded-lg flex items-center justify-center border-2 transition"
                            style={
                              checked
                                ? {
                                    backgroundColor: deck.buttonBg,
                                    borderColor: deck.buttonBg,
                                    color: '#FFFFFF',
                                  }
                                : {
                                    backgroundColor: '#FFFFFF',
                                    borderColor: deck.borderHex,
                                    color: deck.softText,
                                  }
                            }
                          >
                            {checked ? <Check className="w-3.5 h-3.5" /> : getDeckIcon(deck.id)}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
          </div>
        </StageCard>
      )}

      {/* Collapsible SVG Planet Cranium Track Map */}
      <CollapsiblePanel
        title="Track Map"
        badge={`${activeSpaceIdx + 1}/${spaces.length}`}
        icon={<Orbit className="w-4 h-4" />}
      >
        <PlanetCraniumBoard
          spaces={spaces}
          teams={activeTeams}
          teamPositions={teamPositions}
          activeTeamKey={activeTeam.key}
          canNudge={true}
          onNudgeTeam={handleNudgeTeam}
        />
      </CollapsiblePanel>

      {/* Collapsible Turn Log */}
      {recentLog.length > 0 && (
        <CollapsiblePanel title="Recent Turns" badge={recentLog.length}>
          <div className="space-y-1.5">
            {recentLog.slice(0, 8).map((entry, idx) => {
              const entryDeck = CRANIUM_DECK_MAP[entry.deck];
              return (
                <div
                  key={`${entry.teamName}-${idx}`}
                  className="px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] text-xs flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: entryDeck.hex }}
                    />
                    <span className="font-bold text-[#1F2430] truncate">
                      {entry.teamName} · {entry.challengeType}
                    </span>
                  </div>
                  <span
                    className={`font-extrabold shrink-0 ${
                      entry.success ? 'text-[#065F46]' : 'text-[#9F1239]'
                    }`}
                  >
                    {entry.note}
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

export default CraniumModule;
