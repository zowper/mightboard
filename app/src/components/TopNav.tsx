import { Trophy, Timer, Sparkles, Volume2, VolumeX, Award, Radio } from 'lucide-react';
import { useParty } from '../context/PartyContext';
import { useLeaderboard } from '../context/LeaderboardContext';
import { useRoom } from '../context/RoomContext';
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
    timerRunning,
    timerRemaining,
    timerDuration,
    timerFinished,
    soundEnabled,
    toggleSound,
  } = useParty();
  const { entries: leaderboardEntries, setHallOfFameOpen } = useLeaderboard();
  const {
    mode: roomMode,
    roomCode,
    members: roomMembers,
    setRoomModalOpen,
  } = useRoom();

  const timerActive = timerRunning || timerFinished || timerRemaining < timerDuration;
  const inGame = Boolean(activeGameTitle);

  return (
    <header className="sticky top-0 z-30 bg-[#FAF7F2]/94 backdrop-blur-md border-b border-[#E5DFD3]">
      <div
        className={`max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 flex items-center justify-between gap-2 ${
          inGame ? 'h-11 sm:h-12' : 'h-14 sm:h-16'
        }`}
      >
        {/* Brand Mark */}
        <button
          type="button"
          onClick={onGoHome}
          aria-label="Mightboard Games Home"
          className="flex items-center gap-2 text-left group rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2 min-w-0"
        >
          <div
            className={`${
              inGame ? 'w-7 h-7 sm:w-8 sm:h-8 rounded-lg' : 'w-8 h-8 sm:w-10 sm:h-10 rounded-xl'
            } bg-white border-2 border-[#1F2430] shadow-xs flex items-center justify-center overflow-hidden shrink-0 group-hover:scale-[1.03] transition-transform`}
          >
            <img
              src="./icon.svg"
              alt=""
              aria-hidden="true"
              className="w-full h-full object-cover"
            />
          </div>

          {inGame ? (
            <span className="font-display font-bold text-sm sm:text-base text-[#1F2430] leading-tight truncate">
              <span className="sm:hidden">Mightboard</span>
              <span className="hidden sm:inline">Mightboard Games</span>
            </span>
          ) : (
            <div className="min-w-0">
              <div className="font-display font-bold text-sm sm:text-lg text-[#1F2430] leading-tight truncate">
                <span className="sm:hidden">Mightboard</span>
                <span className="hidden sm:inline">Mightboard Games</span>
              </div>
              <div className="text-[10px] sm:text-[11px] font-semibold text-[#525B6E] tracking-wide truncate">
                <span className="sm:hidden">Games</span>
                <span className="hidden sm:inline">For Melinda</span>
              </div>
            </div>
          )}
        </button>

        {/* Quick Party Utility Controls (avoid duplicating game-bar Timer/Scoreboard when inside a game) */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          {/* Live Multi-Phone Table Button */}
          <button
            type="button"
            onClick={() => setRoomModalOpen(true)}
            className={`relative inline-flex items-center gap-1 sm:gap-1.5 ${
              inGame ? 'px-2 py-1.5 rounded-lg text-xs' : 'px-2 sm:px-2.5 py-1.5 sm:py-2 rounded-xl text-xs sm:text-sm'
            } font-bold border shadow-2xs transition ${
              roomMode === 'host'
                ? 'bg-[#1D4ED8] text-white border-[#1D4ED8] hover:bg-[#1E40AF]'
                : roomMode === 'guest'
                  ? 'bg-[#047857] text-white border-[#047857] hover:bg-[#065F46]'
                  : 'bg-[#EFF6FF] text-[#1E40AF] border-[#BFDBFE] hover:bg-[#DBEAFE]'
            }`}
            title={
              roomCode
                ? `Live Table ${roomCode} (${roomMembers.length} connected)`
                : 'Start or Join a Live Multi-Phone Table'
            }
            aria-label={
              roomCode
                ? `Live Table ${roomCode}, ${roomMembers.length} connected`
                : 'Live Multi-Phone Table'
            }
          >
            <Radio
              className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${
                roomMode !== 'solo' ? 'text-white' : 'text-[#1D4ED8]'
              }`}
            />
            {roomCode ? (
              <>
                <span className="sm:hidden tabular-nums font-extrabold text-[11px]">{roomCode}</span>
                <span className="hidden sm:inline tabular-nums font-extrabold tracking-wide text-xs">
                  {roomCode} · {roomMembers.length}
                </span>
              </>
            ) : (
              <span className="hidden sm:inline">Live</span>
            )}
          </button>

          {/* Active Timer Pill: always shown when running/finished; on Home always shown as Timer button */}
          {(!inGame || timerActive) && (
            <button
              type="button"
              onClick={() => setTimerOpen(true)}
              className={`inline-flex items-center gap-1 sm:gap-1.5 ${
                inGame ? 'px-2 py-1.5 rounded-lg text-xs' : 'px-2 sm:px-2.5 py-1.5 sm:py-2 rounded-xl text-xs sm:text-sm'
              } font-bold border shadow-2xs transition ${
                timerFinished
                  ? 'bg-[#BE123C] text-white border-[#BE123C] animate-pulse'
                  : timerRunning
                    ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                    : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#F5EFE6]'
              }`}
              title="Open Party Timer"
              aria-label={
                timerFinished
                  ? "Party Timer finished — Time's Up"
                  : timerActive
                    ? `Open Party Timer (${formatTimerClock(timerRemaining)} remaining)`
                    : 'Open Party Timer'
              }
            >
              <Timer
                className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${
                  timerRunning || timerFinished ? 'text-white' : 'text-[#2563EB]'
                }`}
              />
              {timerActive ? (
                <span className="tabular-nums font-extrabold text-[11px] sm:text-xs">
                  {timerFinished ? "Time's Up" : formatTimerClock(timerRemaining)}
                </span>
              ) : (
                <span className="hidden lg:inline">Timer</span>
              )}
            </button>
          )}

          {/* Scorekeeper Button (shown on Library Home; inside a game it lives in the compact Game Header) */}
          {!inGame && (
            <button
              type="button"
              onClick={() => setScorekeeperOpen(true)}
              className="inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-1.5 sm:py-2 rounded-xl text-xs sm:text-sm font-bold text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] shadow-2xs transition"
              title="Open Scorekeeper"
              aria-label={`Open Scorekeeper (${players.length} players)`}
            >
              <Trophy className="w-4 h-4 text-[#B45309]" />
              <span className="hidden lg:inline">Scorekeeper</span>
              <span
                className={`${
                  timerActive ? 'hidden sm:inline-flex' : 'inline-flex'
                } items-center justify-center min-w-[18px] h-5 px-1 rounded-full text-[11px] font-extrabold bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A] tabular-nums`}
              >
                {players.length}
              </span>
            </button>
          )}

          {/* Hall of Fame Button (always on Library Home; sm+ when inside a game) */}
          <button
            type="button"
            onClick={() => setHallOfFameOpen(true)}
            className={`${
              inGame
                ? 'hidden sm:inline-flex px-2 py-1.5 rounded-lg text-xs'
                : 'inline-flex px-2 sm:px-2.5 py-1.5 sm:py-2 rounded-xl text-xs sm:text-sm'
            } items-center gap-1 sm:gap-1.5 font-bold text-[#92400E] bg-[#FFFBEB] border border-[#FDE68A] hover:bg-[#FEF3C7] shadow-2xs transition`}
            title="Open Hall of Fame & Leaderboards"
            aria-label="Open Hall of Fame"
          >
            <Award className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#B45309]" />
            <span className="hidden xl:inline">Hall of Fame</span>
            {leaderboardEntries.length > 0 && !inGame && (
              <span className="hidden sm:inline-flex items-center justify-center min-w-[18px] h-5 px-1 rounded-full text-[11px] font-extrabold bg-white text-[#92400E] border border-[#FDE68A] tabular-nums">
                {leaderboardEntries.length}
              </span>
            )}
          </button>

          {/* Party Toolkit Button */}
          <button
            type="button"
            onClick={() => openToolkit('dice')}
            className={`inline-flex items-center gap-1 sm:gap-1.5 ${
              inGame ? 'p-1.5 sm:px-2 sm:py-1.5 rounded-lg text-xs' : 'px-2 sm:px-2.5 py-1.5 sm:py-2 rounded-xl text-xs sm:text-sm'
            } font-bold text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] shadow-2xs transition`}
            title="Open Party Toolkit (Dice, First Player, Spinner, Coin)"
            aria-label="Open Party Toolkit"
          >
            <Sparkles className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#6D28D9]" />
            <span className="hidden xl:inline">Toolkit</span>
          </button>

          {/* Sound Toggle */}
          <button
            type="button"
            onClick={toggleSound}
            className={`${
              inGame ? 'p-1.5 rounded-lg' : 'p-1.5 sm:p-2 rounded-xl'
            } text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition`}
            title={soundEnabled ? 'Sound effects on (click to mute)' : 'Sound effects muted'}
            aria-label={soundEnabled ? 'Mute sound effects' : 'Unmute sound effects'}
          >
            {soundEnabled ? (
              <Volume2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#047857]" />
            ) : (
              <VolumeX className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#BE123C]" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
