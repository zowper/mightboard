import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, Hand, ShieldAlert, ArrowRight, Sparkles } from 'lucide-react';
import type { MarkerColorId } from '../types/game';
import { getMarkerColor } from '../utils/colors';

export interface PrivacyCurtainProps {
  /** 'hold' = press & hold to peek (instant hide on release); 'tap' = tap to reveal, tap again to hide */
  mode?: 'hold' | 'tap';
  /** Optional name of the player who should hold the phone right now */
  playerName?: string;
  /** Optional marker color matching that player's physical marker */
  markerColorId?: MarkerColorId;
  /** Heading shown while curtain is locked */
  title?: string;
  /** Subtitle instruction while locked */
  subtitle?: string;
  /** Label on the reveal button */
  revealLabel?: string;
  /** Optional label for the 'done / pass phone' button shown in tap mode */
  doneLabel?: string;
  /** Fired when user finishes viewing and hides/passes */
  onDone?: () => void;
  /** Reset key — changing this value automatically re-locks the curtain */
  resetKey?: string | number;
  /** Secret content rendered ONLY while revealed */
  children: React.ReactNode;
}

const VELVET_DIAMOND_PATTERN =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='44' height='44' viewBox='0 0 44 44'%3E%3Cg fill='none' stroke='%23FFFFFF' stroke-opacity='0.14' stroke-width='1'%3E%3Cpath d='M22 2L42 22L22 42L2 22Z'/%3E%3Ccircle cx='22' cy='22' r='4'/%3E%3C/g%3E%3Ccircle cx='22' cy='22' r='1.4' fill='%23FFFFFF' fill-opacity='0.2'/%3E%3C/svg%3E\")";

/**
 * Reusable Pass-the-Phone Privacy Curtain for hidden-role, secret-word,
 * and secret-number party games. Prevents accidental peeks while handing a phone around.
 */
