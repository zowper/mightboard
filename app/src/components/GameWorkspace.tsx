import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Award,
  BookOpen,
  ChevronDown,
  Clock,
  Gamepad2,
  Handshake,
  HelpCircle,
  Info,
  MoreHorizontal,
  PenTool,
  Radio,
  Sparkles,
  Timer,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { GameDefinition, GameRegistryEntry, RulePeekSection } from '../types/game';
import {
  usePartyRoster,
  usePartyTimerActions,
  usePartyTimerState,
} from '../context/PartyContext';
import { useLeaderboard } from '../context/LeaderboardContext';
import { useRoom } from '../context/RoomContext';
import { useWakeLock } from '../utils/ergonomics';
import { readStorage, writeStorage } from '../utils/storage';
import {
  getCardStyleClass,
  getGameTheme,
  getGameThemeCssVars,
  getMotifClass,
  type GameTheme,
} from '../utils/gameThemes';
import { ErrorBoundary } from './ErrorBoundary';
import { RulesPeekProvider } from './GameFlow';
import { formatTimerClock, TimerWidget } from './TimerWidget';
import { LiveTableBanner } from './LiveTableBanner';
import { QuickRosterSheet } from './QuickRosterSheet';

const LazyQuickRulesSheet = lazy(() =>
  import('./QuickRulesSheet').then((mod) => ({ default: mod.QuickRulesSheet }))
);
const LazyRulesView = lazy(() =>
  import('./RulesView').then((mod) => ({ default: mod.RulesView }))
);
const LazyLeaderboardPanel = lazy(() =>
  import('./LeaderboardPanel').then((mod) => ({ default: mod.LeaderboardPanel }))
);

function WorkspaceChunkFallback({ label }: { label: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="rounded-2xl border-2 border-[#E5D9C5] bg-[#FFFDF9] p-6 sm:p-8 text-center shadow-xs"
    >
      <div className="inline-flex items-center gap-2 text-xs sm:text-sm font-extrabold text-[#5C5249]">
        <span className="w-2.5 h-2.5 rounded-full bg-[#B45309] animate-pulse" />
        <span>Loading {label}…</span>
      </div>
    </div>
  );
}

