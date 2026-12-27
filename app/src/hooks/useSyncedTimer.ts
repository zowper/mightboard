import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { playBuzzer, playChime, playClick, playTick, unlockAudio } from '../utils/audio';

export interface SyncedTimerSnapshot {
  running: boolean;
  endAtMs: number | null;
  remainingSeconds: number;
  totalSeconds: number;
  finished: boolean;
}

export interface UseSyncedTimerOptions {
  initialSeconds: number;
  soundEnabled?: boolean;
  isGuest?: boolean;
  remoteTimer?: Partial<SyncedTimerSnapshot> | null;
  clockOffsetMs?: number;
  tickMode?: 'standard' | 'urgent-only' | 'silent';
  playStartChime?: boolean;
  onExpire?: () => void;
}

export interface UseSyncedTimerResult {
  remainingSeconds: number;
  totalSeconds: number;
  running: boolean;
  finished: boolean;
  endAtMs: number | null;
  snapshot: SyncedTimerSnapshot;
  start: (overrideSeconds?: number) => void;
  pause: () => void;
  reset: (newTotalSeconds?: number) => void;
  setDuration: (newTotalSeconds: number, autoStart?: boolean) => void;
}

function sanitizeSeconds(value: number): number {
  if (!Number.isFinite(value)) return 1;
  return Math.max(1, Math.round(value));
}

function sanitizeRemaining(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.round(value));
}

