import { useEffect } from 'react';

export type HapticKind = 'tap' | 'success' | 'buzz' | 'tick';

const HAPTIC_PATTERNS: Record<HapticKind, number | number[]> = {
  tap: 12,
  tick: 8,
  success: [15, 40, 25],
  buzz: [60, 40, 90],
};

interface WakeLockSentinelLike {
  released?: boolean;
  release: () => Promise<void>;
  addEventListener?: (type: 'release', listener: () => void) => void;
  removeEventListener?: (type: 'release', listener: () => void) => void;
}

interface WakeLockCapableNavigator {
  wakeLock?: {
    request: (type: 'screen') => Promise<WakeLockSentinelLike>;
  };
}

/**
 * Keeps the phone/tablet screen awake while a game or timer is active.
 * Gracefully degrades on browsers without the Screen Wake Lock API and
 * automatically re-acquires when returning to the tab.
 */
export function useWakeLock(active: boolean): void {
  useEffect(() => {
    if (!active) return;
    if (typeof navigator === 'undefined' || typeof document === 'undefined') return;

    const nav = navigator as unknown as WakeLockCapableNavigator;
    if (!nav.wakeLock || typeof nav.wakeLock.request !== 'function') return;

    let cancelled = false;
    let sentinel: WakeLockSentinelLike | null = null;

    const handleReleased = () => {
      sentinel = null;
    };

    const acquire = async () => {
      if (cancelled || document.visibilityState !== 'visible') return;
      if (sentinel && !sentinel.released) return;
      try {
        const next = await nav.wakeLock!.request('screen');
        if (cancelled) {
          next.release().catch(() => {});
          return;
        }
        sentinel = next;
        next.addEventListener?.('release', handleReleased);
      } catch {
        // Ignore permission, battery-saver, or unsupported-environment errors
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void acquire();
      }
    };

    void acquire();
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (sentinel) {
        const toRelease = sentinel;
        sentinel = null;
        toRelease.removeEventListener?.('release', handleReleased);
        toRelease.release().catch(() => {});
      }
    };
  }, [active]);
}

/**
 * Fires crisp, short tactile vibration feedback on supported mobile devices.
 */
export function triggerHaptic(kind: HapticKind = 'tap'): void {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') {
    return;
  }
  try {
    navigator.vibrate(HAPTIC_PATTERNS[kind]);
  } catch {
    // Ignore unsupported or blocked vibration calls
  }
}
