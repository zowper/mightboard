import { useEffect, useRef, useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
  Timer as TimerIcon,
  BellRing,
  ChevronDown,
  Lock,
  SlidersHorizontal,
} from 'lucide-react';
import {
  usePartyRoster,
  usePartyTimerActions,
  usePartyTimerState,
} from '../context/PartyContext';
import { useModalBehavior } from '../hooks/useModalBehavior';
import { playBuzzer, playChime, playTick, unlockAudio } from '../utils/audio';
import { useWakeLock } from '../utils/ergonomics';

export const TIMER_PRESETS = [
  { label: '20s', seconds: 20 },
  { label: '30s', seconds: 30 },
  { label: '45s', seconds: 45 },
  { label: '60s', seconds: 60 },
  { label: '90s', seconds: 90 },
  { label: '2m', seconds: 120 },
  { label: '3m', seconds: 180 },
];

export function formatTimerClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

interface TimerDisplayProps {
  duration: number;
  remaining: number;
  running: boolean;
  finished: boolean;
  soundEnabled: boolean;
  isGuest?: boolean;
  onToggleSound?: () => void;
  onStart: () => void;
  onPause: () => void;
  onReset: () => void;
  onSelectPreset: (seconds: number) => void;
  compact?: boolean;
}

const DIAL_TICKS = Array.from({ length: 12 }, (_, idx) => idx * 30);

