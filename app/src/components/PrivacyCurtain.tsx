import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, Hand, ShieldAlert, ArrowRight } from 'lucide-react';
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
    <div className="cardstock-card rounded-2xl overflow-hidden">
      {/* Top Marker Accent Strip */}
      <div className="h-1.5 w-full" style={{ backgroundColor: color.hex }} />

      <div className="p-4 sm:p-5">
        {/* Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <span
              className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold tracking-wide uppercase border"
              style={{
                backgroundColor: color.softBg,
                color: color.softText,
                borderColor: color.borderHex,
              }}
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              {playerName ? `${playerName}'s Eyes Only` : 'Secret Screen'}
            </span>
          </div>
          <span className="text-xs font-medium text-[#525B6E]">
            {mode === 'hold' ? 'Release anytime to hide' : 'Tap Hide before passing'}
          </span>
        </div>

        {/* Secret Stage */}
        {!revealed ? (
          <div className="rounded-xl border-2 border-dashed border-[#D3C9B8] bg-[#FAF7F2] px-4 py-6 text-center">
            <div
              className="mx-auto mb-2.5 w-11 h-11 rounded-xl flex items-center justify-center border"
              style={{
                backgroundColor: color.softBg,
                color: color.softText,
                borderColor: color.borderHex,
              }}
            >
              <EyeOff className="w-5 h-5" />
            </div>
            <h3 className="font-display text-lg sm:text-xl font-bold text-[#1F2430] mb-1">{title}</h3>
            <p className="text-xs sm:text-sm text-[#525B6E] max-w-md mx-auto mb-5">{subtitle}</p>

            {mode === 'hold' ? (
              <button
                type="button"
                onPointerDown={handleHoldStart}
                onPointerUp={handleHoldEnd}
                onPointerCancel={handleHoldEnd}
                onKeyDown={handleHoldKeyDown}
                onContextMenu={(e) => e.preventDefault()}
                className="w-full sm:w-auto select-none touch-none inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-xl font-bold text-base text-white shadow-sm transition active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
                style={{ backgroundColor: color.buttonBg }}
              >
                <Hand className="w-5 h-5" />
                {revealLabel || defaultRevealLabel}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setRevealed(true)}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-xl font-bold text-base text-white shadow-sm transition hover:brightness-95 active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
                style={{ backgroundColor: color.buttonBg }}
              >
                <Eye className="w-5 h-5" />
                {revealLabel || defaultRevealLabel}
              </button>
            )}
          </div>
        ) : (
          <div
            className="rounded-xl border-2 bg-white p-4 sm:p-5 transition-all select-none"
            style={{ borderColor: color.hex }}
            onPointerUp={mode === 'hold' ? handleHoldEnd : undefined}
            onPointerLeave={mode === 'hold' ? handleHoldEnd : undefined}
          >
            <div className="min-h-[100px] flex flex-col justify-center">{children}</div>

            <div className="mt-4 pt-3.5 border-t border-[#E5DFD3] flex flex-wrap items-center justify-between gap-3">
              {mode === 'hold' ? (
                <>
                  <p className="text-xs font-semibold text-[#525B6E] flex items-center gap-1.5">
                    <Hand className="w-4 h-4 text-[#2563EB]" />
                    Keep holding to view — release to lock screen instantly.
                  </p>
                  <button
                    type="button"
                    onClick={handleHoldEnd}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-[#F5EFE6] text-[#1F2430] border border-[#D3C9B8] hover:bg-[#EAE1D3] transition"
                  >
                    <EyeOff className="w-3.5 h-3.5" />
                    Hide
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={handleHideAndDone}
                  className="w-full sm:w-auto ml-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm text-white bg-[#1F2430] hover:bg-[#11151D] transition"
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
