import { Trophy, Timer, Sparkles, Volume2, VolumeX, Award, Radio } from 'lucide-react';
import {
  usePartyRoster,
  usePartyTimerActions,
  usePartyTimerState,
} from '../context/PartyContext';
import { useLeaderboard } from '../context/LeaderboardContext';
import { useRoom } from '../context/RoomContext';
import { formatTimerClock } from './TimerWidget';

interface TopNavProps {
  onGoHome: () => void;
  activeGameTitle?: string;
}

export function TopNav({ onGoHome, activeGameTitle }: TopNavProps) {
  // Inside a game, GameWorkspace renders the single sticky in-game header
  if (activeGameTitle) return null;
  return <HomeTopNav onGoHome={onGoHome} />;
}

function NavTimerButton() {
  const { setTimerOpen } = usePartyTimerActions();
  const { timerRunning, timerRemaining, timerDuration, timerFinished } =
    usePartyTimerState();

  const timerActive =
    timerRunning || timerFinished || timerRemaining < timerDuration;

  return (
    <button
      type="button"
      onClick={() => setTimerOpen(true)}
      className={`inline-flex items-center justify-center gap-1 sm:gap-1.5 min-w-[36px] min-h-[36px] px-2 sm:px-3 py-1.5 sm:py-2 rounded-xl text-xs sm:text-sm font-bold border-2 shadow-[0_2px_0_rgba(34,29,26,0.12)] transition hover:-translate-y-0.5 active:translate-y-0 ${
        timerFinished
          ? 'bg-[#BE123C] text-white border-[#881337] animate-pulse'
          : timerRunning
            ? 'bg-[#1D4ED8] text-white border-[#1E3A8A]'
            : 'bg-[#FFFDF9] text-[#221D1A] border-[#D8CBB6] hover:bg-[#F5ECDC]'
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
        className={`w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 ${
          timerRunning || timerFinished ? 'text-white' : 'text-[#BE123C]'
        }`}
      />
      {timerActive ? (
        <span className="tabular-nums font-extrabold text-[11px] sm:text-xs">
          {timerFinished ? '0:00' : formatTimerClock(timerRemaining)}
        </span>
      ) : (
        <span className="hidden lg:inline">Timer</span>
      )}
    </button>
  );
}

function HomeTopNav({ onGoHome }: { onGoHome: () => void }) {
  const {
    players,
    isGuestControlled,
    setScorekeeperOpen,
    openToolkit,
    soundEnabled,
    toggleSound,
  } = usePartyRoster();
  const { entries: leaderboardEntries, setHallOfFameOpen } = useLeaderboard();
  const {
    mode: roomMode,
    roomCode,
    members: roomMembers,
    setRoomModalOpen,
  } = useRoom();

  const isGuest = isGuestControlled || roomMode === 'guest';

  return (
    <header className="sticky top-0 z-30 bg-[#FBF6EC]/95 backdrop-blur-md border-b-2 border-[#E5D9C5] shadow-[0_4px_16px_-10px_rgba(34,29,26,0.16)]">
      {/* Playful dry-erase marker rainbow trim along the very top */}
      <div
        className="h-1 w-full"
        style={{
          background:
            'linear-gradient(90deg, #047857 0%, #D97706 24%, #E11D48 50%, #2563EB 76%, #7C3AED 100%)',
        }}
        aria-hidden="true"
      />

      <div className="max-w-7xl mx-auto px-2.5 sm:px-6 lg:px-8 flex items-center justify-between gap-1.5 sm:gap-2 h-14 sm:h-16">
        {/* Brand Mark */}
        <button
          type="button"
          onClick={onGoHome}
          aria-label="Mightboard Games Home"
          className="flex items-center gap-2 sm:gap-2.5 text-left group rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B45309] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FBF6EC] min-w-0 min-h-[36px]"
        >
          <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-[#FFFDF9] border-2 border-[#221D1A] shadow-[0_2px_0_#221D1A] flex items-center justify-center overflow-hidden shrink-0 group-hover:-rotate-3 group-hover:scale-[1.04] transition-transform">
            <img
              src="./icon.svg"
              alt=""
              aria-hidden="true"
              className="w-full h-full object-cover"
            />
          </div>

          <div className="min-w-0">
            <div className="font-display font-extrabold text-sm sm:text-xl text-[#221D1A] leading-tight tracking-tight truncate">
              <span className="sm:hidden">Mightboard</span>
              <span className="hidden sm:inline">Mightboard Games</span>
            </div>
            <div className="flex items-center gap-1.5 leading-none mt-0.5">
              <span className="font-hand text-[11px] sm:text-sm font-bold text-[#9A3412] truncate">
                <span className="sm:hidden">Game Box</span>
                <span className="hidden sm:inline">Melinda&apos;s Tabletop Box</span>
              </span>
            </div>
          </div>
        </button>

        {/* Quick Party Utility Controls */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          {/* Live Multi-Phone Table Button */}
          <button
            type="button"
            onClick={() => setRoomModalOpen(true)}
            className={`relative inline-flex items-center justify-center gap-1 sm:gap-1.5 min-w-[36px] min-h-[36px] px-2 sm:px-3 py-1.5 sm:py-2 rounded-xl text-xs sm:text-sm font-bold border-2 shadow-[0_2px_0_rgba(34,29,26,0.12)] transition hover:-translate-y-0.5 active:translate-y-0 ${
              roomMode === 'host'
                ? 'bg-[#1D4ED8] text-white border-[#1E3A8A] hover:bg-[#1E40AF]'
                : roomMode === 'guest'
                  ? 'bg-[#047857] text-white border-[#065F46] hover:bg-[#065F46]'
                  : 'bg-[#EFF6FF] text-[#1E3A8A] border-[#93C5FD] hover:bg-[#DBEAFE]'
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
              className={`w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 ${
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
              <span className="hidden sm:inline">Live Table</span>
            )}
          </button>

          {/* Active Timer Pill / Timer Button (1 Hz isolated leaf) */}
          <NavTimerButton />

          {/* Scoreboard Button */}
          <button
            type="button"
            onClick={() => setScorekeeperOpen(true)}
            className="inline-flex items-center justify-center gap-1 sm:gap-1.5 min-w-[36px] min-h-[36px] px-2 sm:px-3 py-1.5 sm:py-2 rounded-xl text-xs sm:text-sm font-bold text-[#78350F] bg-[#FFFBEB] border-2 border-[#FCD34D] hover:bg-[#FEF3C7] shadow-[0_2px_0_rgba(180,83,9,0.18)] transition hover:-translate-y-0.5 active:translate-y-0"
            title="Open Scoreboard"
            aria-label={`Open Scoreboard (${players.length} players)`}
          >
            <Trophy className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#B45309] shrink-0" />
            <span className="hidden lg:inline">Scoreboard</span>
            <span className="hidden sm:inline-flex items-center justify-center min-w-[18px] h-5 px-1 rounded-full text-[11px] font-extrabold bg-[#FFFDF9] text-[#78350F] border border-[#F59E0B] tabular-nums">
              {players.length}
            </span>
          </button>

          {/* Hall of Fame Button */}
          <button
            type="button"
            onClick={() => setHallOfFameOpen(true)}
            className="inline-flex items-center justify-center gap-1 sm:gap-1.5 min-w-[36px] min-h-[36px] px-2 sm:px-3 py-1.5 sm:py-2 rounded-xl text-xs sm:text-sm font-bold text-[#881337] bg-[#FFF1F2] border-2 border-[#FDA4AF] hover:bg-[#FFE4E6] shadow-[0_2px_0_rgba(190,18,60,0.14)] transition hover:-translate-y-0.5 active:translate-y-0"
            title="Open Hall of Fame & Leaderboards"
            aria-label="Open Hall of Fame"
          >
            <Award className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#BE123C] shrink-0" />
            <span className="hidden xl:inline">Hall of Fame</span>
            {leaderboardEntries.length > 0 && (
              <span className="hidden sm:inline-flex items-center justify-center min-w-[18px] h-5 px-1 rounded-full text-[11px] font-extrabold bg-[#FFFDF9] text-[#881337] border border-[#FDA4AF] tabular-nums">
                {leaderboardEntries.length}
              </span>
            )}
          </button>

          {/* Party Toolkit Button */}
          <button
            type="button"
            onClick={() => openToolkit('dice')}
            className="inline-flex items-center justify-center gap-1 sm:gap-1.5 min-w-[36px] min-h-[36px] px-2 sm:px-3 py-1.5 sm:py-2 rounded-xl text-xs sm:text-sm font-bold text-[#5B21B6] bg-[#F5F3FF] border-2 border-[#C4B5FD] hover:bg-[#EDE9FE] shadow-[0_2px_0_rgba(109,40,217,0.14)] transition hover:-translate-y-0.5 active:translate-y-0"
            title="Open Party Toolkit (Dice, First Player, Spinner, Coin)"
            aria-label="Open Party Toolkit"
          >
            <Sparkles className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#6D28D9] shrink-0" />
            <span className="hidden xl:inline">Toolkit</span>
          </button>

          {/* Sound Toggle (Calm neutral Guest audio pill when Guest) */}
          {isGuest ? (
            <button
              type="button"
              onClick={toggleSound}
              className="inline-flex items-center justify-center gap-1 sm:gap-1.5 min-w-[36px] min-h-[36px] px-2 sm:px-2.5 py-1.5 sm:py-2 rounded-xl text-xs font-extrabold bg-[#FFFDF9] text-[#5C5249] border-2 border-[#CEBFA7] hover:bg-[#F5ECDC] shadow-[0_2px_0_rgba(34,29,26,0.08)] transition hover:-translate-y-0.5 active:translate-y-0"
              title={
                soundEnabled
                  ? 'Phone audio on (tap to turn off)'
                  : 'Phone audio off (tap to turn on)'
              }
              aria-label={soundEnabled ? 'Audio On — tap to turn off' : 'Audio Off — tap to turn on'}
            >
              {soundEnabled ? (
                <Volume2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              ) : (
                <VolumeX className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              )}
              <span className="hidden md:inline whitespace-nowrap">
                {soundEnabled ? 'Audio On' : 'Audio Off'}
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={toggleSound}
              className={`inline-flex items-center justify-center min-w-[36px] min-h-[36px] p-1.5 sm:p-2 rounded-xl border-2 shadow-[0_2px_0_rgba(34,29,26,0.10)] transition hover:-translate-y-0.5 active:translate-y-0 ${
                soundEnabled
                  ? 'bg-[#ECFDF5] text-[#065F46] border-[#6EE7B7] hover:bg-[#D1FAE5]'
                  : 'bg-[#FFF1F2] text-[#9F1239] border-[#FDA4AF] hover:bg-[#FFE4E6]'
              }`}
              title={soundEnabled ? 'Sound effects on (click to mute)' : 'Sound effects muted'}
              aria-label={soundEnabled ? 'Mute sound effects' : 'Unmute sound effects'}
            >
              {soundEnabled ? (
                <Volume2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              ) : (
                <VolumeX className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              )}
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
