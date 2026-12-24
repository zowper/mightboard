import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Award,
  BookOpen,
  Gamepad2,
  Users,
  Clock,
  Timer,
  Trophy,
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
  const [artLoaded, setArtLoaded] = useState(false);
  const [artFailed, setArtFailed] = useState(false);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const artworkSrc = game.artworkUrl || `./artwork/${game.id}.png`;
  const badgeBg = getAccessibleBadgeBg(game.accentColor);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    setArtFailed(false);
    setArtLoaded(false);
    const el = imgRef.current;
    if (el && el.complete) {
      if (el.naturalWidth > 0) setArtLoaded(true);
      else setArtFailed(true);
    }
  }, [artworkSrc]);

  const handleSelectTab = (tab: WorkspaceTab) => {
    setActiveTab(tab);
    onTabChange?.(tab);
  };

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7">
      <LiveTableBanner />

      {/* Top Breadcrumb + Quick Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
        >
          <ArrowLeft className="w-4 h-4" />
          All Games
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => openTimer(game.defaultTimerSeconds ?? 60, false)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
          >
            <Timer className="w-4 h-4 text-[#2563EB]" />
            Launch Timer
          </button>
          <button
            type="button"
            onClick={() => setScorekeeperOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
          >
            <Trophy className="w-4 h-4 text-[#B45309]" />
            Scoreboard
          </button>
        </div>
      </div>

      {/* Game Header Card */}
      <section className="cardstock-card rounded-2xl overflow-hidden mb-6">
        <div className="h-2.5 w-full" style={{ backgroundColor: game.accentColor }} />
        <div className="p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-4">
            {!artFailed && (
              <div
                className={`shrink-0 overflow-hidden rounded-xl border border-[#E5DFD3] bg-[#FAF7F2] shadow-xs transition-all duration-300 ${
                  artLoaded ? 'w-16 h-22 sm:w-20 sm:h-26 opacity-100' : 'w-0 h-0 opacity-0 border-0'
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

            <div>
              <div className="flex flex-wrap items-center gap-2 mb-1.5">
                <span
                  className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold uppercase tracking-wider text-white"
                  style={{ backgroundColor: badgeBg }}
                >
                  Game #{String(game.number).padStart(2, '0')}
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#F5EFE6] text-[#1F2430] border border-[#E5DFD3]">
                  {game.mode}
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-white text-[#525B6E] border border-[#E5DFD3]">
                  {game.difficulty}
                </span>
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1F2430] tracking-tight">
                {game.title}
              </h1>
              <p className="text-sm text-[#525B6E] mt-1">{game.tagline}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs sm:text-sm font-semibold text-[#1F2430] shrink-0">
            <div className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#EDE7DC]">
              <Users className="w-4 h-4 text-[#2563EB]" />
              {game.players} Players
            </div>
            <div className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#EDE7DC]">
              <Clock className="w-4 h-4 text-[#047857]" />
              {game.playTime}
            </div>
          </div>
        </div>

        {/* Workspace Tab Switcher */}
        <div className="px-5 sm:px-6 pb-4 pt-1 border-t border-[#EDE7DC] bg-[#FAF7F2]/60">
          <div
            role="tablist"
            aria-label={`${game.title} workspace views`}
            className="inline-flex flex-wrap rounded-xl bg-white border border-[#D3C9B8] p-1 mt-3 gap-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'play'}
              onClick={() => handleSelectTab('play')}
              className={`inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition ${
                activeTab === 'play'
                  ? 'bg-[#1F2430] text-white shadow-xs'
                  : 'text-[#525B6E] hover:text-[#1F2430]'
              }`}
            >
              <Gamepad2 className="w-4 h-4" />
              Play Companion
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'rules'}
              onClick={() => handleSelectTab('rules')}
              className={`inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition ${
                activeTab === 'rules'
                  ? 'bg-[#1F2430] text-white shadow-xs'
                  : 'text-[#525B6E] hover:text-[#1F2430]'
              }`}
            >
              <BookOpen className="w-4 h-4" />
              Rules &amp; Whiteboard Setup
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'leaderboard'}
              onClick={() => handleSelectTab('leaderboard')}
              className={`inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition ${
                activeTab === 'leaderboard'
                  ? 'bg-[#1F2430] text-white shadow-xs'
                  : 'text-[#525B6E] hover:text-[#1F2430]'
              }`}
            >
              <Award className="w-4 h-4" />
              Leaderboard
              {leaderboardCount > 0 && (
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[11px] font-extrabold tabular-nums ${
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
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 cardstock-card rounded-2xl p-6">
              <h2 className="font-display text-xl font-bold text-[#1F2430] mb-2">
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
                View Rules &amp; Whiteboard Setup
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