function TimerFace({
  duration,
  remaining,
  running,
  finished,
  soundEnabled,
  isGuest = false,
  onToggleSound,
  onStart,
  onPause,
  onReset,
  onSelectPreset,
  compact = false,
}: TimerDisplayProps) {
  const [customMin, setCustomMin] = useState('1');
  const [customSec, setCustomSec] = useState('00');
  const [customHint, setCustomHint] = useState<string | null>(null);
  const [presetsOpen, setPresetsOpen] = useState(!compact);

  const progress = duration > 0 ? remaining / duration : 0;
  const isUrgent = remaining > 0 && remaining <= 10;
  const center = compact ? 78 : 100;
  const ringRadius = compact ? 62 : 82;
  const circumference = 2 * Math.PI * ringRadius;
  const dashOffset = circumference * (1 - progress);

  const ringColor = finished
    ? '#E11D48'
    : isUrgent
      ? '#E11D48'
      : remaining <= Math.min(20, duration * 0.3)
        ? '#D97706'
        : '#0D9488';

  const applyCustomTime = () => {
    const m = Math.max(0, Math.min(59, parseInt(customMin || '0', 10) || 0));
    const s = Math.max(0, Math.min(59, parseInt(customSec || '0', 10) || 0));
    const total = m * 60 + s;
    if (total < 5) {
      setCustomHint('Minimum duration is 5 seconds.');
      return;
    }
    setCustomHint(null);
    onSelectPreset(total);
  };

  return (
    <div className="flex flex-col items-center">
      {/* Game-Show Stopwatch Dial */}
      <div
        className={`relative flex items-center justify-center rounded-full bg-[#FFFDF9] border-2 shadow-[0_8px_22px_-10px_rgba(34,29,26,0.22)] ${
          finished
            ? 'border-[#FDA4AF] bg-[#FFF1F2]'
            : isUrgent
              ? 'border-[#FDBA74]'
              : 'border-[#E5D9C5]'
        } ${compact ? 'w-44 h-44' : 'w-56 h-56'}`}
      >
        <svg
          className="w-full h-full -rotate-90"
          viewBox={compact ? '0 0 156 156' : '0 0 200 200'}
        >
          {/* Decorative stopwatch perimeter ticks */}
          {DIAL_TICKS.map((deg) => {
            const rad = (deg * Math.PI) / 180;
            const inner = ringRadius - (compact ? 11 : 13);
            const outer = ringRadius - (compact ? 7 : 9);
            const x1 = center + inner * Math.cos(rad);
            const y1 = center + inner * Math.sin(rad);
            const x2 = center + outer * Math.cos(rad);
            const y2 = center + outer * Math.sin(rad);
            return (
              <line
                key={deg}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke="#CEBFA7"
                strokeWidth={deg % 90 === 0 ? 2.5 : 1.5}
                strokeLinecap="round"
              />
            );
          })}

          <circle
            cx={center}
            cy={center}
            r={ringRadius}
            fill="none"
            stroke="#EFE6D5"
            strokeWidth={compact ? 10 : 12}
          />
          <circle
            cx={center}
            cy={center}
            r={ringRadius}
            fill="none"
            stroke={ringColor}
            strokeWidth={compact ? 10 : 12}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            className="transition-all duration-300 ease-linear"
          />
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span
            className={`font-display font-extrabold tabular-nums tracking-tight ${
              compact ? 'text-4xl' : 'text-5xl'
            } ${finished || isUrgent ? 'text-[#BE123C]' : 'text-[#221D1A]'}`}
          >
            {formatTimerClock(remaining)}
          </span>
          <span className="mt-1.5">
            {finished ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold uppercase tracking-wider bg-[#BE123C] text-white animate-pulse">
                <BellRing className="w-3 h-3" /> Time&apos;s Up!
              </span>
            ) : (
              <span
                className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-extrabold uppercase tracking-wider ${
                  running
                    ? isUrgent
                      ? 'bg-[#FFF1F2] text-[#9F1239] border border-[#FDA4AF]'
                      : 'bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]'
                    : 'bg-[#F5ECDC] text-[#5C5249]'
                }`}
              >
                {running ? (isUrgent ? 'Hurry!' : 'Running') : remaining === duration ? 'Ready' : 'Paused'}
              </span>
            )}
          </span>
        </div>
      </div>

      {/* Primary Game-Show Controls */}
      <div className="mt-5 flex flex-wrap items-center gap-2.5 w-full justify-center">
        {!running ? (
          <button
            type="button"
            disabled={isGuest}
            onClick={onStart}
            className="btn-tactile inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-2xl font-extrabold text-sm text-white bg-[#047857] hover:bg-[#065F46] border-2 border-[#065F46] disabled:opacity-45 disabled:cursor-not-allowed transition min-w-[138px]"
          >
            <Play className="w-4 h-4 fill-current" />
            {finished ? 'Restart' : remaining < duration ? 'Resume' : 'Start Timer'}
          </button>
        ) : (
          <button
            type="button"
            disabled={isGuest}
            onClick={onPause}
            className="btn-tactile inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-2xl font-extrabold text-sm text-white bg-[#B45309] hover:bg-[#92400E] border-2 border-[#78350F] disabled:opacity-45 disabled:cursor-not-allowed transition min-w-[138px]"
          >
            <Pause className="w-4 h-4 fill-current" />
            Pause
          </button>
        )}

        <button
          type="button"
          disabled={isGuest}
          onClick={onReset}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-2xl font-extrabold text-sm text-[#221D1A] bg-[#FFFDF9] border-2 border-[#CEBFA7] hover:bg-[#F5ECDC] disabled:opacity-45 disabled:cursor-not-allowed transition"
          title={isGuest ? 'Controlled by Host' : 'Reset timer'}
        >
          <RotateCcw className="w-4 h-4" />
          Reset
        </button>

        {onToggleSound && (
          <button
            type="button"
            onClick={onToggleSound}
            className={`inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-2xl border-2 text-xs font-extrabold transition ${
              isGuest
                ? 'bg-[#FFFDF9] text-[#5C5249] border-[#CEBFA7] hover:bg-[#F5ECDC]'
                : soundEnabled
                  ? 'bg-[#ECFDF5] text-[#065F46] border-[#6EE7B7] hover:bg-[#D1FAE5]'
                  : 'bg-[#FFF1F2] text-[#9F1239] border-[#FDA4AF] hover:bg-[#FFE4E6]'
            }`}
            title={
              isGuest
                ? soundEnabled
                  ? 'Local phone audio on (tap to turn off)'
                  : 'Local phone audio off (tap to turn on)'
                : soundEnabled
                  ? 'Mute sound effects'
                  : 'Enable sound effects'
            }
            aria-label={
              isGuest
                ? soundEnabled
                  ? 'Audio On — tap to turn off'
                  : 'Audio Off — tap to turn on'
                : soundEnabled
                  ? 'Mute sound effects'
                  : 'Enable sound effects'
            }
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            {isGuest && <span>{soundEnabled ? 'Audio On' : 'Audio Off'}</span>}
          </button>
        )}
      </div>

      {/* Presets & Custom Time (collapsed by default in compact embedded mode) */}
      <div className="mt-4 w-full">
        {compact && (
          <button
            type="button"
            onClick={() => setPresetsOpen((prev) => !prev)}
            aria-expanded={presetsOpen}
            className="w-full px-3.5 py-2 rounded-2xl border-2 border-[#DFD2BC] bg-[#FBF6EC] hover:bg-[#F5ECDC] flex items-center justify-between gap-2 text-xs font-extrabold text-[#221D1A] transition"
          >
            <span className="inline-flex items-center gap-1.5">
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#B45309]" />
              <span>Change Duration</span>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-[#FFFDF9] text-[#221D1A] border border-[#E5D9C5] tabular-nums">
                {formatTimerClock(duration)}
              </span>
            </span>
            <ChevronDown
              className={`w-4 h-4 text-[#5C5249] transition-transform duration-200 ${
                presetsOpen ? 'rotate-180' : ''
              }`}
            />
          </button>
        )}

        {presetsOpen && (
          <div className={compact ? 'mt-3' : ''}>
            <p className="text-xs font-extrabold uppercase tracking-wider text-[#5C5249] mb-2">
              Quick Presets
            </p>
            <div className="grid grid-cols-4 sm:grid-cols-7 gap-1.5">
              {TIMER_PRESETS.map((preset) => {
                const active = duration === preset.seconds;
                return (
                  <button
                    key={preset.seconds}
                    type="button"
                    disabled={isGuest}
                    onClick={() => onSelectPreset(preset.seconds)}
                    className={`py-2 px-2 rounded-xl text-xs font-extrabold border-2 disabled:opacity-45 disabled:cursor-not-allowed transition ${
                      active
                        ? 'bg-[#1D4ED8] text-white border-[#1E3A8A] shadow-[0_2px_0_#1E3A8A]'
                        : 'bg-[#FFFDF9] text-[#221D1A] border-[#DFD2BC] hover:bg-[#F5ECDC]'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>

            {/* Custom Time Input (Warm Ivory Inputs — Never Black!) */}
            <div className="mt-4 w-full pt-4 border-t-2 border-dashed border-[#E5D9C5]">
              <p className="text-xs font-extrabold uppercase tracking-wider text-[#5C5249] mb-2">
                Custom Duration
              </p>
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1.5 flex-1">
                  <input
                    type="number"
                    min={0}
                    max={59}
                    disabled={isGuest}
                    value={customMin}
                    onChange={(e) => {
                      setCustomMin(e.target.value);
                      if (customHint) setCustomHint(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') applyCustomTime();
                    }}
                    aria-label="Custom minutes"
                    className="w-full px-3 py-2 rounded-xl border-2 border-[#CEBFA7] bg-[#FFFDF9] text-[#221D1A] text-sm font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-[#1D4ED8] focus:border-[#1D4ED8] disabled:opacity-55"
                  />
                  <span className="text-xs font-bold text-[#5C5249]">min</span>
                </div>
                <div className="flex items-center gap-1.5 flex-1">
                  <input
                    type="number"
                    min={0}
                    max={59}
                    disabled={isGuest}
                    value={customSec}
                    onChange={(e) => {
                      setCustomSec(e.target.value);
                      if (customHint) setCustomHint(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') applyCustomTime();
                    }}
                    aria-label="Custom seconds"
                    className="w-full px-3 py-2 rounded-xl border-2 border-[#CEBFA7] bg-[#FFFDF9] text-[#221D1A] text-sm font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-[#1D4ED8] focus:border-[#1D4ED8] disabled:opacity-55"
                  />
                  <span className="text-xs font-bold text-[#5C5249]">sec</span>
                </div>
                <button
                  type="button"
                  disabled={isGuest}
                  onClick={applyCustomTime}
                  className="px-4 py-2 rounded-xl font-extrabold text-xs text-white bg-[#B45309] hover:bg-[#92400E] border-2 border-[#78350F] disabled:opacity-45 disabled:cursor-not-allowed transition"
                >
                  Set
                </button>
              </div>
              {customHint && (
                <p className="mt-1.5 text-xs font-bold text-[#9F1239]">{customHint}</p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Standalone embeddable TimerWidget for individual game companions.
 */
export function TimerWidget({
  initialSeconds = 60,
  soundEnabled = true,
  compact = true,
  label = 'Round Timer',
}: {
  initialSeconds?: number;
  soundEnabled?: boolean;
  compact?: boolean;
  label?: string;
}) {
  const [duration, setDuration] = useState(initialSeconds);
  const [remaining, setRemaining] = useState(initialSeconds);
  const [running, setRunning] = useState(false);
  const [finished, setFinished] = useState(false);
  const [endAtMs, setEndAtMs] = useState<number | null>(null);

  const soundRef = useRef(soundEnabled);
  soundRef.current = soundEnabled;
  const lastRemainingRef = useRef(initialSeconds);

  useWakeLock(running);

  useEffect(() => {
    if (!running || !endAtMs) return;

    const tick = () => {
      const secsLeft = Math.max(0, Math.ceil((endAtMs - Date.now()) / 1000));
      if (secsLeft <= 0) {
        setRemaining(0);
        setRunning(false);
        setFinished(true);
        setEndAtMs(null);
        if (lastRemainingRef.current > 0) {
          lastRemainingRef.current = 0;
          playBuzzer(soundRef.current);
        }
        return;
      }
      if (secsLeft !== lastRemainingRef.current) {
        lastRemainingRef.current = secsLeft;
        setRemaining(secsLeft);
        if (secsLeft <= 5) playTick(true, soundRef.current);
        else if (secsLeft <= 10) playTick(false, soundRef.current);
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') tick();
    };

    tick();
    const id = window.setInterval(tick, 250);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [running, endAtMs]);

  return (
    <div className="cardstock-card rounded-3xl p-4 sm:p-5">
      <div className="flex items-center justify-between mb-3">
        <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#5C5249]">
          <TimerIcon className="w-4 h-4 text-[#BE123C]" />
          {label}
        </span>
      </div>
      <TimerFace
        duration={duration}
        remaining={remaining}
        running={running}
        finished={finished}
        soundEnabled={soundEnabled}
        compact={compact}
        onStart={() => {
          unlockAudio();
          const secs = remaining <= 0 ? duration : remaining;
          lastRemainingRef.current = secs;
          setFinished(false);
          setRemaining(secs);
          setEndAtMs(Date.now() + secs * 1000);
          setRunning(true);
          playChime(soundRef.current);
        }}
        onPause={() => {
          if (endAtMs !== null) {
            const exact = Math.max(0, Math.ceil((endAtMs - Date.now()) / 1000));
            lastRemainingRef.current = exact;
            setRemaining(exact);
          }
          setRunning(false);
          setEndAtMs(null);
        }}
        onReset={() => {
          lastRemainingRef.current = duration;
          setRunning(false);
          setFinished(false);
          setEndAtMs(null);
          setRemaining(duration);
        }}
        onSelectPreset={(sec) => {
          const clamped = Math.max(5, Math.min(3600, Math.round(sec)));
          lastRemainingRef.current = clamped;
          setRunning(false);
          setFinished(false);
          setEndAtMs(null);
          setDuration(clamped);
          setRemaining(clamped);
        }}
      />
    </div>
  );
}

/**
 * Global slide-over Party Timer Drawer synced with PartyContext.
 * Keeps ticking in the Top Navigation bar even when closed.
 */
export function TimerDrawer() {
  const { isGuestControlled, soundEnabled, toggleSound } = usePartyRoster();
  const {
    timerOpen,
    setTimerOpen,
    startTimer,
    pauseTimer,
    resetTimer,
    setTimerPreset,
  } = usePartyTimerActions();
  const { timerDuration, timerRemaining, timerRunning, timerFinished } =
    usePartyTimerState();

  const drawerRef = useRef<HTMLElement | null>(null);

  useModalBehavior({
    open: timerOpen,
    onClose: () => setTimerOpen(false),
    containerRef: drawerRef,
  });

  if (!timerOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-[#221D1A]/40 backdrop-blur-[3px]">
      <div
        className="fixed inset-0"
        onClick={() => setTimerOpen(false)}
        aria-hidden="true"
      />
      <aside
        ref={drawerRef}
        role="dialog"
        aria-modal="true"
        aria-label="Party Timer"
        className="relative z-10 w-full max-w-md bg-[#FBF6EC] paper-canvas h-full shadow-2xl border-l-2 border-[#DFD2BC] flex flex-col overflow-y-auto pb-[env(safe-area-inset-bottom)]"
      >
        {/* Festive game-show accent stripe */}
        <div
          className="h-1.5 w-full shrink-0"
          style={{
            background:
              'linear-gradient(90deg, #0D9488 0%, #D97706 50%, #E11D48 100%)',
          }}
          aria-hidden="true"
        />

        <div className="flex items-center justify-between px-5 py-4 bg-[#FFFDF9] border-b-2 border-[#E5D9C5] sticky top-0 z-10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#FFF1F2] text-[#BE123C] border-2 border-[#FDA4AF] flex items-center justify-center -rotate-2 shadow-2xs">
              <TimerIcon className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#221D1A] leading-tight">
                Party Timer
              </h2>
              <p className="font-hand text-sm font-bold text-[#6E5C49]">
                Offline ticks &amp; dramatic game-show buzzer
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setTimerOpen(false)}
            className="p-2 rounded-xl text-[#5C5249] hover:text-[#221D1A] hover:bg-[#F5ECDC] transition"
            aria-label="Close timer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {isGuestControlled && (
          <div className="px-5 py-2.5 bg-[#F5ECDC] border-b border-[#DFD2BC] flex items-center justify-between gap-2 text-xs font-extrabold text-[#5C5249]">
            <span className="inline-flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 shrink-0" />
              <span>Controlled by Host</span>
            </span>
            <span className="text-[11px] font-semibold">Audio toggle stays local</span>
          </div>
        )}

        <div className="p-5 flex-1">
          <div className="cardstock-card rounded-3xl p-5">
            <TimerFace
              duration={timerDuration}
              remaining={timerRemaining}
              running={timerRunning}
              finished={timerFinished}
              soundEnabled={soundEnabled}
              isGuest={isGuestControlled}
              onToggleSound={toggleSound}
              onStart={startTimer}
              onPause={pauseTimer}
              onReset={() => resetTimer()}
              onSelectPreset={(sec) => setTimerPreset(sec, false)}
            />
          </div>

          <p className="mt-4 font-hand text-sm font-bold text-[#6E5C49] text-center">
            Close this drawer anytime — the live countdown keeps ticking in the top bar!
          </p>
        </div>
      </aside>
    </div>
  );
}
