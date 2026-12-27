import { useState } from 'react';
import { Eye, RefreshCw, Sparkles } from 'lucide-react';
import type { GameCompanionProps } from '../../types/game';
import { PrivacyCurtain } from '../../components/PrivacyCurtain';
import { playChime, playClick } from '../../utils/audio';

const SPECTRUMS: [string, string][] = [
  ['Cold', 'Hot'],
  ['Underrated', 'Overrated'],
  ['Rough', 'Smooth'],
  ['Bad Pizza Topping', 'Elite Pizza Topping'],
  ['Guilty Pleasure', 'Openly Loved'],
  ['Harmless', 'Dangerous'],
  ['Boring Hobby', 'Thrilling Hobby'],
  ['Tastes Awful', 'Tastes Amazing'],
];

function scoreDial(guess: number, target: number): { points: number; label: string } {
  const diff = Math.abs(guess - target);
  if (diff <= 5) return { points: 4, label: 'Bullseye! +4 Points' };
  if (diff <= 13) return { points: 3, label: 'Close! +3 Points' };
  if (diff <= 21) return { points: 2, label: 'On the Edge! +2 Points' };
  return { points: 0, label: 'Missed the Zone (0 pts)' };
}

export function DemoWavelength({ soundEnabled }: GameCompanionProps) {
  const [round, setRound] = useState(1);
  const [spectrumIdx, setSpectrumIdx] = useState(0);
  const [target, setTarget] = useState(() => Math.floor(Math.random() * 76) + 12);
  const [guess, setGuess] = useState(50);
  const [revealed, setRevealed] = useState(false);

  const [leftLabel, rightLabel] = SPECTRUMS[spectrumIdx % SPECTRUMS.length];
  const result = scoreDial(guess, target);

  const nextRound = () => {
    setRound((r) => r + 1);
    setSpectrumIdx((i) => (i + 1) % SPECTRUMS.length);
    setTarget(Math.floor(Math.random() * 76) + 12);
    setGuess(50);
    setRevealed(false);
    playClick(soundEnabled);
  };

  const revealTarget = () => {
    setRevealed(true);
    playChime(soundEnabled);
  };

  return (
    <div className="space-y-5">
      {/* Spectrum Card Header */}
      <div className="cardstock-card rounded-2xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <span className="px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#FFF1F2] text-[#9F1239] border border-[#FECDD3]">
            Round {round} • Spectrum Card
          </span>
          <button
            type="button"
            onClick={nextRound}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold bg-white border border-[#D3C9B8] text-[#1F2430] hover:bg-[#F5EFE6] transition"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            New Spectrum
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 mb-5">
          <div className="rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] p-4 text-center min-w-0">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#1E40AF]">
              Left Pole (0)
            </span>
            <div className="font-display text-lg sm:text-2xl font-extrabold text-[#1F2430] mt-0.5 leading-tight break-words">
              {leftLabel}
            </div>
          </div>
          <div className="rounded-xl bg-[#FFF1F2] border border-[#FECDD3] p-4 text-center min-w-0">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#9F1239]">
              Right Pole (100)
            </span>
            <div className="font-display text-lg sm:text-2xl font-extrabold text-[#1F2430] mt-0.5 leading-tight break-words">
              {rightLabel}
            </div>
          </div>
        </div>

        {/* Interactive Team Guessing Bar */}
        <div className="rounded-2xl bg-[#FAF7F2] border border-[#E5DFD3] p-5">
          <div className="flex items-center justify-between text-xs font-bold text-[#525B6E] mb-2">
            <span>{leftLabel}</span>
            <span className="text-[#1F2430] tabular-nums">Team Dial: {guess}%</span>
            <span>{rightLabel}</span>
          </div>

          <div className="relative h-12 rounded-xl bg-white border-2 border-[#D3C9B8] overflow-hidden mb-3">
            {revealed && (
              <>
                <div
                  className="absolute top-0 bottom-0 bg-[#FDE68A]/70"
                  style={{ left: `${Math.max(0, target - 21)}%`, width: '42%' }}
                />
                <div
                  className="absolute top-0 bottom-0 bg-[#F59E0B]/70"
                  style={{ left: `${Math.max(0, target - 13)}%`, width: '26%' }}
                />
                <div
                  className="absolute top-0 bottom-0 bg-[#E11D48]"
                  style={{ left: `${Math.max(0, target - 5)}%`, width: '10%' }}
                />
              </>
            )}

            {/* Team Needle */}
            <div
              className="absolute top-0 bottom-0 w-1.5 bg-[#1F2430] -ml-[3px] shadow-md transition-all"
              style={{ left: `${guess}%` }}
            />
          </div>

          <input
            type="range"
            min={0}
            max={100}
            value={guess}
            disabled={revealed}
            onChange={(e) => setGuess(Number(e.target.value))}
            aria-label="Team spectrum guess"
            className="w-full accent-[#1D4ED8] cursor-pointer"
          />

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            {revealed ? (
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-sm font-extrabold text-[#065F46]">
                <Sparkles className="w-4 h-4" />
                {result.label} (Target was {target}%)
              </div>
            ) : (
              <p className="text-xs text-[#525B6E]">
                Lock in the team dial, let rivals call Left/Right, then reveal!
              </p>
            )}

            {!revealed ? (
              <button
                type="button"
                onClick={revealTarget}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm text-white bg-[#BE123C] hover:bg-[#9F1239] shadow-sm transition"
              >
                <Eye className="w-4 h-4" />
                Reveal Bullseye
              </button>
            ) : (
              <button
                type="button"
                onClick={nextRound}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm text-white bg-[#1D4ED8] hover:bg-[#1E40AF] shadow-sm transition"
              >
                <RefreshCw className="w-4 h-4" />
                Next Round
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Pass-the-Phone Privacy Curtain for Broadcaster */}
      {!revealed && (
        <PrivacyCurtain
          mode="hold"
          markerColorId="coral"
          title="Broadcaster Secret Target"
          subtitle="Pass the phone to the Broadcaster. Hold the button below to peek at the secret bullseye position."
          revealLabel="Hold to Peek at Target"
          resetKey={round}
        >
          <div className="text-center">
            <p className="text-xs font-bold uppercase tracking-wider text-[#525B6E] mb-3">
              Bullseye Position: <span className="text-[#BE123C]">{target}%</span> ({leftLabel} ↔{' '}
              {rightLabel})
            </p>
            <div className="relative h-12 rounded-xl bg-[#FAF7F2] border-2 border-[#D3C9B8] overflow-hidden">
              <div
                className="absolute top-0 bottom-0 bg-[#FDE68A]/75"
                style={{ left: `${Math.max(0, target - 21)}%`, width: '42%' }}
              />
              <div
                className="absolute top-0 bottom-0 bg-[#F59E0B]/80"
                style={{ left: `${Math.max(0, target - 13)}%`, width: '26%' }}
              />
              <div
                className="absolute top-0 bottom-0 bg-[#E11D48]"
                style={{ left: `${Math.max(0, target - 5)}%`, width: '10%' }}
              />
            </div>
          </div>
        </PrivacyCurtain>
      )}
    </div>
  );
}
