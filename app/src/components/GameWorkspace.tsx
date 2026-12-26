import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Award,
  BookOpen,
  Clock,
  Gamepad2,
  Info,
  Timer,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import type { GameRegistryEntry } from '../types/game';
import { useParty } from '../context/PartyContext';
import { useLeaderboard } from '../context/LeaderboardContext';
import { getAccessibleBadgeBg } from '../utils/colors';
import { RulesView } from './RulesView';
import { TimerWidget } from './TimerWidget';
import { LeaderboardPanel } from './LeaderboardPanel';
import { LiveTableBanner } from './LiveTableBanner';

export type WorkspaceTab = 'play' | 'rules' | 'leaderboard';

interface GameWorkspaceProps {
  entry: GameRegistryEntry;
  initialTab?: WorkspaceTab;
  onTabChange?: (tab: WorkspaceTab) => void;
  onBack: () => void;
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
    soundEnabled,
  } = useParty();
  const { getEntriesForGame } = useLeaderboard();
  const leaderboardCount = getEntriesForGame(game.id).length;

  const [activeTab, setActiveTab] = useState<WorkspaceTab>(initialTab);
  const [infoOpen, setInfoOpen] = useState(false);
  const [artLoaded, setArtLoaded] = useState(false);
  const [artFailed, setArtFailed] = useState(false);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const infoPopoverRef = useRef<HTMLDivElement | null>(null);
  const artworkSrc = game.artworkUrl || `./artwork/${game.id}.png`;
  const badgeBg = getAccessibleBadgeBg(game.accentColor);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    setInfoOpen(false);
    setArtFailed(false);
    setArtLoaded(false);
    const el = imgRef.current;
    if (el && el.complete) {
      if (el.naturalWidth > 0) setArtLoaded(true);
      else setArtFailed(true);
    }
  }, [artworkSrc]);

  useEffect(() => {
    if (!infoOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setInfoOpen(false);
    };
    const onPointerDown = (e: MouseEvent | TouchEvent) => {
      if (infoPopoverRef.current && !infoPopoverRef.current.contains(e.target as Node)) {
        setInfoOpen(false);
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
  }, [infoOpen]);

  const handleSelectTab = (tab: WorkspaceTab) => {
    setActiveTab(tab);
    onTabChange?.(tab);
  };

  const toggleTab = (tab: 'rules' | 'leaderboard') => {
    handleSelectTab(activeTab === tab ? 'play' : tab);
  };

  return (
    <main className="max-w-5xl mx-auto px-3 sm:px-6 lg:px-8 pt-2.5 sm:pt-4 pb-6">
      <LiveTableBanner />

      {/* Compact Single-Row Game Header: immediate above-the-fold entry into Step 1 */}
      <section className="relative cardstock-card rounded-2xl mb-3 sm:mb-4">
        <div
          className="h-[3px] w-full rounded-t-2xl"
          style={{ backgroundColor: game.accentColor }}
          aria-hidden="true"
        />

        <div className="px-2.5 sm:px-3.5 py-2 flex items-center justify-between gap-2">
          {/* Left: Back + Concise Game Title + Subtle Info Popover Trigger */}
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
            <button
              type="button"
              onClick={onBack}
              aria-label="Back to All Games"
              title="All Games"
              className="inline-flex items-center justify-center gap-1 h-8 px-2 sm:px-2.5 rounded-xl text-xs font-bold text-[#1F2430] bg-[#FAF7F2] border border-[#D3C9B8] hover:bg-[#F5EFE6] transition shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">Games</span>
            </button>

            <h1 className="font-display text-base sm:text-xl font-extrabold text-[#1F2430] tracking-tight truncate">
              {game.title}
            </h1>

            <div className="relative shrink-0" ref={infoPopoverRef}>
              <button
                type="button"
                onClick={() => setInfoOpen((prev) => !prev)}
                aria-expanded={infoOpen}
                aria-label={`About ${game.title}`}
                title="Game info (players, time, mode)"
                className={`inline-flex items-center justify-center w-7 h-7 rounded-lg border transition ${
                  infoOpen
                    ? 'bg-[#1F2430] text-white border-[#1F2430]'
                    : 'bg-white text-[#525B6E] border-[#E5DFD3] hover:bg-[#F5EFE6] hover:text-[#1F2430]'
                }`}
              >
                <Info className="w-3.5 h-3.5" />
              </button>

              {infoOpen && (
                <div
                  role="dialog"
                  aria-label={`${game.title} details`}
                  className="absolute left-0 sm:left-auto sm:right-auto mt-2 z-40 w-[290px] sm:w-[340px] max-w-[calc(100vw-2rem)] rounded-2xl bg-white border border-[#D3C9B8] shadow-xl p-3.5"
                >
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div className="flex items-start gap-2.5 min-w-0">
                      {!artFailed && (
                        <div
                          className={`shrink-0 overflow-hidden rounded-lg border border-[#E5DFD3] bg-[#FAF7F2] ${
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
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1 mb-1">
                          <span
                            className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider text-white"
                            style={{ backgroundColor: badgeBg }}
                          >
                            #{String(game.number).padStart(2, '0')}
                          </span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#F5EFE6] text-[#1F2430] border border-[#E5DFD3]">
                            {game.mode}
                          </span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white text-[#525B6E] border border-[#E5DFD3]">
                            {game.difficulty}
                          </span>
                        </div>
                        <p className="text-xs text-[#374151] leading-snug">{game.tagline}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setInfoOpen(false)}
                      aria-label="Close game info"
                      className="p-1 rounded-lg text-[#525B6E] hover:bg-[#F5EFE6] hover:text-[#1F2430] shrink-0"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#EDE7DC] text-xs font-semibold text-[#1F2430]">
                    <div className="flex items-center gap-3">
                      <span className="inline-flex items-center gap-1">
                        <Users className="w-3.5 h-3.5 text-[#2563EB]" />
                        {game.players}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-[#047857]" />
                        {game.playTime}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setInfoOpen(false);
                        handleSelectTab('rules');
                      }}
                      className="text-xs font-bold text-[#1D4ED8] hover:underline"
                    >
                      Quick Rules →
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right: Compact Controls for Play/Rules, Timer, Scoreboard, Leaderboard */}
          <div
            role="tablist"
            aria-label={`${game.title} controls`}
            className="flex items-center gap-1 sm:gap-1.5 shrink-0"
          >
            {activeTab !== 'play' && (
              <button
                type="button"
                role="tab"
                aria-selected={false}
                onClick={() => handleSelectTab('play')}
                className="inline-flex items-center gap-1 h-8 px-2.5 rounded-xl text-xs font-bold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] shadow-2xs transition"
              >
                <Gamepad2 className="w-3.5 h-3.5" />
                <span>Play</span>
              </button>
            )}

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'rules'}
              onClick={() => toggleTab('rules')}
              title="Rules & Whiteboard Setup"
              className={`inline-flex items-center gap-1 h-8 px-2 sm:px-2.5 rounded-xl text-xs font-bold border transition ${
                activeTab === 'rules'
                  ? 'bg-[#1F2430] text-white border-[#1F2430]'
                  : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#F5EFE6]'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Rules</span>
            </button>

            <button
              type="button"
              onClick={() => openTimer(game.defaultTimerSeconds ?? 60, false)}
              title="Open Round Timer"
              aria-label="Open Round Timer"
              className="inline-flex items-center gap-1 h-8 px-2 sm:px-2.5 rounded-xl text-xs font-bold text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
            >
              <Timer className="w-3.5 h-3.5 text-[#2563EB]" />
              <span className="hidden sm:inline">Timer</span>
            </button>

            <button
              type="button"
              onClick={() => setScorekeeperOpen(true)}
              title="Open Scoreboard"
              aria-label={`Open Scoreboard (${players.length} players)`}
              className="inline-flex items-center gap-1 h-8 px-2 sm:px-2.5 rounded-xl text-xs font-bold text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
            >
              <Trophy className="w-3.5 h-3.5 text-[#B45309]" />
              <span className="hidden sm:inline">Scoreboard</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'leaderboard'}
              onClick={() => toggleTab('leaderboard')}
              title="Game Leaderboard"
              aria-label={
                leaderboardCount > 0
                  ? `Leaderboard (${leaderboardCount} entries)`
                  : 'Leaderboard'
              }
              className={`inline-flex items-center gap-1 h-8 px-2 sm:px-2.5 rounded-xl text-xs font-bold border transition ${
                activeTab === 'leaderboard'
                  ? 'bg-[#1F2430] text-white border-[#1F2430]'
                  : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#F5EFE6]'
              }`}
            >
              <Award
                className={`w-3.5 h-3.5 ${
                  activeTab === 'leaderboard' ? 'text-white' : 'text-[#B45309]'
                }`}
              />
              <span className="hidden md:inline">Leaderboard</span>
              {leaderboardCount > 0 && (
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] font-extrabold tabular-nums ${
                    activeTab === 'leaderboard'
                      ? 'bg-white/20 text-white'
                      : 'bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]'
                  }`}
                >
                  {leaderboardCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </section>

      {/* Play Companion stays mounted while checking Rules or Leaderboard so active game state is never lost */}
      <div className={activeTab === 'play' ? 'block' : 'hidden'} aria-hidden={activeTab !== 'play'}>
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

      {activeTab === 'rules' && <RulesView game={game} />}
      {activeTab === 'leaderboard' && <LeaderboardPanel game={game} />}
    </main>
  );
}
