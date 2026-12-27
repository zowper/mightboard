import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Award,
  BookOpen,
  ChevronDown,
  Clock,
  Gamepad2,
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
import type { GameDefinition, GameRegistryEntry } from '../types/game';
import { useParty } from '../context/PartyContext';
import { useLeaderboard } from '../context/LeaderboardContext';
import { useRoom } from '../context/RoomContext';
import { getAccessibleBadgeBg } from '../utils/colors';
import { useWakeLock } from '../utils/ergonomics';
import { readStorage, writeStorage } from '../utils/storage';
import { RulesView } from './RulesView';
import { formatTimerClock, TimerWidget } from './TimerWidget';
import { LeaderboardPanel } from './LeaderboardPanel';
import { LiveTableBanner } from './LiveTableBanner';
import { QuickRosterSheet } from './QuickRosterSheet';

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
    awardPoints,
    setScorekeeperOpen,
    openTimer,
    setTimerOpen,
    openToolkit,
    timerRunning,
    timerRemaining,
    timerDuration,
    timerFinished,
    soundEnabled,
    toggleSound,
  } = useParty();
  const { getEntriesForGame } = useLeaderboard();
  const {
    mode: roomMode,
    roomCode,
    members: roomMembers,
    setRoomModalOpen,
  } = useRoom();

  const leaderboardCount = getEntriesForGame(game.id).length;
  const timerActive = timerRunning || timerFinished || timerRemaining < timerDuration;
  const isLiveConnected = roomMode !== 'solo' && Boolean(roomCode);

  const [activeTab, setActiveTab] = useState<WorkspaceTab>(initialTab);
  const [toolsOpen, setToolsOpen] = useState(false);
  const [infoExpanded, setInfoExpanded] = useState(false);
  const [rosterOpen, setRosterOpen] = useState(false);
  const [artLoaded, setArtLoaded] = useState(false);
  const [artFailed, setArtFailed] = useState(false);
  const [suppliesDismissed, setSuppliesDismissed] = useState<boolean>(() => {
    const dismissed = readStorage<Record<string, boolean>>('dismissedSupplies', {});
    return Boolean(dismissed?.[game.id]);
  });

  const imgRef = useRef<HTMLImageElement | null>(null);
  const toolsMenuRef = useRef<HTMLDivElement | null>(null);
  const artworkSrc = game.artworkUrl || `./artwork/${game.id}.png`;
  const badgeBg = getAccessibleBadgeBg(game.accentColor);
  const suppliesSummary = useMemo(() => formatSuppliesSummary(game), [game]);
  const isLongTitle = game.title.length > 18;

  // Keep phone/tablet screen awake while playing or while a timer is ticking
  useWakeLock(activeTab === 'play' || timerRunning);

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
    setArtFailed(false);
    setArtLoaded(false);
  }, [artworkSrc]);

  useEffect(() => {
    if (!infoExpanded) return;
    const el = imgRef.current;
    if (el && el.complete) {
      if (el.naturalWidth > 0) setArtLoaded(true);
      else setArtFailed(true);
    }
  }, [infoExpanded, artworkSrc]);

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

  const handleOpenTimer = () => {
    if (timerActive) {
      setTimerOpen(true);
    } else {
      openTimer(game.defaultTimerSeconds ?? 60, false);
    }
  };

  const handleDismissSupplies = () => {
    const dismissed = readStorage<Record<string, boolean>>('dismissedSupplies', {});
    writeStorage('dismissedSupplies', { ...dismissed, [game.id]: true });
    setSuppliesDismissed(true);
  };

  return (
    <>
      {/* Single Sticky In-Game Header (TopNav hides inside games so only ONE bar stays on screen) */}
      <header className="sticky top-0 z-30 bg-[#FAF7F2]/94 backdrop-blur-md border-b border-[#E5DFD3] shadow-[0_1px_2px_rgba(31,36,48,0.04)]">
        <div
          className="h-[3px] w-full"
          style={{ backgroundColor: game.accentColor }}
          aria-hidden="true"
        />

        <div className="max-w-5xl mx-auto px-2.5 sm:px-6 lg:px-8 py-2 flex items-center justify-between gap-2">
          {/* Left: Back Button + Full Readable Game Title */}
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <button
              type="button"
              onClick={onBack}
              aria-label="Back to All Games"
              title="All Games"
              className="inline-flex items-center justify-center gap-1 h-9 w-9 sm:w-auto sm:px-2.5 rounded-xl text-xs font-bold text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] shadow-2xs transition shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">Games</span>
            </button>

            <h1
              className={`font-display font-extrabold text-[#1F2430] tracking-tight leading-[1.15] line-clamp-2 break-words min-w-0 ${
                isLongTitle ? 'text-[14px] sm:text-lg' : 'text-[17px] sm:text-xl'
              }`}
            >
              {game.title}
            </h1>
          </div>

          {/* Right: Ultra-clean mobile controls + inline desktop utilities + Tools/⋯ popover */}
          <div className="flex items-center gap-1.5 shrink-0">
            {/* Live ticking Timer pill (visible on all viewports whenever timer is running/paused/finished) */}
            {timerActive && (
              <button
                type="button"
                onClick={() => setTimerOpen(true)}
                className={`inline-flex items-center gap-1 h-9 px-2 sm:px-2.5 rounded-xl text-xs font-bold border shadow-2xs transition ${
                  timerFinished
                    ? 'bg-[#BE123C] text-white border-[#BE123C] animate-pulse'
                    : timerRunning
                      ? 'bg-[#1D4ED8] text-white border-[#1D4ED8] hover:bg-[#1E40AF]'
                      : 'bg-[#EFF6FF] text-[#1E40AF] border-[#BFDBFE] hover:bg-[#DBEAFE]'
                }`}
                title="Open Party Timer"
                aria-label={
                  timerFinished
                    ? "Timer finished — Time's Up"
                    : `Open Party Timer (${formatTimerClock(timerRemaining)} remaining)`
                }
              >
                <Timer
                  className={`w-3.5 h-3.5 shrink-0 ${
                    timerRunning || timerFinished ? 'text-white' : 'text-[#1D4ED8]'
                  }`}
                />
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
            )}

            {/* Silent-mute indicator: unmistakable 1-tap unmute chip whenever sound is off */}
            {!soundEnabled && (
              <button
                type="button"
                onClick={toggleSound}
                title="Sound effects muted — tap to unmute"
                aria-label="Sound effects muted — tap to unmute"
                className={`inline-flex items-center justify-center gap-1 min-h-[32px] h-9 rounded-xl text-xs font-extrabold bg-[#BE123C] text-white border border-[#BE123C] hover:bg-[#9F1239] shadow-2xs transition shrink-0 ${
                  timerActive ? 'w-9 sm:w-auto sm:px-2.5' : 'px-2 sm:px-2.5'
                }`}
              >
                <VolumeX className="w-3.5 h-3.5 shrink-0" />
                <span className={timerActive ? 'hidden sm:inline' : 'text-[11px] sm:text-xs'}>
                  Muted
                </span>
              </button>
            )}

            {/* Compact Rules / Play Toggle */}
            <button
              type="button"
              onClick={() => toggleTab('rules')}
              aria-pressed={activeTab === 'rules'}
              title={activeTab === 'play' ? 'Rules & Whiteboard Setup' : 'Back to Play Companion'}
              className={`inline-flex items-center gap-1.5 h-9 px-2.5 sm:px-3 rounded-xl text-xs font-bold border shadow-2xs transition ${
                activeTab !== 'play'
                  ? 'bg-[#1D4ED8] text-white border-[#1D4ED8] hover:bg-[#1E40AF]'
                  : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#F5EFE6]'
              }`}
            >
              {activeTab !== 'play' ? (
                <>
                  <Gamepad2 className="w-3.5 h-3.5 shrink-0" />
                  <span>Play</span>
                </>
              ) : (
                <>
                  <BookOpen className="w-3.5 h-3.5 shrink-0 text-[#1D4ED8]" />
                  <span>Rules</span>
                </>
              )}
            </button>

            {/* Desktop Inline Quick Controls (sm:+) */}
            <button
              type="button"
              onClick={() => setRosterOpen(true)}
              title={`Edit Players (${players.length})`}
              aria-label={`Players (${players.length})`}
              className="hidden sm:inline-flex items-center gap-1.5 h-9 px-2.5 rounded-xl text-xs font-bold text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] shadow-2xs transition"
            >
              <Users className="w-3.5 h-3.5 text-[#047857]" />
              <span className="hidden md:inline">Players</span>
              <span className="px-1.5 py-0.5 rounded-full text-[10px] font-extrabold bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0] tabular-nums">
                {players.length}
              </span>
            </button>

            {!timerActive && (
              <button
                type="button"
                onClick={handleOpenTimer}
                title="Open Round Timer"
                aria-label="Open Round Timer"
                className="hidden sm:inline-flex items-center gap-1.5 h-9 px-2.5 rounded-xl text-xs font-bold text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] shadow-2xs transition"
              >
                <Timer className="w-3.5 h-3.5 text-[#2563EB]" />
                <span className="hidden lg:inline">Timer</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setScorekeeperOpen(true)}
              title="Open Scoreboard"
              aria-label="Open Scoreboard"
              className="hidden sm:inline-flex items-center gap-1.5 h-9 px-2.5 rounded-xl text-xs font-bold text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] shadow-2xs transition"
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
              className={`hidden sm:inline-flex items-center gap-1.5 h-9 px-2.5 rounded-xl text-xs font-bold border shadow-2xs transition ${
                roomMode === 'host'
                  ? 'bg-[#1D4ED8] text-white border-[#1D4ED8] hover:bg-[#1E40AF]'
                  : roomMode === 'guest'
                    ? 'bg-[#047857] text-white border-[#047857] hover:bg-[#065F46]'
                    : 'bg-[#EFF6FF] text-[#1E40AF] border-[#BFDBFE] hover:bg-[#DBEAFE]'
              }`}
            >
              <Radio
                className={`w-3.5 h-3.5 ${
                  isLiveConnected ? 'text-white' : 'text-[#1D4ED8]'
                }`}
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
                className={`relative inline-flex items-center justify-center gap-1 h-9 w-9 sm:w-auto sm:px-2.5 rounded-xl text-xs font-bold border shadow-2xs transition ${
                  toolsOpen
                    ? 'bg-[#1F2430] text-white border-[#1F2430]'
                    : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#F5EFE6]'
                }`}
              >
                <MoreHorizontal className="w-4 h-4" />
                <span className="hidden md:inline">Tools</span>
                {isLiveConnected && (
                  <span
                    className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#2563EB] ring-2 ring-[#FAF7F2]"
                    aria-hidden="true"
                  />
                )}
              </button>

              {toolsOpen && (
                <div
                  role="menu"
                  aria-label={`${game.title} tools`}
                  className="absolute right-0 mt-2 z-40 w-[285px] sm:w-[310px] max-w-[calc(100vw-1.25rem)] rounded-2xl bg-white border border-[#D3C9B8] shadow-xl overflow-hidden"
                >
                  <div className="py-1.5 divide-y divide-[#F2ECE1]">
                    {/* Primary Game Tools */}
                    <div className="px-1.5 pb-1.5 space-y-0.5">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setToolsOpen(false);
                          setRosterOpen(true);
                        }}
                        className="w-full px-2.5 py-2 rounded-xl flex items-center justify-between gap-2 text-left text-xs font-bold text-[#1F2430] hover:bg-[#FAF7F2] transition"
                      >
                        <span className="inline-flex items-center gap-2.5">
                          <Users className="w-4 h-4 text-[#047857] shrink-0" />
                          <span>Players</span>
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0] tabular-nums">
                          {players.length}
                        </span>
                      </button>

                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setToolsOpen(false);
                          handleOpenTimer();
                        }}
                        className="w-full px-2.5 py-2 rounded-xl flex items-center justify-between gap-2 text-left text-xs font-bold text-[#1F2430] hover:bg-[#FAF7F2] transition"
                      >
                        <span className="inline-flex items-center gap-2.5">
                          <Timer className="w-4 h-4 text-[#2563EB] shrink-0" />
                          <span>Timer</span>
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold tabular-nums ${
                            timerFinished
                              ? 'bg-[#FFF1F2] text-[#BE123C] border border-[#FECDD3]'
                              : timerRunning
                                ? 'bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE]'
                                : 'bg-[#F5EFE6] text-[#525B6E]'
                          }`}
                        >
                          {timerFinished
                            ? "Time's Up"
                            : timerActive
                              ? formatTimerClock(timerRemaining)
                              : `${game.defaultTimerSeconds ?? 60}s`}
                        </span>
                      </button>

                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setToolsOpen(false);
                          setScorekeeperOpen(true);
                        }}
                        className="w-full px-2.5 py-2 rounded-xl flex items-center justify-between gap-2 text-left text-xs font-bold text-[#1F2430] hover:bg-[#FAF7F2] transition"
                      >
                        <span className="inline-flex items-center gap-2.5">
                          <Trophy className="w-4 h-4 text-[#B45309] shrink-0" />
                          <span>Scoreboard</span>
                        </span>
                        <span className="text-[11px] font-semibold text-[#525B6E]">Open</span>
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
                            ? 'bg-[#FFFBEB] text-[#92400E]'
                            : 'text-[#1F2430] hover:bg-[#FAF7F2]'
                        }`}
                      >
                        <span className="inline-flex items-center gap-2.5">
                          <Award className="w-4 h-4 text-[#B45309] shrink-0" />
                          <span>Leaderboard</span>
                        </span>
                        {leaderboardCount > 0 ? (
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A] tabular-nums">
                            {leaderboardCount}
                          </span>
                        ) : (
                          <span className="text-[11px] font-semibold text-[#525B6E]">
                            {activeTab === 'leaderboard' ? 'Viewing' : 'Hall of Fame'}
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
                        className="w-full px-2.5 py-2 rounded-xl flex items-center justify-between gap-2 text-left text-xs font-bold text-[#1F2430] hover:bg-[#FAF7F2] transition"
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
                        className="w-full px-2.5 py-2 rounded-xl flex items-center justify-between gap-2 text-left text-xs font-bold text-[#1F2430] hover:bg-[#FAF7F2] transition"
                      >
                        <span className="inline-flex items-center gap-2.5">
                          <Sparkles className="w-4 h-4 text-[#6D28D9] shrink-0" />
                          <span>Party Toolkit</span>
                        </span>
                        <span className="text-[11px] font-semibold text-[#525B6E]">
                          Dice · Coin
                        </span>
                      </button>

                      <button
                        type="button"
                        role="menuitem"
                        onClick={toggleSound}
                        className="w-full px-2.5 py-2 rounded-xl flex items-center justify-between gap-2 text-left text-xs font-bold text-[#1F2430] hover:bg-[#FAF7F2] transition"
                      >
                        <span className="inline-flex items-center gap-2.5">
                          {soundEnabled ? (
                            <Volume2 className="w-4 h-4 text-[#047857] shrink-0" />
                          ) : (
                            <VolumeX className="w-4 h-4 text-[#BE123C] shrink-0" />
                          )}
                          <span>Sound Effects</span>
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold border ${
                            soundEnabled
                              ? 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]'
                              : 'bg-[#FFF1F2] text-[#BE123C] border-[#FECDD3]'
                          }`}
                        >
                          {soundEnabled ? 'On' : 'Muted'}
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
                        className="w-full px-2.5 py-2 rounded-xl flex items-center justify-between gap-2 text-left text-xs font-bold text-[#1F2430] hover:bg-[#FAF7F2] transition"
                      >
                        <span className="inline-flex items-center gap-2.5">
                          <Info className="w-4 h-4 text-[#525B6E] shrink-0" />
                          <span>Game Info</span>
                        </span>
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#525B6E]">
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
                        <div className="mx-1.5 mt-1 mb-1.5 p-2.5 rounded-xl bg-[#FAF7F2] border border-[#E5DFD3]">
                          <div className="flex items-start gap-2.5">
                            {!artFailed && (
                              <div
                                className={`shrink-0 overflow-hidden rounded-lg border border-[#E5DFD3] bg-white ${
                                  artLoaded ? 'w-11 h-14' : 'w-0 h-0 border-0'
                                }`}
                              >
                                <img
                                  ref={imgRef}
                                  src={artworkSrc}
                                  alt={`${game.title} cover art`}
                                  onLoad={() => setArtLoaded(true)}
                                  onError={() => setArtFailed(true)}
                                  className="w-full h-full object-cover object-top"
                                />
                              </div>
                            )}
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1 mb-1">
                                <span
                                  className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider text-white"
                                  style={{ backgroundColor: badgeBg }}
                                >
                                  #{String(game.number).padStart(2, '0')}
                                </span>
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white text-[#1F2430] border border-[#E5DFD3]">
                                  {game.mode}
                                </span>
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white text-[#525B6E] border border-[#E5DFD3]">
                                  {game.difficulty}
                                </span>
                              </div>
                              <p className="text-xs text-[#374151] leading-snug">
                                {game.tagline}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center justify-between gap-2 mt-2 pt-2 border-t border-[#E5DFD3] text-[11px] font-semibold text-[#1F2430]">
                            <div className="flex items-center gap-2.5">
                              <span className="inline-flex items-center gap-1">
                                <Users className="w-3 h-3 text-[#2563EB]" />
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
                                handleSelectTab('rules');
                              }}
                              className="text-[11px] font-bold text-[#1D4ED8] hover:underline"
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

      <main className="max-w-5xl mx-auto px-3 sm:px-6 lg:px-8 pt-2 sm:pt-3.5 pb-6">
        <LiveTableBanner />

        {/* Play Companion stays mounted while checking Rules or Leaderboard so active game state is never lost */}
        <div
          className={activeTab === 'play' ? 'block' : 'hidden'}
          aria-hidden={activeTab !== 'play'}
        >
          {/* Compact Dismissible Supplies Needed Pill (wraps cleanly up to 2 lines without mid-word clipping) */}
          {suppliesSummary && !suppliesDismissed && (
            <div className="mb-2 flex items-center justify-between gap-2 pl-3 pr-1.5 py-1 rounded-xl bg-[#F5EFE6]/90 border border-[#E5DFD3] text-xs text-[#374151]">
              <div className="flex items-start gap-1.5 min-w-0 py-0.5">
                <PenTool className="w-3.5 h-3.5 text-[#B45309] shrink-0 mt-0.5" aria-hidden="true" />
                <span className="whitespace-normal leading-snug line-clamp-2">
                  <span className="font-bold text-[#1F2430]">Need:</span> {suppliesSummary}
                </span>
              </div>
              <button
                type="button"
                onClick={handleDismissSupplies}
                aria-label="Dismiss supplies reminder"
                title="Dismiss"
                className="inline-flex items-center justify-center min-w-[32px] min-h-[32px] -mr-1 rounded-full text-[#525B6E] hover:text-[#1F2430] hover:bg-[#E5DFD3]/70 transition shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {Component ? (
            <Component
              game={game}
              players={players}
              awardPoints={awardPoints}
              openScorekeeper={() => setScorekeeperOpen(true)}
              openTimer={openTimer}
              soundEnabled={soundEnabled}
            />
          ) : (
            /* Clean Fallback Companion if a game is registered with rules only */
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-7 cardstock-card rounded-2xl p-5">
                <h2 className="font-display text-lg font-bold text-[#1F2430] mb-1.5">
                  Tabletop Companion Ready
                </h2>
                <p className="text-sm text-[#525B6E] leading-relaxed mb-4">
                  {game.cardRules.appCompanionTip}
                </p>
                <button
                  type="button"
                  onClick={() => handleSelectTab('rules')}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] transition"
                >
                  <BookOpen className="w-4 h-4" />
                  View Quick Rules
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

        {activeTab === 'rules' && (
          <RulesView game={game} onBackToGame={() => handleSelectTab('play')} />
        )}
        {activeTab === 'leaderboard' && (
          <LeaderboardPanel game={game} onBackToGame={() => handleSelectTab('play')} />
        )}
      </main>

      <QuickRosterSheet open={rosterOpen} onClose={() => setRosterOpen(false)} />
    </>
  );
}
