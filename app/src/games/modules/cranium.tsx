import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Dices,
  Sparkles,
  CheckCircle2,
  XCircle,
  Trophy,
  RotateCcw,
  Timer as TimerIcon,
  Play,
  Pause,
  BellRing,
  Radio,
  Eye,
  EyeOff,
  Zap,
  Crown,
  Shuffle,
  Check,
  Palette,
  BookOpen,
  SpellCheck,
  Mic,
  Orbit,
  ChevronLeft,
  ChevronRight,
  Users,
} from 'lucide-react';
import type { GameCompanionProps, MarkerColorId } from '../../types/game';
import { PrivacyCurtain } from '../../components/PrivacyCurtain';
import { formatTimerClock } from '../../components/TimerWidget';
import { useGameSync } from '../../hooks/useGameSync';
import { getMarkerColor } from '../../utils/colors';
import { playBuzzer, playChime, playClick, playTick } from '../../utils/audio';
import {
  ALL_CRANIUM_CARDS,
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
  /** For reader decks (Data Head / Word Worm) question is public; answer stays null until answerRevealed! */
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
  softBg: string;
  text: string;
  border: string;
}[] = [
  {
    face: 'blue',
    label: 'Creative Cat (Blue)',
    shortLabel: 'Blue',
    bg: '#1D4ED8',
    softBg: '#EFF6FF',
    text: '#1E40AF',
    border: '#BFDBFE',
  },
  {
    face: 'red',
    label: 'Data Head (Red)',
    shortLabel: 'Red',
    bg: '#B91C1C',
    softBg: '#FEF2F2',
    text: '#991B1B',
    border: '#FECACA',
  },
  {
    face: 'yellow',
    label: 'Word Worm (Yellow)',
    shortLabel: 'Yellow',
    bg: '#A16207',
    softBg: '#FEFCE8',
    text: '#854D0E',
    border: '#FDE047',
  },
  {
    face: 'green',
    label: 'Star Performer (Green)',
    shortLabel: 'Green',
    bg: '#047857',
    softBg: '#ECFDF5',
    text: '#065F46',
    border: '#A7F3D0',
  },
  {
    face: 'purple',
    label: 'Purple Planet (Wild!)',
    shortLabel: 'Purple',
    bg: '#6D28D9',
    softBg: '#F5F3FF',
    text: '#5B21B6',
    border: '#DDD6FE',
  },
];

const DIE_FACE_MAP: Record<DieFace, (typeof DIE_FACES)[number]> = DIE_FACES.reduce(
  (acc, item) => {
    acc[item.face] = item;
    return acc;
  },
  {} as Record<DieFace, (typeof DIE_FACES)[number]>
);