export function useSyncedTimer({
  initialSeconds,
  soundEnabled = true,
  isGuest = false,
  remoteTimer = null,
  clockOffsetMs = 0,
  tickMode = 'standard',
  playStartChime = true,
  onExpire,
}: UseSyncedTimerOptions): UseSyncedTimerResult {
  const safeInitial = sanitizeSeconds(initialSeconds);

  const soundRef = useRef(soundEnabled);
  soundRef.current = soundEnabled;

  const onExpireRef = useRef(onExpire);
  onExpireRef.current = onExpire;

  const clockOffsetRef = useRef(clockOffsetMs);
  clockOffsetRef.current = clockOffsetMs;

  const tickModeRef = useRef(tickMode);
  tickModeRef.current = tickMode;

  const playStartChimeRef = useRef(playStartChime);
  playStartChimeRef.current = playStartChime;

  const isGuestRef = useRef(isGuest);
  isGuestRef.current = isGuest;

  // Snapshot updates ONLY on discrete state transitions (start, pause, reset, setDuration, expire)
  // so Host game modules never broadcast at 1 Hz.
  const [localSnapshot, setLocalSnapshot] = useState<SyncedTimerSnapshot>(() => ({
    running: false,
    endAtMs: null,
    remainingSeconds: safeInitial,
    totalSeconds: safeInitial,
    finished: false,
  }));
  const localSnapshotRef = useRef<SyncedTimerSnapshot>(localSnapshot);
  localSnapshotRef.current = localSnapshot;

  const [displayRemaining, setDisplayRemaining] = useState<number>(safeInitial);

  // Per-run buzzer deduplication across local expiry and remote finished state.
  const buzzedRunKeyRef = useRef<string | null>(null);

  const triggerCountdownAudio = useCallback(
    (nextSec: number, prevSec: number, runKey: string) => {
      if (nextSec >= prevSec) return;
      if (nextSec === 0) {
        if (buzzedRunKeyRef.current !== runKey) {
          buzzedRunKeyRef.current = runKey;
          playBuzzer(soundRef.current);
        }
        return;
      }

      const mode = tickModeRef.current;
      if (mode === 'silent') return;
      if (mode === 'urgent-only') {
        if (nextSec <= 5) {
          playTick(true, soundRef.current);
        }
        return;
      }
      if (nextSec <= 5) {
        playTick(true, soundRef.current);
      } else if (nextSec <= 10) {
        playTick(false, soundRef.current);
      }
    },
    []
  );

  // Host / Solo countdown loop (samples at 200ms + visibilitychange).
  useEffect(() => {
    if (isGuest) return;
    if (!localSnapshot.running || localSnapshot.endAtMs === null) return;

    const endAtMs = localSnapshot.endAtMs;
    const runKey = String(endAtMs);
    let lastSec = Math.max(0, Math.ceil((endAtMs - Date.now()) / 1000));
    setDisplayRemaining(lastSec);

    if (lastSec <= 0) {
      if (buzzedRunKeyRef.current !== runKey) {
        buzzedRunKeyRef.current = runKey;
        playBuzzer(soundRef.current);
      }
      const next: SyncedTimerSnapshot = {
        running: false,
        endAtMs: null,
        remainingSeconds: 0,
        totalSeconds: localSnapshotRef.current.totalSeconds,
        finished: true,
      };
      localSnapshotRef.current = next;
      setLocalSnapshot(next);
      onExpireRef.current?.();
      return;
    }

    let expired = false;
    const sample = () => {
      if (expired) return;
      const secs = Math.max(0, Math.ceil((endAtMs - Date.now()) / 1000));
      if (secs !== lastSec) {
        const prev = lastSec;
        lastSec = secs;
        triggerCountdownAudio(secs, prev, runKey);
        setDisplayRemaining(secs);
      }
      if (secs <= 0) {
        expired = true;
        const next: SyncedTimerSnapshot = {
          running: false,
          endAtMs: null,
          remainingSeconds: 0,
          totalSeconds: localSnapshotRef.current.totalSeconds,
          finished: true,
        };
        localSnapshotRef.current = next;
        setLocalSnapshot(next);
        onExpireRef.current?.();
      }
    };

    const intervalId = window.setInterval(sample, 200);
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        sample();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [isGuest, localSnapshot.running, localSnapshot.endAtMs, triggerCountdownAudio]);

  // Remote Guest state derivation + local countdown synced via clockOffsetMs.
  const remoteTotal =
    typeof remoteTimer?.totalSeconds === 'number' && remoteTimer.totalSeconds > 0
      ? sanitizeSeconds(remoteTimer.totalSeconds)
      : safeInitial;
  const remoteEndAtMs =
    typeof remoteTimer?.endAtMs === 'number' && Number.isFinite(remoteTimer.endAtMs)
      ? remoteTimer.endAtMs
      : null;
  const remoteRunning = Boolean(remoteTimer?.running && remoteEndAtMs !== null);
  const remoteRemaining =
    typeof remoteTimer?.remainingSeconds === 'number'
      ? sanitizeRemaining(remoteTimer.remainingSeconds)
      : remoteTotal;
  const remoteFinished = Boolean(remoteTimer?.finished);

  const [guestRemaining, setGuestRemaining] = useState<number>(remoteRemaining);
  const lastGuestRunKeyRef = useRef<string | null>(
    remoteRunning && remoteEndAtMs !== null ? String(remoteEndAtMs) : null
  );
  const prevRemoteFinishedRef = useRef<boolean>(remoteFinished);

  useEffect(() => {
    if (!isGuest) return;

    if (!remoteRunning || remoteEndAtMs === null) {
      setGuestRemaining(remoteRemaining);
      if (
        remoteFinished &&
        !prevRemoteFinishedRef.current &&
        lastGuestRunKeyRef.current !== null &&
        buzzedRunKeyRef.current !== lastGuestRunKeyRef.current
      ) {
        buzzedRunKeyRef.current = lastGuestRunKeyRef.current;
        playBuzzer(soundRef.current);
      }
      if (!remoteFinished) {
        lastGuestRunKeyRef.current = null;
      }
      prevRemoteFinishedRef.current = remoteFinished;
      return;
    }

    prevRemoteFinishedRef.current = remoteFinished;
    const runKey = String(remoteEndAtMs);
    lastGuestRunKeyRef.current = runKey;

    const computeRemaining = () =>
      Math.max(0, Math.ceil((remoteEndAtMs - (Date.now() + clockOffsetRef.current)) / 1000));

    let lastSec = computeRemaining();
    setGuestRemaining(lastSec);

    if (lastSec <= 0 && buzzedRunKeyRef.current !== runKey) {
      buzzedRunKeyRef.current = runKey;
      playBuzzer(soundRef.current);
    }

    const sample = () => {
      const secs = computeRemaining();
      if (secs !== lastSec) {
        const prev = lastSec;
        lastSec = secs;
        triggerCountdownAudio(secs, prev, runKey);
        setGuestRemaining(secs);
      }
    };

    const intervalId = window.setInterval(sample, 200);
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        sample();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [
    isGuest,
    remoteRunning,
    remoteEndAtMs,
    remoteRemaining,
    remoteFinished,
    triggerCountdownAudio,
  ]);

  const start = useCallback((overrideSeconds?: number) => {
    if (isGuestRef.current) return;
    const cur = localSnapshotRef.current;
    const startFrom =
      overrideSeconds !== undefined
        ? sanitizeSeconds(overrideSeconds)
        : cur.remainingSeconds <= 0
          ? cur.totalSeconds
          : cur.remainingSeconds;
    const total = Math.max(cur.totalSeconds, startFrom);
    const endAtMs = Date.now() + startFrom * 1000;

    buzzedRunKeyRef.current = null;
    const next: SyncedTimerSnapshot = {
      running: true,
      endAtMs,
      remainingSeconds: startFrom,
      totalSeconds: total,
      finished: false,
    };
    localSnapshotRef.current = next;
    setLocalSnapshot(next);
    setDisplayRemaining(startFrom);

    unlockAudio();
    if (playStartChimeRef.current) {
      playChime(soundRef.current);
    }
  }, []);

  const pause = useCallback(() => {
    if (isGuestRef.current) return;
    const cur = localSnapshotRef.current;
    const rem =
      cur.running && cur.endAtMs !== null
        ? Math.max(0, Math.ceil((cur.endAtMs - Date.now()) / 1000))
        : cur.remainingSeconds;
    const next: SyncedTimerSnapshot = {
      running: false,
      endAtMs: null,
      remainingSeconds: rem,
      totalSeconds: cur.totalSeconds,
      finished: rem <= 0,
    };
    localSnapshotRef.current = next;
    setLocalSnapshot(next);
    setDisplayRemaining(rem);
    playClick(soundRef.current);
  }, []);

  const reset = useCallback((newTotalSeconds?: number) => {
    if (isGuestRef.current) return;
    const cur = localSnapshotRef.current;
    const dur =
      newTotalSeconds !== undefined ? sanitizeSeconds(newTotalSeconds) : cur.totalSeconds;
    buzzedRunKeyRef.current = null;
    const next: SyncedTimerSnapshot = {
      running: false,
      endAtMs: null,
      remainingSeconds: dur,
      totalSeconds: dur,
      finished: false,
    };
    localSnapshotRef.current = next;
    setLocalSnapshot(next);
    setDisplayRemaining(dur);
  }, []);

  const setDuration = useCallback((newTotalSeconds: number, autoStart = false) => {
    if (isGuestRef.current) return;
    const dur = sanitizeSeconds(newTotalSeconds);
    buzzedRunKeyRef.current = null;

    if (autoStart) {
      const endAtMs = Date.now() + dur * 1000;
      const next: SyncedTimerSnapshot = {
        running: true,
        endAtMs,
        remainingSeconds: dur,
        totalSeconds: dur,
        finished: false,
      };
      localSnapshotRef.current = next;
      setLocalSnapshot(next);
      setDisplayRemaining(dur);
      unlockAudio();
      if (playStartChimeRef.current) {
        playChime(soundRef.current);
      }
      return;
    }

    const next: SyncedTimerSnapshot = {
      running: false,
      endAtMs: null,
      remainingSeconds: dur,
      totalSeconds: dur,
      finished: false,
    };
    localSnapshotRef.current = next;
    setLocalSnapshot(next);
    setDisplayRemaining(dur);
    playClick(soundRef.current);
  }, []);

  const remoteSnapshot = useMemo<SyncedTimerSnapshot>(
    () => ({
      running: remoteRunning,
      endAtMs: remoteEndAtMs,
      remainingSeconds: remoteRemaining,
      totalSeconds: remoteTotal,
      finished: remoteFinished,
    }),
    [remoteRunning, remoteEndAtMs, remoteRemaining, remoteTotal, remoteFinished]
  );

  if (isGuest) {
    const guestFinished = remoteFinished || (remoteRunning && guestRemaining <= 0);
    return {
      remainingSeconds: guestRemaining,
      totalSeconds: remoteTotal,
      running: remoteRunning && guestRemaining > 0,
      finished: guestFinished,
      endAtMs: remoteEndAtMs,
      snapshot: remoteSnapshot,
      start,
      pause,
      reset,
      setDuration,
    };
  }

  return {
    remainingSeconds: displayRemaining,
    totalSeconds: localSnapshot.totalSeconds,
    running: localSnapshot.running,
    finished: localSnapshot.finished,
    endAtMs: localSnapshot.endAtMs,
    snapshot: localSnapshot,
    start,
    pause,
    reset,
    setDuration,
  };
}
