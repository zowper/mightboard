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
  SlidersHorizontal,
} from 'lucide-react';
import { useParty } from '../context/PartyContext';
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
  onToggleSound?: () => void;
  onStart: () => void;
  onPause: () => void;
  onReset: () => void;
  onSelectPreset: (seconds: number) => void;
  compact?: boolean;
}

function TimerFace({
  duration,
  remaining,
  running,
  finished,
  soundEnabled,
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
  const ringRadius = compact ? 64 : 84;
  const circumference = 2 * Math.PI * ringRadius;
  const dashOffset = circumference * (1 - progress);

  const ringColor = finished
    ? '#E11D48'
    : isUrgent
      ? '#E11D48'
      : remaining <= Math.min(20, duration * 0.3)
        ? '#D97706'
        : '#2563EB';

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
      {/* Circular Progress Ring */}
      <div
        className={`relative flex items-center justify-center ${
          compact ? 'w-40 h-40' : 'w-52 h-52'
        }`}
      >
        <svg className="w-full h-full -rotate-90" viewBox={compact ? '0 0 156 156' : '0 0 200 200'}>
          <circle
            cx={compact ? 78 : 100}
            cy={compact ? 78 : 100}
            r={ringRadius}
            fill="none"
            stroke="#EDE7DC"
            strokeWidth={compact ? 10 : 12}
          />
          <circle
            cx={compact ? 78 : 100}
            cy={compact ? 78 : 100}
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
            className={`font-display font-bold tabular-nums tracking-tight ${
              compact ? 'text-4xl' : 'text-5xl'
            } ${finished || isUrgent ? 'text-[#BE123C]' : 'text-[#1F2430]'}`}
          >
            {formatTimerClock(remaining)}
          </span>
          <span className="mt-1 text-xs font-semibold uppercase tracking-wider text-[#525B6E]">
            {finished ? (
              <span className="inline-flex items-center gap-1 text-[#BE123C]">
                <BellRing className="w-3.5 h-3.5" /> Time&apos;s Up!
              </span>
            ) : running ? (
              'Running'
            ) : remaining === duration ? (
              'Ready'
            ) : (
              'Paused'
            )}
          </span>
        </div>
      </div>

      {/* Primary Controls */}
      <div className="mt-5 flex items-center gap-2.5 w-full justify-center">
        {!running ? (
          <button
            type="button"
            onClick={onStart}
            className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl font-bold text-sm text-white bg-[#1D4ED8] hover:bg-[#1E40AF] shadow-sm transition min-w-[132px]"
          >
            <Play className="w-4 h-4 fill-current" />
            {finished ? 'Restart' : remaining < duration ? 'Resume' : 'Start Timer'}
          </button>
        ) : (
          <button
            type="button"
            onClick={onPause}
            className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl font-bold text-sm text-white bg-[#B45309] hover:bg-[#92400E] shadow-sm transition min-w-[132px]"
          >
            <Pause className="w-4 h-4 fill-current" />
            Pause
          </button>
        )}

        <button
          type="button"
          onClick={onReset}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl font-semibold text-sm text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
          title="Reset timer"
        >
          <RotateCcw className="w-4 h-4" />
          Reset
        </button>

        {onToggleSound && (
          <button
            type="button"
            onClick={onToggleSound}
            className="inline-flex items-center justify-center p-2.5 rounded-xl text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
            title={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
            aria-label={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4 text-[#BE123C]" />}
          </button>
        )}
      </div>

      {/* Presets & Custom Time (collapsed by default in compact embedded mode to keep stages uncluttered) */}
      <div className="mt-4 w-full">
        {compact && (
          <button
            type="button"
            onClick={() => setPresetsOpen((prev) => !prev)}
            aria-expanded={presetsOpen}
            className="w-full px-3 py-2 rounded-xl border border-[#D8D0C2] bg-[#FAF7F2] hover:bg-[#F5EFE6] flex items-center justify-between gap-2 text-xs font-bold text-[#1F2430] transition"
          >
            <span className="inline-flex items-center gap-1.5">
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#525B6E]" />
              <span>Change Duration</span>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-white text-[#374151] border border-[#E5DFD3] tabular-nums">
                {formatTimerClock(duration)}
              </span>
            </span>
            <ChevronDown
              className={`w-4 h-4 text-[#525B6E] transition-transform duration-200 ${
                presetsOpen ? 'rotate-180' : ''
              }`}
            />
          </button>
        )}

        {presetsOpen && (
          <div className={compact ? 'mt-3' : ''}>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#525B6E] mb-2">
              Quick Presets
            </p>
            <div className="grid grid-cols-4 sm:grid-cols-7 gap-1.5">
              {TIMER_PRESETS.map((preset) => {
                const active = duration === preset.seconds;
                return (
                  <button
                    key={preset.seconds}
                    type="button"
                    onClick={() => onSelectPreset(preset.seconds)}
                    className={`py-2 px-2 rounded-lg text-xs font-bold border transition ${
                      active
                        ? 'bg-[#1F2430] text-white border-[#1F2430]'
                        : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#F5EFE6]'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>

            {/* Custom Time Input (Crisp White Inputs, Never Black) */}
            <div className="mt-4 w-full pt-4 border-t border-[#E5DFD3]">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#525B6E] mb-2">
                Custom Duration
              </p>
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1.5 flex-1">
                  <input
                    type="number"
                    min={0}
                    max={59}
                    value={customMin}
                    onChange={(e) => {
                      setCustomMin(e.target.value);
                      if (customHint) setCustomHint(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') applyCustomTime();
                    }}
                    aria-label="Custom minutes"
                    className="w-full px-3 py-2 rounded-lg border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-semibold tabular-nums focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                  />
                  <span className="text-xs font-semibold text-[#525B6E]">min</span>
                </div>
                <div className="flex items-center gap-1.5 flex-1">
                  <input
                    type="number"
                    min={0}
                    max={59}
                    value={customSec}
                    onChange={(e) => {
                      setCustomSec(e.target.value);
                      if (customHint) setCustomHint(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') applyCustomTime();
                    }}
                    aria-label="Custom seconds"
                    className="w-full px-3 py-2 rounded-lg border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-semibold tabular-nums focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                  />
                  <span className="text-xs font-semibold text-[#525B6E]">sec</span>
                </div>
                <button
                  type="button"
                  onClick={applyCustomTime}
                  className="px-4 py-2 rounded-lg font-bold text-xs text-[#1F2430] bg-[#F5EFE6] border border-[#D3C9B8] hover:bg-[#EAE1D3] transition"
                >
                  Set
                </button>
              </div>
              {customHint && (
                <p className="mt-1.5 text-xs font-semibold text-[#9F1239]">{customHint}</p>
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
    <div className="cardstock-card rounded-2xl p-4 sm:p-5">
      <div className="flex items-center justify-between mb-3">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#525B6E]">
          <TimerIcon className="w-4 h-4 text-[#2563EB]" />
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
  const {
    timerOpen,
    setTimerOpen,
    timerDuration,
    timerRemaining,
    timerRunning,
    timerFinished,
    startTimer,
    pauseTimer,
    resetTimer,
    setTimerPreset,
    soundEnabled,
    toggleSound,
  } = useParty();

  useWakeLock(timerRunning);

  useEffect(() => {
    if (!timerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setTimerOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [timerOpen, setTimerOpen]);

  if (!timerOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-[#1F2430]/35 backdrop-blur-[2px]">
      <div
        className="fixed inset-0"
        onClick={() => setTimerOpen(false)}
        aria-hidden="true"
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Party Timer"
        className="relative z-10 w-full max-w-md bg-[#FAF7F2] h-full shadow-2xl border-l border-[#E5DFD3] flex flex-col overflow-y-auto"
      >
        <div className="flex items-center justify-between px-5 py-4 bg-white border-b border-[#E5DFD3] sticky top-0 z-10">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE] flex items-center justify-center">
              <TimerIcon className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-[#1F2430] leading-tight">
                Party Timer
              </h2>
              <p className="text-xs text-[#525B6E]">Offline audio ticks &amp; game-show buzzer</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setTimerOpen(false)}
            className="p-2 rounded-lg text-[#525B6E] hover:text-[#1F2430] hover:bg-[#F5EFE6] transition"
            aria-label="Close timer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 flex-1">
          <div className="cardstock-card rounded-2xl p-5">
            <TimerFace
              duration={timerDuration}
              remaining={timerRemaining}
              running={timerRunning}
              finished={timerFinished}
              soundEnabled={soundEnabled}
              onToggleSound={toggleSound}
              onStart={startTimer}
              onPause={pauseTimer}
              onReset={() => resetTimer()}
              onSelectPreset={(sec) => setTimerPreset(sec, false)}
            />
          </div>

          <p className="mt-4 text-xs text-[#525B6E] text-center">
            You can close this drawer while the timer runs — live countdown stays visible in the top bar.
          </p>
        </div>
      </aside>
    </div>
  );
}
