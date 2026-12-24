import { Trophy, Timer, Sparkles, Volume2, VolumeX, Gift, Award } from 'lucide-react';
import { useParty } from '../context/PartyContext';
import { useLeaderboard } from '../context/LeaderboardContext';
import { formatTimerClock } from './TimerWidget';

interface TopNavProps {
  onGoHome: () => void;
  activeGameTitle?: string;
}

export function TopNav({ onGoHome, activeGameTitle }: TopNavProps) {
  const {
    players,
    setScorekeeperOpen,
    setTimerOpen,
    openToolkit,
    setGiftGuideOpen,
    timerRunning,
    timerRemaining,
    timerDuration,
    timerFinished,
    soundEnabled,
    toggleSound,
  } = useParty();
  const { entries: leaderboardEntries, setHallOfFameOpen } = useLeaderboard();

  const timerActive = timerRunning || timerFinished || timerRemaining < timerDuration;

  return (
    <header className="sticky top-0 z-30 bg-[#FAF7F2]/92 backdrop-blur-md border-b border-[#E5DFD3]">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2 sm:gap-3">
        {/* Brand Mark */}
        <button
          type="button"
          onClick={onGoHome}
          className="flex items-center gap-2 sm:gap-3 text-left group focus:outline-none min-w-0"
        >
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-white border-2 border-[#1F2430] shadow-xs flex items-center justify-center overflow-hidden shrink-0 group-hover:scale-[1.03] transition-transform">
            <img
              src="./icon.svg"
              alt=""
              aria-hidden="true"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="min-w-0">
            <div className="font-display font-bold text-sm sm:text-lg text-[#1F2430] leading-tight truncate">
              <span className="sm:hidden">Mightboard</span>
              <span className="hidden sm:inline">Mightboard Games</span>
            </div>
            <div className="text-[11px] font-semibold text-[#525B6E] tracking-wide flex items-center gap-1.5 truncate">
              <span className="sm:hidden">Games</span>
              <span className="hidden sm:inline">Melinda&apos;s Whiteboard Box</span>
              {activeGameTitle && (
                <>
                  <span className="hidden sm:inline text-[#C7BCA9]">•</span>
                  <span className="hidden sm:inline text-[#1D4ED8] font-bold truncate">{activeGameTitle}</span>
                </>
              )}
            </div>
          </div>
        </button>

        {/* Quick Party Utility Controls */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          {/* Scorekeeper Button */}
          <button
            type="button"
            onClick={() => setScorekeeperOpen(true)}
            className="inline-flex items-center gap-1 sm:gap-1.5 px-1.5 sm:px-2.5 py-2 rounded-xl text-xs sm:text-sm font-bold text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] shadow-2xs transition"
            title="Open Scorekeeper"
          >
            <Trophy className="w-4 h-4 text-[#B45309]" />
            <span className="hidden lg:inline">Scorekeeper</span>
            <span className="inline-flex items-center justify-center min-w-[18px] h-5 px-1 rounded-full text-[11px] font-extrabold bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A] tabular-nums">
              {players.length}
            </span>
          </button>

          {/* Hall of Fame Button */}
          <button
            type="button"
            onClick={() => setHallOfFameOpen(true)}
            className="inline-flex items-center gap-1 sm:gap-1.5 px-1.5 sm:px-2.5 py-2 rounded-xl text-xs sm:text-sm font-bold text-[#92400E] bg-[#FFFBEB] border border-[#FDE68A] hover:bg-[#FEF3C7] shadow-2xs transition"
            title="Open Hall of Fame & Leaderboards"
            aria-label="Open Hall of Fame"
          >
            <Award className="w-4 h-4 text-[#B45309]" />
            <span className="hidden xl:inline">Hall of Fame</span>
            {leaderboardEntries.length > 0 && (
              <span className="hidden sm:inline-flex items-center justify-center min-w-[18px] h-5 px-1 rounded-full text-[11px] font-extrabold bg-white text-[#92400E] border border-[#FDE68A] tabular-nums">
                {leaderboardEntries.length}
              </span>
            )}
          </button>

          {/* Timer Button (shows live countdown when active!) */}
          <button
            type="button"
            onClick={() => setTimerOpen(true)}
            className={`inline-flex items-center gap-1 sm:gap-1.5 px-1.5 sm:px-2.5 py-2 rounded-xl text-xs sm:text-sm font-bold border shadow-2xs transition ${
              timerFinished
                ? 'bg-[#BE123C] text-white border-[#BE123C] animate-pulse'
                : timerRunning
                  ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                  : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#F5EFE6]'
            }`}
            title="Open Party Timer"
          >
            <Timer className={`w-4 h-4 ${timerRunning || timerFinished ? 'text-white' : 'text-[#2563EB]'}`} />
            {timerActive ? (
              <span className="tabular-nums font-extrabold">
                {timerFinished ? "Time's Up" : formatTimerClock(timerRemaining)}
              </span>
            ) : (
              <span className="hidden md:inline">Timer</span>
            )}
          </button>

          {/* Party Toolkit Button */}
          <button
            type="button"
            onClick={() => openToolkit('dice')}
            className="inline-flex items-center gap-1 sm:gap-1.5 px-1.5 sm:px-2.5 py-2 rounded-xl text-xs sm:text-sm font-bold text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] shadow-2xs transition"
            title="Open Party Toolkit (Dice, First Player, Spinner, Coin)"
          >
            <Sparkles className="w-4 h-4 text-[#6D28D9]" />
            <span className="hidden md:inline">Toolkit</span>
          </button>

          {/* Gift Box & Print Guide Button */}
          <button
            type="button"
            onClick={() => setGiftGuideOpen(true)}
            className="inline-flex items-center gap-1 sm:gap-1.5 px-1.5 sm:px-2.5 py-2 rounded-xl text-xs sm:text-sm font-bold text-[#065F46] bg-[#ECFDF5] border border-[#A7F3D0] hover:bg-[#D1FAE5] shadow-2xs transition"
            title="Open Gift Box & Print Guide"
          >
            <Gift className="w-4 h-4 text-[#047857]" />
            <span className="hidden xl:inline">Gift Guide</span>
          </button>

          {/* Sound Toggle */}
          <button
            type="button"
            onClick={toggleSound}
            className="p-1.5 sm:p-2 rounded-xl text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
            title={soundEnabled ? 'Sound effects on (click to mute)' : 'Sound effects muted'}
            aria-label={soundEnabled ? 'Mute sound effects' : 'Unmute sound effects'}
          >
            {soundEnabled ? (
              <Volume2 className="w-4 h-4 text-[#047857]" />
            ) : (
              <VolumeX className="w-4 h-4 text-[#BE123C]" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