export function PrivacyCurtain({
  mode = 'hold',
  playerName,
  markerColorId = 'plum',
  title = 'Pass the Phone Privately',
  subtitle = 'Make sure nobody else is peeking at the screen.',
  revealLabel,
  doneLabel = 'Hide & Pass Phone',
  onDone,
  resetKey,
  children,
}: PrivacyCurtainProps) {
  const [revealed, setRevealed] = useState(false);
  const color = getMarkerColor(markerColorId);

  useEffect(() => {
    setRevealed(false);
  }, [resetKey]);

  // In 'hold' mode, releasing anywhere on screen (or switching tabs / releasing key) MUST lock immediately
  useEffect(() => {
    if (!revealed || mode !== 'hold') return;
    const lock = () => setRevealed(false);
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'Enter' || e.key === 'Escape') {
        setRevealed(false);
      }
    };
    const onVisibility = () => {
      if (document.visibilityState !== 'visible') setRevealed(false);
    };
    window.addEventListener('pointerup', lock, true);
    window.addEventListener('pointercancel', lock, true);
    window.addEventListener('mouseup', lock, true);
    window.addEventListener('touchend', lock, true);
    window.addEventListener('touchcancel', lock, true);
    window.addEventListener('blur', lock);
    window.addEventListener('keyup', onKeyUp, true);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pointerup', lock, true);
      window.removeEventListener('pointercancel', lock, true);
      window.removeEventListener('mouseup', lock, true);
      window.removeEventListener('touchend', lock, true);
      window.removeEventListener('touchcancel', lock, true);
      window.removeEventListener('blur', lock);
      window.removeEventListener('keyup', onKeyUp, true);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [revealed, mode]);

  const defaultRevealLabel =
    mode === 'hold'
      ? playerName
        ? `Hold to Peek (${playerName})`
        : 'Press & Hold to Peek'
      : playerName
        ? `Tap to Reveal for ${playerName}`
        : 'Tap to Reveal Secret';

  const handleHoldStart = (e: React.PointerEvent) => {
    e.preventDefault();
    setRevealed(true);
  };

  const handleHoldKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      setRevealed(true);
    }
  };

  const handleHoldEnd = () => {
    setRevealed(false);
  };

  const handleHideAndDone = () => {
    setRevealed(false);
    onDone?.();
  };

  return (
    <div
      className="rounded-3xl overflow-hidden border-2 shadow-[0_5px_0_rgba(34,29,26,0.08),0_14px_28px_-12px_rgba(34,29,26,0.16)]"
      style={{
        backgroundColor: 'var(--game-surface, #FFFDF9)',
        borderColor: 'var(--game-border, #E5D9C5)',
      }}
    >
      {/* Top Marker Accent Strip */}
      <div className="h-2 w-full" style={{ backgroundColor: color.hex }} />

      <div className="p-4 sm:p-5">
        {/* Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <span
              className="stamp-badge px-2.5 py-0.5 text-[11px]"
              style={{
                backgroundColor: color.softBg,
                color: color.softText,
                borderColor: color.borderHex,
              }}
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              {playerName ? `${playerName}'s Eyes Only` : 'Secret Eyes Only'}
            </span>
          </div>
          <span className="font-marker text-xs sm:text-sm text-[#5C5249]">
            {mode === 'hold' ? 'Release anytime to hide' : 'Tap Hide before passing'}
          </span>
        </div>

        {/* Secret Stage */}
        {!revealed ? (
          <div
            className="relative overflow-hidden rounded-2xl p-2 shadow-inner"
            style={{
              backgroundImage:
                'var(--game-gradient, linear-gradient(135deg, #4C1D95 0%, #312E81 100%))',
            }}
          >
            {/* Velvet playing-card diamond pattern overlay */}
            <div
              className="pointer-events-none absolute inset-0"
              style={{ backgroundImage: VELVET_DIAMOND_PATTERN, backgroundSize: '44px 44px' }}
              aria-hidden="true"
            />
            <div className="pointer-events-none absolute inset-0 riso-grain" aria-hidden="true" />

            {/* Inner ornate card-back border */}
            <div className="relative rounded-xl border-2 border-dashed border-white/35 bg-black/15 px-4 py-7 sm:py-8 text-center">
              {/* Decorative corner pips */}
              <span
                className="pointer-events-none absolute top-2.5 left-3 text-white/45 text-xs select-none"
                aria-hidden="true"
              >
                ✦
              </span>
              <span
                className="pointer-events-none absolute top-2.5 right-3 text-white/45 text-xs select-none"
                aria-hidden="true"
              >
                ✦
              </span>
              <span
                className="pointer-events-none absolute bottom-2.5 left-3 text-white/45 text-xs select-none"
                aria-hidden="true"
              >
                ✦
              </span>
              <span
                className="pointer-events-none absolute bottom-2.5 right-3 text-white/45 text-xs select-none"
                aria-hidden="true"
              >
                ✦
              </span>

              {/* Wax-seal / Secret Shield Medallion */}
              <div
                className="mx-auto mb-3 w-13 h-13 rounded-2xl flex items-center justify-center border-2 border-white/70 shadow-md"
                style={{
                  backgroundColor: color.buttonBg,
                  color: '#FFFFFF',
                }}
              >
                <EyeOff className="w-6 h-6" />
              </div>

              <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/15 border border-white/25 text-[11px] font-extrabold uppercase tracking-wider text-white mb-2">
                <Sparkles className="w-3 h-3" />
                <span>Secret Pass-the-Phone</span>
              </div>

              <h3 className="font-display text-xl sm:text-2xl font-extrabold text-white drop-shadow-xs mb-1">
                {title}
              </h3>
              <p className="text-xs sm:text-sm text-white/90 font-medium max-w-md mx-auto mb-5 leading-snug">
                {subtitle}
              </p>

              {mode === 'hold' ? (
                <button
                  type="button"
                  onPointerDown={handleHoldStart}
                  onPointerUp={handleHoldEnd}
                  onPointerCancel={handleHoldEnd}
                  onKeyDown={handleHoldKeyDown}
                  onContextMenu={(e) => e.preventDefault()}
                  className="w-full sm:w-auto select-none touch-none inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-xl font-extrabold text-base border-2 border-white/85 btn-tactile focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2"
                  style={{
                    backgroundColor: 'var(--game-accent, #FBBF24)',
                    color: 'var(--game-accent-text, #221D1A)',
                  }}
                >
                  <Hand className="w-5 h-5" />
                  {revealLabel || defaultRevealLabel}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setRevealed(true)}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-xl font-extrabold text-base border-2 border-white/85 btn-tactile focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2"
                  style={{
                    backgroundColor: 'var(--game-accent, #FBBF24)',
                    color: 'var(--game-accent-text, #221D1A)',
                  }}
                >
                  <Eye className="w-5 h-5" />
                  {revealLabel || defaultRevealLabel}
                </button>
              )}
            </div>
          </div>
        ) : (
          <div
            className="rounded-2xl border-2 bg-[#FFFDF9] p-4 sm:p-5 transition-all select-none shadow-sm animate-pop-in"
            style={{ borderColor: color.hex }}
            onPointerUp={mode === 'hold' ? handleHoldEnd : undefined}
            onPointerLeave={mode === 'hold' ? handleHoldEnd : undefined}
          >
            <div className="min-h-[100px] flex flex-col justify-center">{children}</div>

            <div className="mt-4 pt-3.5 border-t border-[#E5D9C5] flex flex-wrap items-center justify-between gap-3">
              {mode === 'hold' ? (
                <>
                  <p className="text-xs font-bold text-[#5C5249] flex items-center gap-1.5">
                    <Hand className="w-4 h-4 text-[#B45309]" />
                    Keep holding to view — release to lock screen instantly.
                  </p>
                  <button
                    type="button"
                    onClick={handleHoldEnd}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-extrabold bg-[#F5ECDC] text-[#221D1A] border border-[#CEBFA7] hover:bg-[#EAE0CE] transition"
                  >
                    <EyeOff className="w-3.5 h-3.5" />
                    Hide
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={handleHideAndDone}
                  className="w-full sm:w-auto ml-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl font-extrabold text-sm btn-tactile"
                  style={{
                    backgroundColor: color.buttonBg,
                    color: '#FFFFFF',
                  }}
                >
                  <EyeOff className="w-4 h-4" />
                  {doneLabel}
                  {onDone && <ArrowRight className="w-4 h-4" />}
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