function WorkspaceHeaderTimerButton({
  theme,
  defaultTimerSeconds,
}: {
  theme: GameTheme;
  defaultTimerSeconds?: number;
}) {
  const { openTimer, setTimerOpen } = usePartyTimerActions();
  const { timerRunning, timerRemaining, timerDuration, timerFinished } =
    usePartyTimerState();

  const timerActive =
    timerRunning || timerFinished || timerRemaining < timerDuration;

  if (timerActive) {
    return (
      <button
        type="button"
        onClick={() => setTimerOpen(true)}
        className={`inline-flex items-center gap-1 h-9 px-2 sm:px-2.5 rounded-xl text-xs font-extrabold border shadow-2xs transition ${
          timerFinished
            ? 'bg-[#BE123C] text-white border-[#BE123C] animate-pulse'
            : timerRunning
              ? 'text-white border-transparent'
              : 'bg-[#FFFDF9] text-[#221D1A] border-[#CEBFA7] hover:bg-[#F5ECDC]'
        }`}
        style={
          !timerFinished && timerRunning
            ? { backgroundColor: theme.primary, color: theme.primaryText }
            : undefined
        }
        title="Open Party Timer"
        aria-label={
          timerFinished
            ? "Timer finished — Time's Up"
            : `Open Party Timer (${formatTimerClock(timerRemaining)} remaining)`
        }
      >
        <Timer className="w-3.5 h-3.5 shrink-0" />
        <span className="tabular-nums font-extrabold text-[11px] sm:text-xs">
          {timerFinished ? (
            <>
              <span className="sm:hidden">0:00</span>
              <span className="hidden sm:inline">Time&apos;s Up</span>
            </>
          ) : (
            formatTimerClock(timerRemaining)
          )}
        </span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={() => openTimer(defaultTimerSeconds ?? 60, false)}
      title="Open Round Timer"
      aria-label="Open Round Timer"
      className="hidden sm:inline-flex items-center gap-1.5 h-9 px-2.5 rounded-xl text-xs font-extrabold text-[#221D1A] bg-[#FFFDF9] border hover:bg-[#F5ECDC] shadow-2xs transition"
      style={{ borderColor: theme.border }}
    >
      <Timer className="w-3.5 h-3.5" style={{ color: theme.primary }} />
      <span className="hidden lg:inline">Timer</span>
    </button>
  );
}

function ToolsMenuTimerRow({
  theme,
  defaultTimerSeconds,
  onSelect,
}: {
  theme: GameTheme;
  defaultTimerSeconds?: number;
  onSelect: () => void;
}) {
  const { openTimer, setTimerOpen } = usePartyTimerActions();
  const { timerRunning, timerRemaining, timerDuration, timerFinished } =
    usePartyTimerState();

  const timerActive =
    timerRunning || timerFinished || timerRemaining < timerDuration;

  const handleClick = () => {
    onSelect();
    if (timerActive) {
      setTimerOpen(true);
    } else {
      openTimer(defaultTimerSeconds ?? 60, false);
    }
  };

  return (
    <button
      type="button"
      role="menuitem"
      onClick={handleClick}
      className="w-full px-2.5 py-2 rounded-xl flex items-center justify-between gap-2 text-left text-xs font-bold text-[#221D1A] hover:bg-[#FBF6EC] transition"
    >
      <span className="inline-flex items-center gap-2.5">
        <Timer className="w-4 h-4 shrink-0" style={{ color: theme.primary }} />
        <span>Timer</span>
      </span>
      <span
        className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold tabular-nums ${
          timerFinished
            ? 'bg-[#FFF1F2] text-[#BE123C] border border-[#FECDD3]'
            : timerRunning
              ? 'bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE]'
              : 'bg-[#F5ECDC] text-[#5C5249]'
        }`}
      >
        {timerFinished
          ? "Time's Up"
          : timerActive
            ? formatTimerClock(timerRemaining)
            : `${defaultTimerSeconds ?? 60}s`}
      </span>
    </button>
  );
}

export type WorkspaceTab = 'play' | 'rules' | 'leaderboard';

interface GameWorkspaceProps {
  entry: GameRegistryEntry;
  initialTab?: WorkspaceTab;
  onTabChange?: (tab: WorkspaceTab) => void;
  onBack: () => void;
}

function formatSuppliesSummary(game: GameDefinition): string {
  const wb = game.supplies?.whiteboards?.trim() ?? '';
  const mk = game.supplies?.markers?.trim() ?? '';
  if (!wb && !mk) return '';

  const wbLower = wb.toLowerCase();
  const mkLower = mk.toLowerCase();

  if (wbLower === '1 per player' && mkLower === '1 per player') {
    return '1 board + marker per player';
  }
  if (wbLower === '1 per player' && mkLower.startsWith('1 per player')) {
    const extra = mk
      .slice('1 per player'.length)
      .trim()
      .replace(/\s+marker\)/i, ')');
    return `1 board & marker/player${extra ? ` ${extra}` : ''}`;
  }
  if (wbLower === '1 per player (or pair)' && mkLower === '1 per player') {
    return '1 board & marker per player (or pair)';
  }
  if (wbLower.startsWith('1 per player (2 each') && mkLower === '1 per player') {
    return '1 board & marker/player (2 boards for 3–4p)';
  }
  if (wbLower === '1 per team' && mkLower === 'colored markers per team') {
    return '1 board + colored markers per team';
  }

  const compactWb = (raw: string): string => {
    if (!raw) return '';
    return raw
      .replace(/^1\s+per\s+/i, '1 board/')
      .replace(/\s*\+\s*1\s+central\s+7-row\s+log/i, ' + 7-row log')
      .replace(/2\s+Clue-Log\s+boards\s*\+\s*2\s+Encryptor\s+boards/i, '2 Clue-Log + 2 Encryptor boards')
      .replace(/2\s+Spymaster\s+scratch\s+boards/i, '2 Spymaster boards')
      .replace(/1\s+central\s+grid\s+board\s*\(optional\)/i, '1 grid board (optional)')
      .replace(/1\s+shared\s+2-column\s+board/i, '1 shared 2-col board')
      .replace(/1–2\s+boards\s*\(scoreboard\s*\+\s*stunts\)/i, '1–2 boards (scores + stunts)')
      .replace(/1\s+optional\s+board\s+for\s+clue\/spectrum/i, '1 optional board');
  };

  const compactMk = (raw: string): string => {
    if (!raw) return '';
    return raw
      .replace(/^1\s+per\s+/i, '1 marker/')
      .replace(/4\s+colors:\s*Green,\s*Red,\s*Yellow,\s*Blue/i, '4 colors (G/R/Y/B)')
      .replace(/4\s+colors\s*\(or\s+any\s+1\s+marker\)/i, '4 colors (or 1 marker)')
      .replace(/2\s+colors\s*\(Highway\s*&\s*Rail\)/i, '2 colors (Road & Rail)')
      .replace(/2\s+colors\s*\(Sun\s*&\s*Star\)/i, '2 colors (Sun/Star)')
      .replace(/Full\s+set\s+of\s+colored\s+markers/i, 'colored markers')
      .replace(/Colored\s+markers\s*\(\+\s*1\s+red\s+marker\)/i, 'markers (+1 red)')
      .replace(/2\s+colored\s+markers/i, '2 markers')
      .replace(/1\s+marker\s+for\s+the\s+Clue-Giver/i, '1 Clue-Giver marker');
  };

  const wbText = compactWb(wb);
  const mkText = compactMk(mk);

  if (wbText && mkText) return `${wbText} · ${mkText}`;
  return wbText || mkText;
}

export function GameWorkspace({
  entry,
  initialTab = 'play',
  onTabChange,
  onBack,
}: GameWorkspaceProps) {
  const { definition: game, Component } = entry;
  const {
    players,
    isGuestControlled,
    awardPoints,
    setScorekeeperOpen,
    openToolkit,
    soundEnabled,
    toggleSound,
  } = usePartyRoster();
  const { getEntriesForGame } = useLeaderboard();
  const {
    mode: roomMode,
    roomCode,
    members: roomMembers,
    setRoomModalOpen,
  } = useRoom();

  const theme = useMemo(() => getGameTheme(game.id), [game.id]);
  const themeVars = useMemo(() => getGameThemeCssVars(game.id), [game.id]);
  const motifClass = getMotifClass(theme.motif);
  const cardStyleClass = getCardStyleClass(theme.cardStyle);

  const leaderboardCount = getEntriesForGame(game.id).length;
  const isLiveConnected = roomMode !== 'solo' && Boolean(roomCode);
  const isGuest = isGuestControlled || roomMode === 'guest';
  const supportsCoop = game.mode === 'Cooperative' || Boolean(game.hasCoopMode);

  const [activeTab, setActiveTab] = useState<WorkspaceTab>(initialTab);
  const [quickRulesOpen, setQuickRulesOpen] = useState(false);
  const [quickRulesSection, setQuickRulesSection] = useState<RulePeekSection | undefined>(
    undefined
  );
  const [toolsOpen, setToolsOpen] = useState(false);
  const [infoExpanded, setInfoExpanded] = useState(false);
  const [rosterOpen, setRosterOpen] = useState(false);
  const [artLoaded, setArtLoaded] = useState(false);
  const [artFailed, setArtFailed] = useState(false);
  const [suppliesDismissed, setSuppliesDismissed] = useState<boolean>(() => {
    const dismissed = readStorage<Record<string, boolean>>('dismissedSupplies', {});
    return Boolean(dismissed?.[game.id]);
  });

  const heroImgRef = useRef<HTMLImageElement | null>(null);
  const toolsMenuRef = useRef<HTMLDivElement | null>(null);
  const artworkSrc = game.artworkUrl || `./artwork/${game.id}.webp`;
  const suppliesSummary = useMemo(() => formatSuppliesSummary(game), [game]);
  const isLongTitle = game.title.length > 18;

  // Keep phone/tablet screen awake while playing (TimerWakeLock handles timerRunning)
  useWakeLock(activeTab === 'play');

  // Record recently played games (most recent first, deduped, capped at 6)
  useEffect(() => {
    const prev = readStorage<string[]>('recentGames', []);
    const safePrev = Array.isArray(prev)
      ? prev.filter((id): id is string => typeof id === 'string')
      : [];
    const next = [game.id, ...safePrev.filter((id) => id !== game.id)].slice(0, 6);
    writeStorage('recentGames', next);
  }, [game.id]);

  // Sync dismissed supplies flag when switching games
  useEffect(() => {
    const dismissed = readStorage<Record<string, boolean>>('dismissedSupplies', {});
    setSuppliesDismissed(Boolean(dismissed?.[game.id]));
  }, [game.id]);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    setToolsOpen(false);
    setInfoExpanded(false);
    setQuickRulesOpen(false);
    setQuickRulesSection(undefined);
    setArtFailed(false);
    setArtLoaded(false);
  }, [artworkSrc]);

  useEffect(() => {
    const el = heroImgRef.current;
    if (el && el.complete) {
      if (el.naturalWidth > 0) setArtLoaded(true);
      else setArtFailed(true);
    }
  }, [artworkSrc]);

  useEffect(() => {
    if (!toolsOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setToolsOpen(false);
    };
    const onPointerDown = (e: MouseEvent | TouchEvent) => {
      if (toolsMenuRef.current && !toolsMenuRef.current.contains(e.target as Node)) {
        setToolsOpen(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('touchstart', onPointerDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('touchstart', onPointerDown);
    };
  }, [toolsOpen]);

  const handleSelectTab = (tab: WorkspaceTab) => {
    setActiveTab(tab);
    onTabChange?.(tab);
  };

  const toggleTab = (tab: 'rules' | 'leaderboard') => {
    handleSelectTab(activeTab === tab ? 'play' : tab);
  };

  const handleOpenQuickRules = (section?: RulePeekSection) => {
    setQuickRulesSection(section);
    setQuickRulesOpen(true);
  };

  const handleDismissSupplies = () => {
    const dismissed = readStorage<Record<string, boolean>>('dismissedSupplies', {});
    writeStorage('dismissedSupplies', { ...dismissed, [game.id]: true });
    setSuppliesDismissed(true);
  };

  return (
    <div style={themeVars} className="min-h-full">
      {/* Single Sticky In-Game Header (themed to active game box) */}
      <header
        className="sticky top-0 z-30 backdrop-blur-md border-b shadow-[0_2px_10px_-4px_rgba(34,29,26,0.12)]"
        style={{
          backgroundColor: `${theme.surface}F2`,
          borderColor: theme.border,
        }}
      >
        <div
          className="h-1 w-full"
          style={{ backgroundImage: theme.gradient }}
          aria-hidden="true"
        />

        <div className="max-w-5xl mx-auto px-2.5 sm:px-6 lg:px-8 py-2 flex items-center justify-between gap-2">
          {/* Left: Back Button + Game Number Pill + Readable Game Title */}
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <button
              type="button"
              onClick={onBack}
              aria-label="Back to All Games"
              title="All Games"
              className="inline-flex items-center justify-center gap-1 h-9 w-9 sm:w-auto sm:px-3 rounded-xl text-xs font-extrabold border-2 shadow-2xs transition shrink-0 hover:brightness-95"
              style={{
                backgroundColor: '#FFFDF9',
                color: '#221D1A',
                borderColor: theme.border,
              }}
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">Games</span>
            </button>

            <span
              className="hidden sm:inline-flex items-center justify-center px-2 py-0.5 rounded-lg text-[11px] font-extrabold tabular-nums shrink-0 shadow-2xs"
              style={{
                backgroundColor: theme.primary,
                color: theme.primaryText,
              }}
            >
              #{String(game.number).padStart(2, '0')}
            </span>

            <h1
              className={`font-display font-extrabold tracking-tight leading-[1.15] line-clamp-2 break-words min-w-0 ${
                isLongTitle ? 'text-[14px] sm:text-lg' : 'text-[17px] sm:text-xl'
              }`}
              style={{ color: theme.ink }}
            >
              {game.title}
            </h1>
          </div>

          {/* Right: Clean mobile controls + inline desktop utilities + Tools/⋯ popover */}
          <div className="flex items-center gap-1.5 shrink-0">
            {/* Live ticking Timer pill (1 Hz isolated leaf) */}
            <WorkspaceHeaderTimerButton
              theme={theme}
              defaultTimerSeconds={game.defaultTimerSeconds}
            />

            {/* Audio toggle indicator: calm neutral Guest pill, or Muted badge in Host/Solo */}
            {isGuest ? (
              <button
                type="button"
                onClick={toggleSound}
                title={
                  soundEnabled
                    ? 'Phone audio on — tap to turn off'
                    : 'Phone audio off — tap to turn on'
                }
                aria-label={
                  soundEnabled ? 'Audio On — tap to turn off' : 'Audio Off — tap to turn on'
                }
                className="inline-flex items-center justify-center gap-1 min-w-[36px] min-h-[36px] h-9 px-2 sm:px-2.5 rounded-xl text-xs font-extrabold bg-[#FFFDF9] text-[#5C5249] border border-[#CEBFA7] hover:bg-[#F5ECDC] shadow-2xs transition shrink-0"
              >
                {soundEnabled ? (
                  <Volume2 className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <VolumeX className="w-3.5 h-3.5 shrink-0" />
                )}
                <span className="hidden sm:inline text-xs whitespace-nowrap">
                  {soundEnabled ? 'Audio On' : 'Audio Off'}
                </span>
              </button>
            ) : (
              !soundEnabled && (
                <button
                  type="button"
                  onClick={toggleSound}
                  title="Sound effects muted — tap to unmute"
                  aria-label="Sound effects muted — tap to unmute"
                  className="inline-flex items-center justify-center gap-1 min-w-[36px] min-h-[36px] h-9 px-2 sm:px-2.5 rounded-xl text-xs font-extrabold bg-[#BE123C] text-white border border-[#BE123C] hover:bg-[#9F1239] shadow-2xs transition shrink-0"
                >
                  <VolumeX className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden sm:inline text-xs">Muted</span>
                </button>
              )
            )}

            {/* Sticky ? Quick Rules Drawer Trigger (never switches away from Play!) */}
            {activeTab === 'play' ? (
              <button
                type="button"
                onClick={() => handleOpenQuickRules()}
                aria-haspopup="dialog"
                aria-expanded={quickRulesOpen}
                aria-label="Open Quick Rules"
                title="Open Quick Rules cheat sheet without leaving Play"
                className="inline-flex items-center gap-1.5 min-h-[36px] h-9 px-2.5 sm:px-3 rounded-xl text-xs font-extrabold border-2 shadow-2xs transition hover:brightness-95"
                style={{
                  backgroundColor: quickRulesOpen ? theme.primary : '#FFFDF9',
                  color: quickRulesOpen ? theme.primaryText : theme.ink,
                  borderColor: quickRulesOpen ? theme.primaryDark : theme.border,
                }}
              >
                <HelpCircle
                  className="w-3.5 h-3.5 shrink-0"
                  style={{ color: quickRulesOpen ? theme.primaryText : theme.primary }}
                />
                <span className="sm:hidden">Rules</span>
                <span className="hidden sm:inline">Quick Rules</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleSelectTab('play')}
                title="Back to Play Companion"
                className="inline-flex items-center gap-1.5 min-h-[36px] h-9 px-2.5 sm:px-3 rounded-xl text-xs font-extrabold border-2 shadow-2xs transition hover:brightness-95"
                style={{
                  backgroundColor: theme.primary,
                  color: theme.primaryText,
                  borderColor: theme.primaryDark,
                }}
              >
                <Gamepad2 className="w-3.5 h-3.5 shrink-0" />
                <span>Play</span>
              </button>
            )}

            {/* Desktop Inline Quick Controls (sm:+) */}
            <button
              type="button"
              onClick={() => setRosterOpen(true)}
              title={`Edit Players (${players.length})`}
              aria-label={`Players (${players.length})`}
              className="hidden sm:inline-flex items-center gap-1.5 h-9 px-2.5 rounded-xl text-xs font-extrabold text-[#221D1A] bg-[#FFFDF9] border hover:bg-[#F5ECDC] shadow-2xs transition"
              style={{ borderColor: theme.border }}
            >
              <Users className="w-3.5 h-3.5 text-[#047857]" />
              <span className="hidden md:inline">Players</span>
              <span
                className="px-1.5 py-0.5 rounded-full text-[10px] font-extrabold border tabular-nums"
                style={{
                  backgroundColor: theme.badgeBg,
                  color: theme.badgeText,
                  borderColor: theme.border,
                }}
              >
                {players.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setScorekeeperOpen(true)}
              title="Open Scoreboard"
              aria-label="Open Scoreboard"
              className="hidden sm:inline-flex items-center gap-1.5 h-9 px-2.5 rounded-xl text-xs font-extrabold text-[#221D1A] bg-[#FFFDF9] border hover:bg-[#F5ECDC] shadow-2xs transition"
              style={{ borderColor: theme.border }}
            >
              <Trophy className="w-3.5 h-3.5 text-[#B45309]" />
              <span className="hidden lg:inline">Scoreboard</span>
            </button>

            <button
              type="button"
              onClick={() => setRoomModalOpen(true)}
              title={
                isLiveConnected
                  ? `Live Table ${roomCode} (${roomMembers.length} connected)`
                  : 'Live Multi-Phone Table'
              }
              aria-label={
                isLiveConnected
                  ? `Live Table ${roomCode}, ${roomMembers.length} connected`
                  : 'Live Multi-Phone Table'
              }
              className={`hidden sm:inline-flex items-center gap-1.5 h-9 px-2.5 rounded-xl text-xs font-extrabold border shadow-2xs transition ${
                roomMode === 'host'
                  ? 'bg-[#1D4ED8] text-white border-[#1D4ED8] hover:bg-[#1E40AF]'
                  : roomMode === 'guest'
                    ? 'bg-[#047857] text-white border-[#047857] hover:bg-[#065F46]'
                    : 'bg-[#FFFDF9] text-[#221D1A] hover:bg-[#F5ECDC]'
              }`}
              style={!isLiveConnected ? { borderColor: theme.border } : undefined}
            >
              <Radio
                className={`w-3.5 h-3.5 ${
                  isLiveConnected ? 'text-white' : ''
                }`}
                style={!isLiveConnected ? { color: theme.primary } : undefined}
              />
              {isLiveConnected ? (
                <span className="tabular-nums font-extrabold tracking-wide">
                  {roomCode} · {roomMembers.length}
                </span>
              ) : (
                <span className="hidden lg:inline">Live</span>
              )}
            </button>

            {/* Tools / ⋯ Menu Popover */}
            <div className="relative shrink-0" ref={toolsMenuRef}>
              <button
                type="button"
                onClick={() => setToolsOpen((prev) => !prev)}
                aria-expanded={toolsOpen}
                aria-haspopup="menu"
                aria-label="Game tools and menu"
                title="Game tools, Players, Live Table, Sound & Info"
                className="relative inline-flex items-center justify-center gap-1 h-9 w-9 sm:w-auto sm:px-2.5 rounded-xl text-xs font-extrabold border shadow-2xs transition"
                style={
                  toolsOpen
                    ? {
                        backgroundColor: theme.primary,
                        color: theme.primaryText,
                        borderColor: theme.primaryDark,
                      }
                    : {
                        backgroundColor: '#FFFDF9',
                        color: '#221D1A',
                        borderColor: theme.border,
                      }
                }
              >
                <MoreHorizontal className="w-4 h-4" />
                <span className="hidden md:inline">Tools</span>
                {isLiveConnected && (
                  <span
                    className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#2563EB] ring-2 ring-[#FFFDF9]"
                    aria-hidden="true"
                  />
                )}
              </button>

              {toolsOpen && (
                <div
                  role="menu"
                  aria-label={`${game.title} tools`}
                  className="absolute right-0 mt-2 z-40 w-[285px] sm:w-[310px] max-w-[calc(100vw-1.25rem)] rounded-2xl bg-[#FFFDF9] border-2 shadow-xl overflow-hidden animate-pop-in"
                  style={{ borderColor: theme.border }}
                >
                  <div
                    className="h-1.5 w-full"
                    style={{ backgroundImage: theme.gradient }}
                    aria-hidden="true"
                  />
                  <div className="py-1.5 divide-y divide-[#F0E6D6]">
                    {/* Primary Game Tools */}
                    <div className="px-1.5 pb-1.5 space-y-0.5">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setToolsOpen(false);
                          setRosterOpen(true);
                        }}
                        className="w-full px-2.5 py-2 rounded-xl flex items-center justify-between gap-2 text-left text-xs font-bold text-[#221D1A] hover:bg-[#FBF6EC] transition"
                      >
                        <span className="inline-flex items-center gap-2.5">
                          <Users className="w-4 h-4 text-[#047857] shrink-0" />
                          <span>Players</span>
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0] tabular-nums">
                          {players.length}
                        </span>
                      </button>

                      <ToolsMenuTimerRow
                        theme={theme}
                        defaultTimerSeconds={game.defaultTimerSeconds}
                        onSelect={() => setToolsOpen(false)}
                      />

                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setToolsOpen(false);
                          setScorekeeperOpen(true);
                        }}
                        className="w-full px-2.5 py-2 rounded-xl flex items-center justify-between gap-2 text-left text-xs font-bold text-[#221D1A] hover:bg-[#FBF6EC] transition"
                      >
                        <span className="inline-flex items-center gap-2.5">
                          <Trophy className="w-4 h-4 text-[#B45309] shrink-0" />
                          <span>Scoreboard</span>
                        </span>
                        <span className="text-[11px] font-semibold text-[#5C5249]">Open</span>
                      </button>

                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setToolsOpen(false);
                          toggleTab('leaderboard');
                        }}
                        className={`w-full px-2.5 py-2 rounded-xl flex items-center justify-between gap-2 text-left text-xs font-bold transition ${
                          activeTab === 'leaderboard'
                            ? 'bg-[#FEF3C7] text-[#78350F]'
                            : 'text-[#221D1A] hover:bg-[#FBF6EC]'
                        }`}
                      >
                        <span className="inline-flex items-center gap-2.5">
                          <Award className="w-4 h-4 text-[#B45309] shrink-0" />
                          <span>Hall of Fame</span>
                        </span>
                        {leaderboardCount > 0 ? (
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-[#FEF3C7] text-[#78350F] border border-[#F3D299] tabular-nums">
                            {leaderboardCount}
                          </span>
                        ) : (
                          <span className="text-[11px] font-semibold text-[#5C5249]">
                            {activeTab === 'leaderboard' ? 'Viewing' : 'Scorebook'}
                          </span>
                        )}
                      </button>
                    </div>

                    {/* Multi-Phone, Toolkit & Sound */}
                    <div className="px-1.5 py-1.5 space-y-0.5">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setToolsOpen(false);
                          setRoomModalOpen(true);
                        }}
                        className="w-full px-2.5 py-2 rounded-xl flex items-center justify-between gap-2 text-left text-xs font-bold text-[#221D1A] hover:bg-[#FBF6EC] transition"
                      >
                        <span className="inline-flex items-center gap-2.5">
                          <Radio className="w-4 h-4 text-[#1D4ED8] shrink-0" />
                          <span>Live Table</span>
                        </span>
                        {isLiveConnected ? (
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold tabular-nums ${
                              roomMode === 'host'
                                ? 'bg-[#1D4ED8] text-white'
                                : 'bg-[#047857] text-white'
                            }`}
                          >
                            {roomCode} · {roomMembers.length}
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#EFF6FF] text-[#1E40AF] border border-[#BFDBFE]">
                            Start / Join
                          </span>
                        )}
                      </button>

                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setToolsOpen(false);
                          openToolkit('dice');
                        }}
                        className="w-full px-2.5 py-2 rounded-xl flex items-center justify-between gap-2 text-left text-xs font-bold text-[#221D1A] hover:bg-[#FBF6EC] transition"
                      >
                        <span className="inline-flex items-center gap-2.5">
                          <Sparkles className="w-4 h-4 text-[#6D28D9] shrink-0" />
                          <span>Party Toolkit</span>
                        </span>
                        <span className="text-[11px] font-semibold text-[#5C5249]">
                          Dice · Coin
                        </span>
                      </button>

                      <button
                        type="button"
                        role="menuitem"
                        onClick={toggleSound}
                        className="w-full px-2.5 py-2 rounded-xl flex items-center justify-between gap-2 text-left text-xs font-bold text-[#221D1A] hover:bg-[#FBF6EC] transition"
                      >
                        <span className="inline-flex items-center gap-2.5">
                          {soundEnabled ? (
                            <Volume2
                              className={`w-4 h-4 shrink-0 ${
                                isGuest ? 'text-[#5C5249]' : 'text-[#047857]'
                              }`}
                            />
                          ) : (
                            <VolumeX
                              className={`w-4 h-4 shrink-0 ${
                                isGuest ? 'text-[#5C5249]' : 'text-[#BE123C]'
                              }`}
                            />
                          )}
                          <span>Sound Effects</span>
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold border ${
                            isGuest
                              ? 'bg-[#FFFDF9] text-[#5C5249] border-[#CEBFA7]'
                              : soundEnabled
                                ? 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]'
                                : 'bg-[#FFF1F2] text-[#BE123C] border-[#FECDD3]'
                          }`}
                        >
                          {isGuest
                            ? soundEnabled
                              ? 'Audio On'
                              : 'Audio Off'
                            : soundEnabled
                              ? 'On'
                              : 'Muted'}
                        </span>
                      </button>
                    </div>

                    {/* Game Info Disclosure */}
                    <div className="px-1.5 pt-1.5">
                      <button
                        type="button"
                        role="menuitem"
                        aria-expanded={infoExpanded}
                        onClick={() => setInfoExpanded((prev) => !prev)}
                        className="w-full px-2.5 py-2 rounded-xl flex items-center justify-between gap-2 text-left text-xs font-bold text-[#221D1A] hover:bg-[#FBF6EC] transition"
                      >
                        <span className="inline-flex items-center gap-2.5">
                          <Info className="w-4 h-4 text-[#5C5249] shrink-0" />
                          <span>Game Box Info</span>
                        </span>
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#5C5249]">
                          <span>{game.players}</span>
                          <span>·</span>
                          <span>{game.playTime}</span>
                          <ChevronDown
                            className={`w-3.5 h-3.5 transition-transform duration-200 ${
                              infoExpanded ? 'rotate-180' : ''
                            }`}
                          />
                        </span>
                      </button>

                      {infoExpanded && (
                        <div
                          className="mx-1.5 mt-1 mb-1.5 p-2.5 rounded-xl border"
                          style={{
                            backgroundColor: theme.pageBg,
                            borderColor: theme.border,
                          }}
                        >
                          <div className="flex flex-wrap items-center gap-1 mb-1.5">
                            <span
                              className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider"
                              style={{
                                backgroundColor: theme.primary,
                                color: theme.primaryText,
                              }}
                            >
                              #{String(game.number).padStart(2, '0')}
                            </span>
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#FFFDF9] text-[#221D1A] border border-[#E5D9C5]">
                              {game.mode}
                            </span>
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#FFFDF9] text-[#5C5249] border border-[#E5D9C5]">
                              {game.difficulty}
                            </span>
                          </div>
                          <p className="text-xs text-[#221D1A] leading-snug">
                            {game.tagline}
                          </p>

                          <div
                            className="flex items-center justify-between gap-2 mt-2 pt-2 border-t text-[11px] font-bold text-[#221D1A]"
                            style={{ borderColor: theme.border }}
                          >
                            <div className="flex items-center gap-2.5">
                              <span className="inline-flex items-center gap-1">
                                <Users className="w-3 h-3" style={{ color: theme.primary }} />
                                {game.players}
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <Clock className="w-3 h-3 text-[#047857]" />
                                {game.playTime}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setToolsOpen(false);
                                handleOpenQuickRules();
                              }}
                              className="text-[11px] font-extrabold hover:underline"
                              style={{ color: theme.primary }}
                            >
                              Quick Rules →
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-3 sm:px-6 lg:px-8 pt-2.5 sm:pt-3.5 pb-8">
        <LiveTableBanner />

        {/* Compact Illustrated Per-Game Box Banner + Authoritative Play / Rules / Hall of Fame Tabs */}
        <section
          className="mb-3 sm:mb-4 rounded-2xl sm:rounded-3xl overflow-hidden border-2 shadow-[0_4px_0_rgba(34,29,26,0.08),0_12px_26px_-14px_rgba(34,29,26,0.2)]"
          style={{
            backgroundColor: theme.surface,
            borderColor: theme.border,
          }}
          aria-label={`${game.title} game box header`}
        >
          {/* Compact Gradient Box-Cover Strip */}
          <div
            className="relative overflow-hidden px-3 py-2 sm:px-5 sm:py-3"
            style={{ backgroundImage: theme.gradient }}
          >
            <div
              className={`pointer-events-none absolute inset-0 ${motifClass} motif-on-dark`}
              aria-hidden="true"
            />
            <div className="pointer-events-none absolute inset-0 riso-grain" aria-hidden="true" />

            <div className="relative z-10 flex items-center gap-3 sm:gap-4">
              {/* Sleek Risograph Cover Thumbnail */}
              <div className="shrink-0">
                {!artFailed ? (
                  <div
                    className={`w-11 h-14 sm:w-14 sm:h-[72px] rounded-xl overflow-hidden bg-[#FFFDF9] border-2 border-white shadow-[0_4px_12px_rgba(0,0,0,0.25)] -rotate-2 transition-opacity duration-200 ${
                      artLoaded ? 'opacity-100' : 'opacity-90'
                    }`}
                  >
                    <img
                      ref={heroImgRef}
                      src={artworkSrc}
                      alt={`${game.title} illustrated cover art`}
                      onLoad={() => setArtLoaded(true)}
                      onError={() => setArtFailed(true)}
                      className="w-full h-full object-cover object-top"
                    />
                  </div>
                ) : (
                  <div
                    className="w-11 h-14 sm:w-14 sm:h-[72px] rounded-xl border-2 border-white/80 flex flex-col items-center justify-center shadow-md -rotate-2"
                    style={{
                      backgroundColor: theme.accent,
                      color: theme.accentText,
                    }}
                  >
                    <Gamepad2 className="w-5 h-5" />
                    <span className="font-display font-extrabold text-[10px] mt-0.5">
                      #{String(game.number).padStart(2, '0')}
                    </span>
                  </div>
                )}
              </div>

              {/* Compact Metadata & Tagline (no duplicate H2 title on mobile since sticky header shows it) */}
              <div className="min-w-0 flex-1 text-white">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className="stamp-badge px-2 py-0.5 text-[10px] shadow-xs"
                    style={{
                      backgroundColor: theme.accent,
                      color: theme.accentText,
                      borderColor: theme.accentText,
                    }}
                  >
                    <Sparkles className="w-2.5 h-2.5 shrink-0" />
                    <span>{theme.vibeLabel}</span>
                  </span>

                  {supportsCoop && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-white/95 text-[#065F46] border border-white shadow-xs">
                      <Handshake className="w-2.5 h-2.5 shrink-0" />
                      <span>{game.mode === 'Cooperative' ? 'Co-op' : '+Co-op'}</span>
                    </span>
                  )}

                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-black/22 text-white border border-white/20">
                    <Users className="w-2.5 h-2.5 shrink-0" />
                    <span>{game.players}</span>
                  </span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-black/22 text-white border border-white/20">
                    <Clock className="w-2.5 h-2.5 shrink-0" />
                    <span>{game.playTime}</span>
                  </span>
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-black/22 text-white border border-white/20">
                    {game.difficulty}
                  </span>
                </div>

                <h2 className="hidden sm:block font-display text-xl font-extrabold text-white leading-tight mt-1 drop-shadow-[0_1px_2px_rgba(0,0,0,0.22)]">
                  {game.title}
                </h2>
                <p className="text-xs sm:text-sm text-white/92 font-medium leading-snug mt-1 line-clamp-1 sm:line-clamp-2">
                  {game.tagline}
                </p>
              </div>
            </div>
          </div>

          {/* Authoritative Segmented Mode Tabs: Play / Rules / Hall of Fame */}
          <div
            className="px-2.5 sm:px-4 py-1.5 sm:py-2 border-t flex items-center justify-between gap-2"
            style={{
              backgroundColor: theme.surface,
              borderColor: theme.border,
            }}
          >
            <div
              role="tablist"
              aria-label={`${game.title} workspace sections`}
              className="grid grid-cols-3 sm:inline-flex w-full sm:w-auto gap-1.5 p-1 rounded-2xl border"
              style={{
                backgroundColor: theme.pageBg,
                borderColor: theme.border,
              }}
            >
              {(
                [
                  { id: 'play', label: 'Play', icon: Gamepad2 },
                  { id: 'rules', label: 'Rules', icon: BookOpen },
                  { id: 'leaderboard', label: 'Hall of Fame', icon: Award },
                ] as const
              ).map(({ id, label, icon: Icon }) => {
                const isActive = activeTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => handleSelectTab(id)}
                    className={`inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-4 py-1.5 sm:py-2 rounded-xl text-xs sm:text-sm font-extrabold transition whitespace-nowrap ${
                      isActive
                        ? 'btn-tactile'
                        : 'hover:brightness-95'
                    }`}
                    style={
                      isActive
                        ? {
                            backgroundColor: theme.primary,
                            color: theme.primaryText,
                          }
                        : {
                            backgroundColor: 'transparent',
                            color: theme.ink,
                          }
                    }
                  >
                    <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                    <span className={id === 'leaderboard' ? 'truncate' : ''}>
                      {id === 'leaderboard' ? (
                        <>
                          <span className="sm:hidden">Scores</span>
                          <span className="hidden sm:inline">{label}</span>
                        </>
                      ) : (
                        label
                      )}
                    </span>
                    {id === 'leaderboard' && leaderboardCount > 0 && (
                      <span
                        className="px-1.5 py-0.5 rounded-full text-[10px] font-extrabold tabular-nums"
                        style={
                          isActive
                            ? {
                                backgroundColor: 'rgba(255,255,255,0.22)',
                                color: theme.primaryText,
                              }
                            : {
                                backgroundColor: theme.badgeBg,
                                color: theme.badgeText,
                              }
                        }
                      >
                        {leaderboardCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <span
              className="hidden md:inline-flex items-center gap-1.5 font-marker text-sm pr-1"
              style={{ color: theme.badgeText }}
            >
              <PenTool className="w-3.5 h-3.5 shrink-0" />
              <span>Grab your boards &amp; markers!</span>
            </span>
          </div>
        </section>

        {/* Play Companion stays mounted while checking Rules or Leaderboard so active game state is never lost */}
        <RulesPeekProvider onPeekRules={handleOpenQuickRules}>
          <div
            className={activeTab === 'play' ? 'block' : 'hidden'}
            aria-hidden={activeTab !== 'play'}
          >
            {/* Warm Themed Tabletop Stage wrapping all 33 game companions */}
            <div
              className={`relative rounded-3xl border-2 p-2.5 sm:p-4 shadow-[0_6px_0_rgba(34,29,26,0.06),0_18px_36px_-18px_rgba(34,29,26,0.18)] ${cardStyleClass}`}
              style={{
                backgroundColor: theme.surface,
                borderColor: theme.border,
              }}
            >
              {/* Compact Dismissible Supplies Needed Strip */}
              {suppliesSummary && !suppliesDismissed && (
                <div
                  className="mb-3 flex items-center justify-between gap-2 pl-3 pr-1.5 py-1.5 rounded-2xl border text-xs"
                  style={{
                    backgroundColor: theme.pageBg,
                    borderColor: theme.border,
                    color: theme.ink,
                  }}
                >
                  <div className="flex items-start gap-2 min-w-0 py-0.5">
                    <span
                      className="inline-flex items-center justify-center w-5 h-5 rounded-lg shrink-0 mt-0.5"
                      style={{
                        backgroundColor: theme.badgeBg,
                        color: theme.badgeText,
                      }}
                      aria-hidden="true"
                    >
                      <PenTool className="w-3 h-3" />
                    </span>
                    <span className="whitespace-normal leading-snug line-clamp-2 font-medium">
                      <span className="font-extrabold">On the table:</span> {suppliesSummary}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleDismissSupplies}
                    aria-label="Dismiss supplies reminder"
                    title="Dismiss"
                    className="inline-flex items-center justify-center min-w-[36px] min-h-[36px] -mr-0.5 rounded-full text-[#5C5249] hover:text-[#221D1A] hover:bg-white/70 transition shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {Component ? (
                <ErrorBoundary
                  resetKey={`${game.id}:${activeTab}`}
                  title={`Couldn't load ${game.title}`}
                >
                  <Suspense fallback={<WorkspaceChunkFallback label={game.title} />}>
                    <Component
                      game={game}
                      players={players}
                      awardPoints={awardPoints}
                      openScorekeeper={() => setScorekeeperOpen(true)}
                      soundEnabled={soundEnabled}
                    />
                  </Suspense>
                </ErrorBoundary>
              ) : (
                /* Clean Fallback Companion if a game is registered with rules only */
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                  <div className="lg:col-span-7 cardstock-card rounded-2xl p-5">
                    <h2 className="font-display text-lg font-bold text-[#221D1A] mb-1.5">
                      Tabletop Companion Ready
                    </h2>
                    <p className="text-sm text-[#5C5249] leading-relaxed mb-4">
                      {game.rules?.appHandoff.cardSummary || game.cardRules.appCompanionTip}
                    </p>
                    <button
                      type="button"
                      onClick={() => handleSelectTab('rules')}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-extrabold btn-tactile"
                      style={{
                        backgroundColor: theme.primary,
                        color: theme.primaryText,
                      }}
                    >
                      <BookOpen className="w-4 h-4" />
                      View Rules
                    </button>
                  </div>
                  <div className="lg:col-span-5">
                    <TimerWidget
                      initialSeconds={game.defaultTimerSeconds ?? 60}
                      soundEnabled={soundEnabled}
                      label={`${game.title} Timer`}
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        </RulesPeekProvider>

        {activeTab === 'rules' && (
          <ErrorBoundary
            resetKey={`${game.id}:${activeTab}`}
            title={`Couldn't load ${game.title} Rules`}
          >
            <Suspense fallback={<WorkspaceChunkFallback label="Rules" />}>
              <LazyRulesView game={game} onBackToGame={() => handleSelectTab('play')} />
            </Suspense>
          </ErrorBoundary>
        )}
        {activeTab === 'leaderboard' && (
          <ErrorBoundary
            resetKey={`${game.id}:${activeTab}`}
            title={`Couldn't load ${game.title} Hall of Fame`}
          >
            <Suspense fallback={<WorkspaceChunkFallback label="Hall of Fame" />}>
              <LazyLeaderboardPanel game={game} onBackToGame={() => handleSelectTab('play')} />
            </Suspense>
          </ErrorBoundary>
        )}
      </main>

      {quickRulesOpen && (
        <Suspense fallback={null}>
          <LazyQuickRulesSheet
            open={quickRulesOpen}
            onClose={() => setQuickRulesOpen(false)}
            game={game}
            initialSection={quickRulesSection}
            onOpenFullRules={() => handleSelectTab('rules')}
          />
        </Suspense>
      )}

      <QuickRosterSheet open={rosterOpen} onClose={() => setRosterOpen(false)} />
    </div>
  );
}