const TIMER_PRESETS = [
  { label: '30s', seconds: 30 },
  { label: '45s', seconds: 45 },
  { label: '60s', seconds: 60 },
  { label: '90s', seconds: 90 },
];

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
    'purple', // 0 Start Planet
    'blue',
    'red',
    'yellow',
    'green',
    'purple', // 5 Planet Hub
    'blue',
    'red',
    'yellow',
    'green',
    'purple', // 10 Final Planet Hub
    'purple', // 11 Cranium Central
  ];
  const classicColors: SpaceColor[] = [
    'purple', // 0 Start Planet
    'blue',
    'red',
    'yellow',
    'green',
    'purple', // 5 Planet Hub
    'blue',
    'red',
    'yellow',
    'green',
    'purple', // 10 Planet Hub
    'blue',
    'red',
    'yellow',
    'green',
    'purple', // 15 Cranium Central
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

/**
 * Computes graceful serpentine orbital coordinates inside a 760x290 SVG viewBox
 * so both 12-space Quick Orbit and 16-space Classic Orbit render with spacious clarity!
 */
function getOrbitCoordinates(count: number): { x: number; y: number }[] {
  if (count === 12) {
    // 2 smooth winding rows: 6 left->right, then 6 right->left ending at Cranium Central!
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
  // 16 spaces: Top arc (6), Right curve (2), Mid-bottom serpentine (8) ending at Cranium Central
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

  // Group teams by space index for clean non-overlapping token offsets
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
    <div className="cardstock-card rounded-2xl p-4 sm:p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#F5F3FF] text-[#5B21B6] border border-[#DDD6FE]">
            <Orbit className="w-3.5 h-3.5" />
            Planet Cranium Track
          </span>
          <span className="text-xs font-semibold text-[#525B6E]">
            {spaces.length} spaces · Purple Planets = Choice!
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold text-[#525B6E]">
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-[#2563EB]" /> Cat
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-[#DC2626]" /> Data
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-[#CA8A04]" /> Word
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-[#059669]" /> Star
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-[#7C3AED]" /> Wild
          </span>
        </div>
      </div>

      {/* Crisp Interactive SVG Board */}
      <div className="rounded-2xl border border-[#E5DFD3] bg-[#FAF7F2] p-2 sm:p-3 overflow-x-auto">
        <svg
          viewBox="0 0 760 272"
          className="w-full min-w-[540px] h-auto select-none"
          role="img"
          aria-label="Planet Cranium virtual board track"
        >
          {/* Decorative orbital rings */}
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

          {/* Winding Track Connector */}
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

          {/* Board Spaces */}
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

          {/* Team Tokens */}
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
                <g
                  key={team.key}
                  style={{ transition: 'transform 350ms ease' }}
                >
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

      {/* Team Position Strip + Optional Manual Nudge */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
        {teams.map((team) => {
          const color = getMarkerColor(team.colorId);
          const pos = Math.max(0, Math.min(spaces.length - 1, teamPositions[team.key] ?? 0));
          const space = spaces[pos];
          const isActive = team.key === activeTeamKey;
          return (
            <div
              key={team.key}
              className={`rounded-xl border-2 px-3 py-2 flex items-center justify-between gap-2 transition ${
                isActive ? 'bg-white shadow-sm' : 'bg-[#FAF7F2] border-[#E5DFD3]'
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
                    {space.isCentral
                      ? '★ Cranium Central!'
                      : `Space ${pos + 1}/${spaces.length} · ${space.label}`}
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
                    aria-label={`Move ${team.name} back 1 space`}
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={pos >= spaces.length - 1}
                    onClick={() => onNudgeTeam(team.key, 1)}
                    className="p-1 rounded-md bg-white border border-[#D3C9B8] text-[#1F2430] hover:bg-[#F5EFE6] disabled:opacity-40"
                    aria-label={`Move ${team.name} forward 1 space`}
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

function CraniumTimerWidget({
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
  onSelectPreset: (secs: number) => void;
}) {
  const progress = totalSeconds > 0 ? remainingSeconds / totalSeconds : 0;
  const isUrgent = remainingSeconds > 0 && remainingSeconds <= 10;
  const ringRadius = 72;
  const circumference = 2 * Math.PI * ringRadius;
  const dashOffset = circumference * (1 - Math.max(0, Math.min(1, progress)));
  const ringColor =
    finished || isUrgent
      ? '#DC2626'
      : remainingSeconds <= 20
        ? '#CA8A04'
        : '#6D28D9';

  return (
    <div className="cardstock-card rounded-2xl p-5 flex flex-col items-center">
      <div className="w-full flex items-center justify-between mb-3">
        <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#525B6E]">
          <TimerIcon className="w-4 h-4 text-[#6D28D9]" />
          60-Second Sand Timer
        </span>
        {!canControl && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
            <Radio className="w-2.5 h-2.5" />
            Synced
          </span>
        )}
      </div>

      <div className="relative w-44 h-44 flex items-center justify-center">
        <svg className="w-full h-full -rotate-90" viewBox="0 0 172 172">
          <circle cx={86} cy={86} r={ringRadius} fill="none" stroke="#EDE7DC" strokeWidth={11} />
          <circle
            cx={86}
            cy={86}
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
            className={`font-display text-4xl font-extrabold tabular-nums ${
              finished || isUrgent ? 'text-[#B91C1C]' : 'text-[#1F2430]'
            }`}
          >
            {formatTimerClock(remainingSeconds)}
          </span>
          <span className="mt-1 text-[11px] font-bold uppercase tracking-wider text-[#525B6E]">
            {finished ? (
              <span className="inline-flex items-center gap-1 text-[#B91C1C]">
                <BellRing className="w-3.5 h-3.5" /> Time&apos;s Up!
              </span>
            ) : running ? (
              'Go Go Go!'
            ) : (
              'Ready'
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
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm text-white bg-[#6D28D9] hover:bg-[#5B21B6] shadow-sm transition min-w-[128px]"
              >
                <Play className="w-4 h-4 fill-current" />
                {finished ? 'Restart' : remainingSeconds < totalSeconds ? 'Resume' : 'Start 60s'}
              </button>
            ) : (
              <button
                type="button"
                onClick={onPause}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm text-white bg-[#B45309] hover:bg-[#92400E] shadow-sm transition min-w-[128px]"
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

          <div className="mt-3.5 w-full grid grid-cols-4 gap-1.5">
            {TIMER_PRESETS.map((p) => {
              const active = totalSeconds === p.seconds;
              return (
                <button
                  key={p.seconds}
                  type="button"
                  onClick={() => onSelectPreset(p.seconds)}
                  className={`py-1.5 rounded-lg text-xs font-extrabold border transition ${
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

const CraniumModule: React.FC<GameCompanionProps> = ({
  game,
  players,
  awardPoints,
  openScorekeeper,
  soundEnabled,
}) => {
  const sync = useGameSync<CraniumPublicState, CraniumPrivateState>(game.id);

  // Orbit & Finale Settings
  const [orbitLength, setOrbitLength] = useState<OrbitLength>(12);
  const [finaleMode, setFinaleMode] = useState<FinaleMode>('classic');
  const [teamCount, setTeamCount] = useState<2 | 3 | 4>(2);
  const [teamConfigs, setTeamConfigs] = useState<TeamConfig[]>(DEFAULT_TEAMS);
  const [editingTeams, setEditingTeams] = useState(false);

  const spaces = useMemo(() => buildOrbitTrack(orbitLength), [orbitLength]);
  const activeTeams = useMemo(() => teamConfigs.slice(0, teamCount), [teamConfigs, teamCount]);

  const [teamPositions, setTeamPositions] = useState<Record<TeamKey, number>>({
    teamA: 0,
    teamB: 0,
    teamC: 0,
    teamD: 0,
  });

  // Cranium Central 4-Color Gauntlet progress per team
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

  // Per-deck shuffled card stacks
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

  // Live Table Performer selector (for Creative Cat & Star Performer zero-leak privacy)
  const [performerMemberId, setPerformerMemberId] = useState<string | null>(null);

  // Color Die Roller State
  const [dieUnlocked, setDieUnlocked] = useState(false);
  const [dieBonusTeamKey, setDieBonusTeamKey] = useState<TeamKey | null>(null);
  const [dieFace, setDieFace] = useState<DieFace>('purple');
  const [rollingDie, setRollingDie] = useState(false);
  const rollIntervalRef = useRef<number | null>(null);

  // Global Scorekeeper award player helper
  const [awardPlayerId, setAwardPlayerId] = useState<string>(() => players[0]?.id ?? '');
  const [awardedVictoryPoints, setAwardedVictoryPoints] = useState(false);

  // Synchronized 60s Timer
  const [timerTotal, setTimerTotal] = useState(60);
  const [timerRemaining, setTimerRemaining] = useState(60);
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerFinished, setTimerFinished] = useState(false);
  const [timerEndAtMs, setTimerEndAtMs] = useState<number | null>(null);

  // Guest Lockstep Timer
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
      resetTimer(60);
      if (!silent) playClick(soundRef.current);
    },
    [decks, cursors, resetTimer]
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
      if (nextSpace.color !== 'purple') {
        drawCard(nextSpace.color, true);
      } else {
        // On Purple Planet or Central, draw a fresh card in current/next needed deck
        const completed = centralProgress[nextTeam.key] ?? [];
        const remainingColor =
          CRANIUM_DECKS.find((d) => !completed.includes(d.id))?.id ?? selectedDeck;
        drawCard(nextSpace.isCentral ? remainingColor : selectedDeck, true);
      }
    },
    [activeTeamIdx, activeTeams, spaces, teamPositions, drawCard, centralProgress, selectedDeck]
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
    setTeamPositions((prev) => ({
      ...prev,
      [key]: Math.max(0, Math.min(spaces.length - 1, (prev[key] ?? 0) + delta)),
    }));
    playClick(soundEnabled);
  };

  const handleRegularSuccess = () => {
    if (winningTeam) return;
    setTimerRunning(false);
    setTimerEndAtMs(null);
    playChime(soundEnabled);

    if (inCraniumCentral) {
      // Handle Cranium Central Finale victory / 4-color gauntlet progress!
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
          note: won ? 'Cranium Central VICTORY!' : `Central ${updated.length}/4 cleared`,
        },
        ...prev.slice(0, 14),
      ]);

      if (won) {
        setWinningTeam(activeTeam.key);
        setLastMoveBanner(`${activeTeam.name} conquered Cranium Central!`);
        window.setTimeout(() => playChime(soundRef.current), 240);
      } else {
        setLastMoveBanner(
          `${activeTeam.name} cleared ${CRANIUM_DECK_MAP[currentCard.deck].name} in Cranium Central (${updated.length}/4)!`
        );
        const nextNeeded = CRANIUM_DECKS.find((d) => !updated.includes(d.id))?.id ?? 'blue';
        drawCard(nextNeeded, true);
      }
      return;
    }

    // Normal Orbit Space Success -> Unlock Animated Color Die Roller!
    setDieUnlocked(true);
    setDieBonusTeamKey(activeTeam.key);
    setLastMoveBanner(`${activeTeam.name} nailed it! Roll the Color Die to advance!`);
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
    setLastMoveBanner(`${activeTeam.name} missed — passing the turn!`);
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
      setLastMoveBanner('All-Play stumped everyone! Moving to next team.');
      setRecentLog((prev) => [
        {
          teamName: 'All-Play',
          deck: currentCard.deck,
          challengeType: currentCard.challengeType,
          success: false,
          note: 'No winner',
        },
        ...prev.slice(0, 14),
      ]);
      advanceToNextTeam(1);
      return;
    }

    const winnerTeam = activeTeams.find((t) => t.key === winnerKey) ?? activeTeam;
    playChime(soundEnabled);
    setDieUnlocked(true);
    setDieBonusTeamKey(winnerTeam.key);
    setLastMoveBanner(`⚡ ALL-PLAY WINNER: ${winnerTeam.name}! Roll the Bonus Color Die!`);
    setRecentLog((prev) => [
      {
        teamName: winnerTeam.name,
        deck: currentCard.deck,
        challengeType: currentCard.challengeType,
        success: true,
        note: '⚡ Won All-Play Bonus Roll!',
      },
      ...prev.slice(0, 14),
    ]);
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

        // Compute target space: next space matching rolled color, or Cranium Central!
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
            ? `🎲 Rolled ${faceLabel} — ${rollerTeam.name} zoomed into CRANIUM CENTRAL!`
            : `🎲 Rolled ${faceLabel} — ${rollerTeam.name} jumped to Space ${nextPos + 1} (${landedSpace.label})!`
        );

        setDieUnlocked(false);
        setDieBonusTeamKey(null);

        // Advance to next team's turn with appropriate deck pre-loaded
        const nextIdx = (activeTeamIdx + 1) % activeTeams.length;
        const nextTeam = activeTeams[nextIdx];
        const nextTeamPos = nextTeam.key === rollerTeam.key ? nextPos : (teamPositions[nextTeam.key] ?? 0);
        const nextTeamSpace = spaces[Math.min(spaces.length - 1, nextTeamPos)];
        setActiveTeamIdx(nextIdx);
        setTurnCount((t) => t + 1);
        if (nextTeamSpace.color !== 'purple') {
          drawCard(nextTeamSpace.color, true);
        } else {
          const completed = centralProgress[nextTeam.key] ?? [];
          const pickDeck =
            CRANIUM_DECKS.find((d) => !completed.includes(d.id))?.id ?? selectedDeck;
          drawCard(nextTeamSpace.isCentral ? pickDeck : selectedDeck, true);
        }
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
    setAwardedVictoryPoints(false);
    drawCard('blue', true);
    playChime(soundEnabled);
  };

  const handleAwardWinnerGlobalPoints = () => {
    if (!awardPlayerId || awardedVictoryPoints) return;
    const teamLabel = winningTeam
      ? activeTeams.find((t) => t.key === winningTeam)?.name ?? 'Cranium Winner'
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
      // For Peek decks (Creative Cat / Star Performer), prompt is hidden from table until answerRevealed!
      // For Reader decks (Data Head / Word Worm), prompt & options are public while answer stays hidden until revealed!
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
      return (
        <div className="cardstock-card rounded-2xl p-8 text-center space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#F5F3FF] text-[#5B21B6] border border-[#DDD6FE]">
            <Radio className="w-3.5 h-3.5 animate-pulse" />
            Live Table · Room {sync.roomCode}
          </div>
          <h3 className="font-display text-2xl font-extrabold text-[#1F2430]">
            Launching Planet Cranium…
          </h3>
        </div>
      );
    }

    const guestSpaces = buildOrbitTrack(pub.orbitLength);
    const guestActiveTeam = pub.teams[pub.activeTeamIdx % pub.teams.length] ?? pub.teams[0];
    const guestDeckMeta = CRANIUM_DECK_MAP[pub.currentCardMeta.deck];
    const guestDieMeta = DIE_FACE_MAP[pub.dieFace];
    const amPerformer = Boolean(priv?.isPerformer && priv?.secretCard);

    return (
      <div className="space-y-5">
        <div className="cardstock-card rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
              <Radio className="w-3.5 h-3.5" />
              Live Table · Turn {pub.turnCount}
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold bg-[#F5F3FF] text-[#5B21B6] border border-[#DDD6FE]">
              Active Team: {guestActiveTeam.name}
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

        {pub.winningTeam && (
          <div className="rounded-3xl border-2 border-[#6D28D9] bg-[#F5F3FF] p-6 text-center space-y-2 shadow-sm">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#6D28D9] text-white">
              <Crown className="w-3.5 h-3.5" />
              Planet Cranium Champions!
            </span>
            <h2 className="font-display text-3xl font-extrabold text-[#1F2430]">
              {pub.teams.find((t) => t.key === pub.winningTeam)?.name ?? 'Champions'}!
            </h2>
          </div>
        )}

        <PlanetCraniumBoard
          spaces={guestSpaces}
          teams={pub.teams}
          teamPositions={pub.teamPositions}
          activeTeamKey={guestActiveTeam.key}
          canNudge={false}
        />

        {pub.lastMoveBanner && (
          <div className="rounded-xl bg-[#FFFBEB] border border-[#FDE68A] px-4 py-2.5 text-center text-xs sm:text-sm font-extrabold text-[#92400E]">
            {pub.lastMoveBanner}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 space-y-4">
            <div className="cardstock-card rounded-2xl overflow-hidden">
              <div className="h-2.5 w-full" style={{ backgroundColor: guestDeckMeta.hex }} />
              <div className="p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider text-white"
                    style={{ backgroundColor: guestDeckMeta.buttonBg }}
                  >
                    {getDeckIcon(guestDeckMeta.id)}
                    {guestDeckMeta.name} · {pub.currentCardMeta.challengeType}
                  </span>
                  {pub.currentCardMeta.allPlay && (
                    <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#B45309] text-white">
                      <Zap className="w-3.5 h-3.5" />
                      All-Play!
                    </span>
                  )}
                </div>

                {amPerformer && priv?.secretCard ? (
                  <PrivacyCurtain
                    mode="hold"
                    playerName={sync.me?.name}
                    markerColorId={guestDeckMeta.id === 'blue' ? 'cobalt' : 'emerald'}
                    title="Your Secret Performance Clue"
                    subtitle="Hold to peek privately — release immediately so nobody sees!"
                    resetKey={priv.secretCard.id}
                  >
                    <div className="text-center space-y-2">
                      <p className="text-xs font-extrabold uppercase tracking-widest text-[#525B6E]">
                        {priv.secretCard.challengeType}
                      </p>
                      <h3 className="font-display text-3xl font-extrabold text-[#1F2430]">
                        {priv.secretCard.prompt}
                      </h3>
                      <p className="text-xs font-semibold text-[#525B6E]">{priv.secretCard.note}</p>
                    </div>
                  </PrivacyCurtain>
                ) : pub.publicPrompt ? (
                  <div className="rounded-2xl border border-[#E5DFD3] bg-[#FAF7F2] p-5 space-y-3 text-center">
                    <h3 className="font-display text-xl sm:text-2xl font-extrabold text-[#1F2430] leading-snug">
                      {pub.publicPrompt}
                    </h3>
                    {pub.publicOptions && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 text-left">
                        {pub.publicOptions.map((opt, idx) => (
                          <div
                            key={opt}
                            className="px-3.5 py-2.5 rounded-xl bg-white border border-[#D3C9B8] text-sm font-bold text-[#1F2430]"
                          >
                            <span className="font-extrabold text-[#6D28D9] mr-1.5">
                              {String.fromCharCode(65 + idx)}.
                            </span>
                            {opt}
                          </div>
                        ))}
                      </div>
                    )}
                    {pub.answerRevealed && pub.revealedAnswer && (
                      <div className="mt-3 pt-3 border-t border-[#E5DFD3] rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] p-3.5">
                        <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#065F46]">
                          Verified Answer
                        </p>
                        <p className="font-display text-xl font-extrabold text-[#065F46] mt-0.5">
                          {pub.revealedAnswer}
                        </p>
                        {pub.revealedNote && (
                          <p className="text-xs font-medium text-[#047857] mt-1">
                            {pub.revealedNote}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="rounded-2xl border-2 border-dashed border-[#D3C9B8] bg-[#FAF7F2] p-6 text-center space-y-2">
                    <p className="font-display text-lg font-extrabold text-[#1F2430]">
                      Eyes on {pub.performerName}!
                    </p>
                    <p className="text-xs font-medium text-[#525B6E]">
                      Secret {guestDeckMeta.name} clue hidden while they{' '}
                      {guestDeckMeta.id === 'blue' ? 'sketch on the whiteboard' : 'perform'}!
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 space-y-4">
            <CraniumTimerWidget
              totalSeconds={pub.timer.totalSeconds}
              remainingSeconds={guestRemaining}
              running={pub.timer.running}
              finished={guestFinished}
              canControl={false}
              onStart={() => {}}
              onPause={() => {}}
              onReset={() => {}}
              onSelectPreset={() => {}}
            />

            <div className="cardstock-card rounded-2xl p-5 text-center space-y-2">
              <p className="text-xs font-extrabold uppercase tracking-wider text-[#525B6E]">
                Color Die Status
              </p>
              <div
                className="mx-auto w-20 h-20 rounded-2xl flex flex-col items-center justify-center text-white font-display font-extrabold shadow-md"
                style={{ backgroundColor: guestDieMeta.bg }}
              >
                <Dices className="w-6 h-6 mb-1" />
                <span className="text-xs">{guestDieMeta.shortLabel}</span>
              </div>
              <p className="text-xs font-bold text-[#1F2430]">
                {pub.rollingDie
                  ? 'Rolling Color Die…'
                  : pub.dieUnlocked
                    ? 'Color Die Unlocked!'
                    : `Last roll: ${guestDieMeta.label}`}
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ==================== HOST / SOLO FULL INTERACTIVE STUDIO ====================
  const activeDieMeta = DIE_FACE_MAP[dieFace];
  const rollerTeam = dieBonusTeamKey
    ? activeTeams.find((t) => t.key === dieBonusTeamKey) ?? activeTeam
    : activeTeam;

  return (
    <div className="space-y-5">
      {/* Top Bar: Orbit Mode, Team Count, Finale Mode & Controls */}
      <div className="cardstock-card rounded-2xl p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#6D28D9] text-white">
              <Sparkles className="w-3.5 h-3.5" />
              Whiteboard Edition · Zero Clay!
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-[#FAF7F2] text-[#1F2430] border border-[#D3C9B8]">
              {ALL_CRANIUM_CARDS.length} Cards · Turn {turnCount}
            </span>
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
              onClick={() => setEditingTeams((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
            >
              <Users className="w-3.5 h-3.5" />
              {editingTeams ? 'Done Teams' : 'Teams & Orbit'}
            </button>
            <button
              type="button"
              onClick={openScorekeeper}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
            >
              <Trophy className="w-3.5 h-3.5 text-[#B45309]" />
              Scorekeeper
            </button>
            <button
              type="button"
              onClick={handleResetGame}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] hover:bg-[#FEE2E2] transition"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              New Game
            </button>
          </div>
        </div>

        {/* Collapsible Setup Bar (Orbit Length, Team Count, Team Names, Finale Mode) */}
        {editingTeams && (
          <div className="pt-3.5 border-t border-[#EDE7DC] space-y-4">
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-extrabold uppercase tracking-wider text-[#525B6E]">
                  Orbit:
                </span>
                {([12, 16] as OrbitLength[]).map((len) => (
                  <button
                    key={len}
                    type="button"
                    onClick={() => handleOrbitLengthChange(len)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border transition ${
                      orbitLength === len
                        ? 'bg-[#6D28D9] text-white border-[#5B21B6]'
                        : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#F5EFE6]'
                    }`}
                  >
                    {len === 12 ? 'Quick Orbit (12)' : 'Classic Orbit (16)'}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5">
                <span className="text-xs font-extrabold uppercase tracking-wider text-[#525B6E]">
                  Teams:
                </span>
                {([2, 3, 4] as (2 | 3 | 4)[]).map((cnt) => (
                  <button
                    key={cnt}
                    type="button"
                    onClick={() => {
                      setTeamCount(cnt);
                      setActiveTeamIdx(0);
                      playClick(soundEnabled);
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border transition ${
                      teamCount === cnt
                        ? 'bg-[#1F2430] text-white border-[#1F2430]'
                        : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#F5EFE6]'
                    }`}
                  >
                    {cnt} Teams
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5">
                <span className="text-xs font-extrabold uppercase tracking-wider text-[#525B6E]">
                  Central Finale:
                </span>
                {(['quick', 'classic'] as FinaleMode[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => {
                      setFinaleMode(mode);
                      playClick(soundEnabled);
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border transition ${
                      finaleMode === mode
                        ? 'bg-[#1F2430] text-white border-[#1F2430]'
                        : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#F5EFE6]'
                    }`}
                  >
                    {mode === 'quick' ? 'Quick (1 Card)' : 'Classic (4-Color Gauntlet)'}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {activeTeams.map((team, idx) => (
                <div key={team.key} className="space-y-1">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#525B6E]">
                    Team {idx + 1} Name
                  </label>
                  <input
                    type="text"
                    value={team.name}
                    onChange={(e) => {
                      const val = e.target.value;
                      setTeamConfigs((prev) =>
                        prev.map((item) =>
                          item.key === team.key ? { ...item, name: val } : item
                        )
                      );
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-xs font-bold focus:outline-none focus:ring-2 focus:ring-[#6D28D9]"
                  />
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Victory Celebration Banner */}
      {winningTeam && (
        <div className="rounded-3xl border-2 border-[#6D28D9] bg-gradient-to-br from-[#F5F3FF] via-[#FFFBEB] to-[#FFFDF7] p-6 sm:p-8 text-center shadow-md space-y-3">
          <div className="mx-auto w-16 h-16 rounded-2xl bg-[#6D28D9] text-white flex items-center justify-center shadow-sm">
            <Crown className="w-9 h-9" />
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#B45309] text-white">
            Planet Cranium Champions!
          </span>
          <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-[#1F2430]">
            {activeTeams.find((t) => t.key === winningTeam)?.name ?? 'Champions'} Win!
          </h2>
          <p className="text-sm font-semibold text-[#525B6E] max-w-md mx-auto">
            Conquered Cranium Central with pure whiteboard sketching, brainy trivia, word wizardry,
            and star performances!
          </p>

          {players.length > 0 && (
            <div className="pt-2 flex flex-wrap items-center justify-center gap-2">
              <select
                value={awardPlayerId}
                onChange={(e) => setAwardPlayerId(e.target.value)}
                className="px-3.5 py-2.5 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-xs font-bold focus:outline-none focus:ring-2 focus:ring-[#6D28D9]"
              >
                {players.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={awardedVictoryPoints}
                onClick={handleAwardWinnerGlobalPoints}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-extrabold text-white bg-[#047857] hover:bg-[#065F46] disabled:opacity-60 transition"
              >
                <Check className="w-4 h-4" />
                {awardedVictoryPoints ? '+5 Pts Awarded!' : 'Award +5 Win Bonus'}
              </button>
            </div>
          )}

          <div className="pt-1">
            <button
              type="button"
              onClick={handleResetGame}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl font-extrabold text-sm text-white bg-[#6D28D9] hover:bg-[#5B21B6] shadow-sm transition"
            >
              <RotateCcw className="w-4 h-4" />
              Play Another Orbit
            </button>
          </div>
        </div>
      )}

      {/* Interactive SVG Planet Cranium Board */}
      <PlanetCraniumBoard
        spaces={spaces}
        teams={activeTeams}
        teamPositions={teamPositions}
        activeTeamKey={activeTeam.key}
        canNudge={true}
        onNudgeTeam={handleNudgeTeam}
      />

      {lastMoveBanner && (
        <div className="rounded-xl bg-[#FFFBEB] border border-[#FDE68A] px-4 py-2.5 text-center text-xs sm:text-sm font-extrabold text-[#92400E]">
          {lastMoveBanner}
        </div>
      )}

      {/* Main Two-Column Play Area */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Active Turn Deck Selector + Card Stage + Outcome Buttons */}
        <div className="lg:col-span-7 space-y-5">
          {/* Active Team & Category Deck Picker */}
          <div className="cardstock-card rounded-2xl p-4 sm:p-5 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span
                  className="w-8 h-8 rounded-full text-sm font-extrabold text-white flex items-center justify-center shadow-sm"
                  style={{ backgroundColor: getMarkerColor(activeTeam.colorId).buttonBg }}
                >
                  {activeTeam.short}
                </span>
                <div>
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E]">
                    Active Team&apos;s Turn
                  </p>
                  <h3 className="font-display text-lg font-extrabold text-[#1F2430] leading-tight">
                    {activeTeam.name}{' '}
                    <span className="text-xs font-bold text-[#6D28D9]">
                      ({activeSpace.isCentral ? 'Cranium Central!' : `Space ${activeSpaceIdx + 1}`})
                    </span>
                  </h3>
                </div>
              </div>

              <div className="flex flex-wrap gap-1">
                {activeTeams.map((t, idx) => (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => {
                      setActiveTeamIdx(idx);
                      playClick(soundEnabled);
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold border transition ${
                      idx === activeTeamIdx % activeTeams.length
                        ? 'bg-[#1F2430] text-white border-[#1F2430]'
                        : 'bg-white text-[#525B6E] border-[#D3C9B8] hover:bg-[#F5EFE6]'
                    }`}
                  >
                    T{t.short}
                  </button>
                ))}
              </div>
            </div>

            {/* 4 Signature Color Decks */}
            <div className="space-y-1.5">
              <p className="text-[11px] font-bold text-[#525B6E]">
                {inCraniumCentral
                  ? finaleMode === 'classic'
                    ? 'Cranium Central Gauntlet: Complete 1 card from each of the 4 color decks!'
                    : 'Cranium Central Quick Finale: Opponents pick 1 final deck color!'
                  : canChooseAnyDeck
                    ? 'Purple Planet Wild! Pick ANY of the 4 color decks below:'
                    : `Landed on ${CRANIUM_DECK_MAP[activeSpace.color as CraniumDeckColor].name} — or tap any deck to override:`}
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {CRANIUM_DECKS.map((deck) => {
                  const active = selectedDeck === deck.id;
                  const clearedCentral =
                    inCraniumCentral && (centralProgress[activeTeam.key] ?? []).includes(deck.id);
                  return (
                    <button
                      key={deck.id}
                      type="button"
                      onClick={() => drawCard(deck.id)}
                      className="rounded-xl p-2.5 text-left border-2 transition flex flex-col gap-1"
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
                      <div className="flex items-center justify-between gap-1">
                        {getDeckIcon(deck.id)}
                        {clearedCentral && <Check className="w-3.5 h-3.5" />}
                      </div>
                      <span className="font-display text-xs font-extrabold leading-tight">
                        {deck.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Active Card Stage */}
          <div className="cardstock-card rounded-2xl overflow-hidden">
            <div className="h-2.5 w-full" style={{ backgroundColor: deckMeta.hex }} />
            <div className="p-5 sm:p-6 space-y-4">
              {/* Card Header */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider text-white"
                    style={{ backgroundColor: deckMeta.buttonBg }}
                  >
                    {getDeckIcon(deckMeta.id)}
                    {deckMeta.name}
                  </span>
                  <span
                    className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-extrabold border"
                    style={{
                      backgroundColor: deckMeta.softBg,
                      color: deckMeta.softText,
                      borderColor: deckMeta.borderHex,
                    }}
                  >
                    {currentCard.challengeType}
                  </span>
                  {isAllPlay && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#B45309] text-white">
                      <Zap className="w-3.5 h-3.5" />
                      All-Play!
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  {!inCraniumCentral && (
                    <button
                      type="button"
                      onClick={() => {
                        setManualAllPlay((v) => !v);
                        playClick(soundEnabled);
                      }}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-extrabold border transition ${
                        isAllPlay
                          ? 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]'
                          : 'bg-white text-[#525B6E] border-[#D3C9B8] hover:bg-[#F5EFE6]'
                      }`}
                    >
                      ⚡ All-Play
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => drawCard(selectedDeck)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
                  >
                    <Shuffle className="w-3.5 h-3.5" />
                    Skip Card
                  </button>
                </div>
              </div>

              <p className="text-xs font-semibold text-[#525B6E]">{deckMeta.instruction}</p>

              {/* Live Room Performer Picker for Peek Decks */}
              {sync.isLiveRoom && deckMeta.privacyMode === 'peek' && sync.members.length > 0 && (
                <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] p-3 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#1F2430]">
                    Send secret clue privately to:
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {sync.members.map((m) => {
                      const active = performerMemberId === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => {
                            setPerformerMemberId(m.id);
                            playClick(soundEnabled);
                          }}
                          className={`px-2.5 py-1 rounded-lg text-xs font-extrabold border transition ${
                            active
                              ? 'bg-[#1F2430] text-white border-[#1F2430]'
                              : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#F5EFE6]'
                          }`}
                        >
                          {m.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Card Body: Hold-to-Peek for Creative Cat / Star Performer, Reader + Hidden Answer for Data Head / Word Worm */}
              {deckMeta.privacyMode === 'peek' ? (
                <div className="space-y-3">
                  <PrivacyCurtain
                    mode="hold"
                    markerColorId={deckMeta.id === 'blue' ? 'cobalt' : 'emerald'}
                    title={
                      deckMeta.id === 'blue'
                        ? `Whiteboard ${currentCard.challengeType}`
                        : `Star Performer · ${currentCard.challengeType}`
                    }
                    subtitle={
                      isAllPlay
                        ? 'ALL-PLAY! Let one sketcher/performer from EACH team peek privately, then race!'
                        : 'Press & hold to peek privately — release immediately before turning the phone!'
                    }
                    revealLabel="Hold to Peek at Clue"
                    resetKey={curtainKey}
                  >
                    <div className="text-center space-y-2">
                      <span
                        className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-extrabold uppercase tracking-wider border"
                        style={{
                          backgroundColor: deckMeta.softBg,
                          color: deckMeta.softText,
                          borderColor: deckMeta.borderHex,
                        }}
                      >
                        {currentCard.challengeType}
                      </span>
                      <h3 className="font-display text-3xl sm:text-4xl font-extrabold text-[#1F2430]">
                        {currentCard.prompt}
                      </h3>
                      <p className="text-xs font-semibold text-[#525B6E]">{currentCard.note}</p>
                    </div>
                  </PrivacyCurtain>

                  <div className="flex items-center justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        setAnswerRevealed((v) => !v);
                        playClick(soundEnabled);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
                    >
                      {answerRevealed ? (
                        <>
                          <EyeOff className="w-3.5 h-3.5" /> Hide Clue From Table
                        </>
                      ) : (
                        <>
                          <Eye className="w-3.5 h-3.5" /> Reveal Clue to Table
                        </>
                      )}
                    </button>
                  </div>

                  {answerRevealed && (
                    <div className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] p-3.5 text-center">
                      <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#065F46]">
                        Revealed Clue
                      </p>
                      <p className="font-display text-xl font-extrabold text-[#065F46]">
                        {currentCard.answer}
                      </p>
                    </div>
                  )}
                </div>
              ) : (
                <div className="rounded-2xl border border-[#E5DFD3] bg-[#FAF7F2] p-5 sm:p-6 space-y-4">
                  <div className="text-center space-y-3">
                    <h3 className="font-display text-xl sm:text-2xl font-extrabold text-[#1F2430] leading-snug">
                      {currentCard.prompt}
                    </h3>

                    {currentCard.options && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 text-left">
                        {currentCard.options.map((opt, idx) => {
                          const isCorrectOpt = answerRevealed && opt === currentCard.answer;
                          return (
                            <div
                              key={opt}
                              className={`px-3.5 py-2.5 rounded-xl border text-sm font-bold transition ${
                                isCorrectOpt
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
                  </div>

                  <div className="pt-2 border-t border-[#E5DFD3] flex flex-col items-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setAnswerRevealed((v) => !v);
                        playClick(soundEnabled);
                      }}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-extrabold text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
                    >
                      {answerRevealed ? (
                        <>
                          <EyeOff className="w-4 h-4" /> Hide Verified Answer
                        </>
                      ) : (
                        <>
                          <Eye className="w-4 h-4" /> Reveal Verified Answer
                        </>
                      )}
                    </button>

                    {answerRevealed && (
                      <div className="w-full rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] p-4 text-center space-y-1">
                        <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#065F46]">
                          Verified Answer
                        </p>
                        <p className="font-display text-xl sm:text-2xl font-extrabold text-[#065F46] tracking-wide">
                          {currentCard.answer}
                        </p>
                        <p className="text-xs font-semibold text-[#047857]">{currentCard.note}</p>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Resolution Actions: Regular vs All-Play Winner Selector */}
              {!dieUnlocked && !winningTeam && (
                <div className="pt-2 border-t border-[#EDE7DC]">
                  {isAllPlay ? (
                    <div className="space-y-2.5">
                      <p className="text-xs font-extrabold uppercase tracking-wider text-[#92400E] flex items-center gap-1.5">
                        <Zap className="w-4 h-4 text-[#B45309]" />
                        All-Play! Tap the Winning Team for a Bonus Color Die Roll:
                      </p>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {activeTeams.map((team) => {
                          const color = getMarkerColor(team.colorId);
                          return (
                            <button
                              key={team.key}
                              type="button"
                              onClick={() => handleAllPlayWinner(team.key)}
                              className="px-3 py-2.5 rounded-xl text-xs font-extrabold text-white shadow-sm transition hover:brightness-95 truncate"
                              style={{ backgroundColor: color.buttonBg }}
                            >
                              ⚡ {team.name}
                            </button>
                          );
                        })}
                        <button
                          type="button"
                          onClick={() => handleAllPlayWinner('none')}
                          className="px-3 py-2.5 rounded-xl text-xs font-bold text-[#525B6E] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
                        >
                          Nobody Got It
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={handleRegularSuccess}
                        className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-extrabold text-sm text-white bg-[#047857] hover:bg-[#065F46] shadow-sm transition"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        {inCraniumCentral
                          ? 'Nailed It! Check Off Color'
                          : 'Got It! Unlock Color Die'}
                      </button>
                      <button
                        type="button"
                        onClick={handleCardMissed}
                        className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-extrabold text-sm text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] hover:bg-[#FEE2E2] transition"
                      >
                        <XCircle className="w-4 h-4" />
                        Missed · Next Team
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right: Animated Color Die Roller + 60s Timer + Cranium Central Finale Checklist */}
        <div className="lg:col-span-5 space-y-5">
          {/* Animated Color Die Roller */}
          <div
            className={`cardstock-card rounded-2xl p-5 text-center space-y-3.5 transition ${
              dieUnlocked ? 'ring-2 ring-[#6D28D9] shadow-md' : ''
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#525B6E]">
                <Dices className="w-4 h-4 text-[#6D28D9]" />
                Cranium Color Die
              </span>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold ${
                  dieUnlocked
                    ? 'bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]'
                    : 'bg-[#FAF7F2] text-[#525B6E] border border-[#D3C9B8]'
                }`}
              >
                {dieUnlocked ? `Unlocked: ${rollerTeam.name}` : 'Solve Card to Unlock'}
              </span>
            </div>

            <div className="flex flex-col items-center py-1">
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
              <p className="mt-2.5 text-xs font-bold text-[#1F2430]">{activeDieMeta.label}</p>
            </div>

            <button
              type="button"
              disabled={!dieUnlocked || rollingDie || Boolean(winningTeam)}
              onClick={handleRollColorDie}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-extrabold text-sm text-white bg-[#6D28D9] hover:bg-[#5B21B6] disabled:opacity-45 shadow-sm transition"
            >
              <Dices className="w-4 h-4" />
              {rollingDie
                ? 'Rolling Color Die…'
                : dieUnlocked
                  ? `Roll Color Die for ${rollerTeam.name}!`
                  : 'Complete a Card to Roll'}
            </button>
          </div>

          {/* Synchronized 60-Second Timer */}
          <CraniumTimerWidget
            totalSeconds={timerTotal}
            remainingSeconds={timerRemaining}
            running={timerRunning}
            finished={timerFinished}
            canControl={true}
            onStart={startTimer}
            onPause={pauseTimer}
            onReset={() => resetTimer(timerTotal)}
            onSelectPreset={(secs) => {
              resetTimer(secs);
              playClick(soundEnabled);
            }}
          />

          {/* Cranium Central Finale Checklist */}
          <div className="cardstock-card rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-base font-extrabold text-[#1F2430] flex items-center gap-2">
                <Crown className="w-4 h-4 text-[#6D28D9]" />
                Cranium Central Finale
              </h3>
              <span className="text-[11px] font-bold text-[#525B6E]">
                {finaleMode === 'quick' ? 'Quick (1 Card)' : 'Classic (4 Colors)'}
              </span>
            </div>
            <p className="text-xs text-[#525B6E]">
              {finaleMode === 'quick'
                ? 'Reach Cranium Central and win 1 final card of your opponents’ choice!'
                : 'Reach Cranium Central and check off all 4 decks (Blue, Red, Yellow, Green) to win!'}
            </p>

            <div className="space-y-2">
              {activeTeams.map((team) => {
                const done = centralProgress[team.key] ?? [];
                const atCentral = (teamPositions[team.key] ?? 0) >= spaces.length - 1;
                return (
                  <div
                    key={team.key}
                    className={`rounded-xl border p-2.5 flex items-center justify-between gap-2 ${
                      atCentral
                        ? 'bg-[#F5F3FF] border-[#C4B5FD]'
                        : 'bg-[#FAF7F2] border-[#E5DFD3]'
                    }`}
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

            {recentLog.length > 0 && (
              <div className="pt-3 border-t border-[#EDE7DC] space-y-1.5">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E]">
                  Recent Orbit Log
                </p>
                {recentLog.slice(0, 5).map((entry, idx) => {
                  const dMeta = CRANIUM_DECK_MAP[entry.deck];
                  return (
                    <div
                      key={`${entry.teamName}-${idx}`}
                      className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-white border border-[#E5DFD3] text-[11px]"
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: dMeta.hex }}
                        />
                        <span className="font-extrabold text-[#1F2430] truncate">
                          {entry.teamName}
                        </span>
                        <span className="text-[#525B6E] truncate">· {entry.challengeType}</span>
                      </div>
                      <span
                        className={`font-extrabold shrink-0 ${
                          entry.success ? 'text-[#047857]' : 'text-[#991B1B]'
                        }`}
                      >
                        {entry.note}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default CraniumModule;
