import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { MarkerColorId, Player, ScoreHistoryEntry, Team } from '../types/game';
import type { RoomMember, SyncedPartyState, SyncedTimerState } from '../types/room';
import { getNextAvailableColor } from '../utils/colors';
import { playBuzzer, playChime, playClick, playTick, unlockAudio } from '../utils/audio';
import { useWakeLock } from '../utils/ergonomics';
import { readStorage, writeStorage } from '../utils/storage';

export type ToolkitTab = 'dice' | 'first-player' | 'spinner' | 'coin';

const DEFAULT_TEAMS: Team[] = [
  { id: 'team-a', name: 'Team Cobalt', colorId: 'cobalt' },
  { id: 'team-b', name: 'Team Coral', colorId: 'coral' },
  { id: 'team-c', name: 'Team Emerald', colorId: 'emerald' },
  { id: 'team-d', name: 'Team Marigold', colorId: 'marigold' },
];

const DEFAULT_PLAYERS: Player[] = [
  { id: 'p-1', name: 'Player 1', colorId: 'coral', score: 0, teamId: 'team-a' },
  { id: 'p-2', name: 'Player 2', colorId: 'cobalt', score: 0, teamId: 'team-b' },
  { id: 'p-3', name: 'Player 3', colorId: 'emerald', score: 0, teamId: 'team-a' },
  { id: 'p-4', name: 'Player 4', colorId: 'marigold', score: 0, teamId: 'team-b' },
];

const IDLE_GUEST_TIMER: SyncedTimerState = {
  duration: 60,
  remaining: 60,
  running: false,
  finished: false,
  endAtMs: null,
  updatedAtMs: 0,
};

function loadInitialPlayers(): Player[] {
  const stored = readStorage<Player[]>('players', DEFAULT_PLAYERS);
  if (!Array.isArray(stored) || stored.length === 0) {
    return DEFAULT_PLAYERS;
  }
  if (!readStorage<boolean>('migratedMelindaDefault_v1', false)) {
    const hasLegacyMelinda = stored.some(
      (p) => typeof p?.name === 'string' && p.name.trim().toLowerCase() === 'melinda'
    );
    if (hasLegacyMelinda) {
      const migrated = stored.map((p, idx) =>
        typeof p?.name === 'string' && p.name.trim().toLowerCase() === 'melinda'
          ? { ...p, name: idx === 0 ? 'Player 1' : `Player ${idx + 1}` }
          : p
      );
      writeStorage('players', migrated);
      writeStorage('migratedMelindaDefault_v1', true);
      return migrated;
    }
    writeStorage('migratedMelindaDefault_v1', true);
  }
  return stored;
}

function loadInitialHistory(): ScoreHistoryEntry[] {
  const stored = readStorage<ScoreHistoryEntry[]>('scoreHistory', []);
  if (!Array.isArray(stored)) return [];
  if (!readStorage<boolean>('migratedMelindaHistory_v1', false)) {
    const hasLegacyMelinda = stored.some(
      (entry) =>
        typeof entry?.playerName === 'string' &&
        entry.playerName.trim().toLowerCase() === 'melinda'
    );
    if (hasLegacyMelinda) {
      const migrated = stored.map((entry) =>
        typeof entry?.playerName === 'string' &&
        entry.playerName.trim().toLowerCase() === 'melinda'
          ? { ...entry, playerName: 'Player 1' }
          : entry
      );
      writeStorage('scoreHistory', migrated);
      writeStorage('migratedMelindaHistory_v1', true);
      return migrated;
    }
    writeStorage('migratedMelindaHistory_v1', true);
  }
  return stored;
}

interface GuestRosterOverlay {
  players: Player[];
  teams: Team[];
  teamMode: boolean;
}

export interface PartyRosterContextValue {
  players: Player[];
  teams: Team[];
  teamMode: boolean;
  isGuestControlled: boolean;
  setTeamMode: (enabled: boolean) => void;
  history: ScoreHistoryEntry[];
  addPlayer: (name?: string, colorId?: MarkerColorId) => void;
  removePlayer: (id: string) => void;
  updatePlayer: (
    id: string,
    patch: Partial<Pick<Player, 'name' | 'colorId' | 'teamId'>>
  ) => void;
  updateTeamName: (teamId: string, name: string) => void;
  awardPoints: (playerId: string, delta: number, reason?: string) => void;
  undoLastScore: () => void;
  resetScores: () => void;
  resetRoster: () => void;

  scorekeeperOpen: boolean;
  setScorekeeperOpen: (open: boolean) => void;
  toolkitOpen: boolean;
  toolkitTab: ToolkitTab;
  openToolkit: (tab?: ToolkitTab) => void;
  setToolkitOpen: (open: boolean) => void;

  soundEnabled: boolean;
  setSoundEnabled: (enabled: boolean) => void;
  toggleSound: () => void;
  holidayBannerVisible: boolean;
  dismissHolidayBanner: () => void;

  setGuestOverlayActive: (active: boolean, initialMembers?: RoomMember[]) => void;
  applyGuestPartyRoster: (
    players: Player[],
    teams: Team[],
    teamMode: boolean
  ) => void;
  syncRoomMembersIntoRoster: (members: RoomMember[]) => void;
  getSyncedRosterSnapshot: () => {
    players: Player[];
    teams: Team[];
    teamMode: boolean;
  };
  rosterSyncVersion: number;
}

export interface PartyTimerActionsContextValue {
  timerOpen: boolean;
  setTimerOpen: (open: boolean) => void;
  startTimer: () => void;
  pauseTimer: () => void;
  resetTimer: (newDuration?: number) => void;
  setTimerPreset: (seconds: number, autoStart?: boolean) => void;
  openTimer: (initialSeconds?: number, autoStart?: boolean) => void;
  getSyncedTimerSnapshot: () => SyncedTimerState;
  applySyncedTimerState: (timer: SyncedTimerState, clockOffsetMs: number) => void;
  clearGuestTimer: () => void;
  timerSyncVersion: number;
}

export interface PartyTimerStateContextValue {
  timerDuration: number;
  timerRemaining: number;
  timerRunning: boolean;
  timerFinished: boolean;
  timerEndAtMs: number | null;
}

export interface PartyContextValue
  extends PartyRosterContextValue,
    PartyTimerActionsContextValue,
    PartyTimerStateContextValue {
  getSyncedPartySnapshot: () => SyncedPartyState;
  applySyncedPartyState: (state: SyncedPartyState, clockOffsetMs: number) => void;
  partySyncVersion: number;
}

const PartyRosterContext = createContext<PartyRosterContextValue | null>(null);
const PartyTimerActionsContext =
  createContext<PartyTimerActionsContextValue | null>(null);
const PartyTimerStateContext =
  createContext<PartyTimerStateContextValue | null>(null);

function TimerWakeLock() {
  const { timerRunning } = usePartyTimerState();
  useWakeLock(timerRunning);
  return null;
}

interface PartyTimerProviderProps {
  children: React.ReactNode;
  isGuestControlled: boolean;
  isGuestControlledRef: React.MutableRefObject<boolean>;
  soundRef: React.MutableRefObject<boolean>;
  onGuestOverlayChangeRef: React.MutableRefObject<((active: boolean) => void) | null>;
}

function PartyTimerProvider({
  children,
  isGuestControlled,
  isGuestControlledRef,
  soundRef,
  onGuestOverlayChangeRef,
}: PartyTimerProviderProps) {
  const [timerOpen, setTimerOpen] = useState(false);

  // Solo/Host timer state
  const [hostDuration, setHostDuration] = useState<number>(60);
  const [hostRemaining, setHostRemaining] = useState<number>(60);
  const [hostRunning, setHostRunning] = useState<boolean>(false);
  const [hostFinished, setHostFinished] = useState<boolean>(false);
  const [hostEndAtMs, setHostEndAtMs] = useState<number | null>(null);
  const [timerSyncVersion, setTimerSyncVersion] = useState<number>(0);

  // Transient Guest timer overlay (never bleeds into Solo/Host)
  const [guestTimer, setGuestTimer] = useState<SyncedTimerState | null>(null);

  const hostDurationRef = useRef(hostDuration);
  hostDurationRef.current = hostDuration;
  const hostRemainingRef = useRef(hostRemaining);
  hostRemainingRef.current = hostRemaining;
  const hostRunningRef = useRef(hostRunning);
  hostRunningRef.current = hostRunning;
  const hostFinishedRef = useRef(hostFinished);
  hostFinishedRef.current = hostFinished;
  const hostEndAtMsRef = useRef(hostEndAtMs);
  hostEndAtMsRef.current = hostEndAtMs;

  const clockOffsetRef = useRef<number>(0);
  const lastHostTickRemainingRef = useRef<number>(60);
  const lastGuestTickRemainingRef = useRef<number>(60);
  const guestRunKeyRef = useRef<string | null>(null);
  const guestBuzzedKeyRef = useRef<string | null>(null);

  // Synchronous callback invoked by PartyRosterProvider when Guest overlay flips
  onGuestOverlayChangeRef.current = (active: boolean) => {
    if (active) {
      clockOffsetRef.current = 0;
      lastGuestTickRemainingRef.current = IDLE_GUEST_TIMER.remaining;
      guestRunKeyRef.current = null;
      guestBuzzedKeyRef.current = null;
      setGuestTimer({ ...IDLE_GUEST_TIMER });
    } else {
      clockOffsetRef.current = 0;
      guestRunKeyRef.current = null;
      guestBuzzedKeyRef.current = null;
      setGuestTimer(null);
    }
  };

  // Solo/Host lockstep countdown loop
  useEffect(() => {
    if (isGuestControlled || !hostRunning || !hostEndAtMs) return;

    const tick = () => {
      const msLeft = hostEndAtMs - Date.now();
      const secsLeft = Math.max(0, Math.ceil(msLeft / 1000));

      if (secsLeft <= 0) {
        hostRemainingRef.current = 0;
        hostRunningRef.current = false;
        hostFinishedRef.current = true;
        hostEndAtMsRef.current = null;
        setHostRemaining(0);
        setHostRunning(false);
        setHostFinished(true);
        setHostEndAtMs(null);
        if (lastHostTickRemainingRef.current > 0) {
          lastHostTickRemainingRef.current = 0;
          playBuzzer(soundRef.current);
          setTimerSyncVersion((v) => v + 1);
        }
        return;
      }

      if (secsLeft !== lastHostTickRemainingRef.current) {
        lastHostTickRemainingRef.current = secsLeft;
        hostRemainingRef.current = secsLeft;
        setHostRemaining(secsLeft);
        if (secsLeft <= 5) {
          playTick(true, soundRef.current);
        } else if (secsLeft <= 10) {
          playTick(false, soundRef.current);
        }
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        tick();
      }
    };

    tick();
    const interval = window.setInterval(tick, 250);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [isGuestControlled, hostRunning, hostEndAtMs, soundRef]);

  // Guest transient countdown loop (derived from Host's endAtMs + clockOffsetMs)
  const guestRunning = Boolean(isGuestControlled && guestTimer?.running && guestTimer.endAtMs);
  const guestEndAtMs = isGuestControlled ? guestTimer?.endAtMs ?? null : null;

  useEffect(() => {
    if (!guestRunning || !guestEndAtMs) return;

    const tick = () => {
      const hostNow = Date.now() + clockOffsetRef.current;
      const msLeft = guestEndAtMs - hostNow;
      const secsLeft = Math.max(0, Math.ceil(msLeft / 1000));

      if (secsLeft <= 0) {
        lastGuestTickRemainingRef.current = 0;
        setGuestTimer((prev) =>
          prev
            ? {
                ...prev,
                remaining: 0,
                running: false,
                finished: true,
                endAtMs: null,
              }
            : prev
        );
        const runKey = guestRunKeyRef.current;
        if (runKey && guestBuzzedKeyRef.current !== runKey) {
          guestBuzzedKeyRef.current = runKey;
          playBuzzer(soundRef.current);
        }
        return;
      }

      if (secsLeft !== lastGuestTickRemainingRef.current) {
        lastGuestTickRemainingRef.current = secsLeft;
        setGuestTimer((prev) =>
          prev ? { ...prev, remaining: secsLeft } : prev
        );
        if (secsLeft <= 5) {
          playTick(true, soundRef.current);
        } else if (secsLeft <= 10) {
          playTick(false, soundRef.current);
        }
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        tick();
      }
    };

    tick();
    const interval = window.setInterval(tick, 250);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [guestRunning, guestEndAtMs, soundRef]);

  const startTimer = useCallback(() => {
    if (isGuestControlledRef.current) return;
    unlockAudio();
    const secs =
      hostRemainingRef.current <= 0
        ? hostDurationRef.current
        : hostRemainingRef.current;
    const endAt = Date.now() + secs * 1000;
    lastHostTickRemainingRef.current = secs;
    hostFinishedRef.current = false;
    hostRemainingRef.current = secs;
    hostEndAtMsRef.current = endAt;
    hostRunningRef.current = true;
    setHostFinished(false);
    setHostRemaining(secs);
    setHostEndAtMs(endAt);
    setHostRunning(true);
    playChime(soundRef.current);
    setTimerSyncVersion((v) => v + 1);
  }, [isGuestControlledRef, soundRef]);

  const pauseTimer = useCallback(() => {
    if (isGuestControlledRef.current) return;
    const endAt = hostEndAtMsRef.current;
    if (endAt !== null) {
      const exactRemaining = Math.max(0, Math.ceil((endAt - Date.now()) / 1000));
      lastHostTickRemainingRef.current = exactRemaining;
      hostRemainingRef.current = exactRemaining;
      setHostRemaining(exactRemaining);
    }
    hostRunningRef.current = false;
    hostEndAtMsRef.current = null;
    setHostRunning(false);
    setHostEndAtMs(null);
    setTimerSyncVersion((v) => v + 1);
  }, [isGuestControlledRef]);

  const resetTimer = useCallback(
    (newDuration?: number) => {
      if (isGuestControlledRef.current) return;
      const target = newDuration ?? hostDurationRef.current;
      lastHostTickRemainingRef.current = target;
      hostRunningRef.current = false;
      hostFinishedRef.current = false;
      hostEndAtMsRef.current = null;
      hostRemainingRef.current = target;
      setHostRunning(false);
      setHostFinished(false);
      setHostEndAtMs(null);
      if (newDuration !== undefined) {
        hostDurationRef.current = newDuration;
        setHostDuration(newDuration);
      }
      setHostRemaining(target);
      setTimerSyncVersion((v) => v + 1);
    },
    [isGuestControlledRef]
  );

  const setTimerPreset = useCallback(
    (seconds: number, autoStart = false) => {
      if (isGuestControlledRef.current) return;
      const clamped = Math.max(5, Math.min(3600, Math.round(seconds)));
      lastHostTickRemainingRef.current = clamped;
      hostDurationRef.current = clamped;
      hostRemainingRef.current = clamped;
      hostFinishedRef.current = false;
      setHostDuration(clamped);
      setHostRemaining(clamped);
      setHostFinished(false);
      if (autoStart) {
        unlockAudio();
        const endAt = Date.now() + clamped * 1000;
        hostEndAtMsRef.current = endAt;
        hostRunningRef.current = true;
        setHostEndAtMs(endAt);
        setHostRunning(true);
        playChime(soundRef.current);
      } else {
        hostEndAtMsRef.current = null;
        hostRunningRef.current = false;
        setHostEndAtMs(null);
        setHostRunning(false);
      }
      setTimerSyncVersion((v) => v + 1);
    },
    [isGuestControlledRef, soundRef]
  );

  const openTimer = useCallback(
    (initialSeconds?: number, autoStart = false) => {
      if (initialSeconds !== undefined && !isGuestControlledRef.current) {
        setTimerPreset(initialSeconds, autoStart);
      }
      setTimerOpen(true);
    },
    [isGuestControlledRef, setTimerPreset]
  );

  const getSyncedTimerSnapshot = useCallback((): SyncedTimerState => {
    return {
      duration: hostDurationRef.current,
      remaining: hostRemainingRef.current,
      running: hostRunningRef.current,
      finished: hostFinishedRef.current,
      endAtMs: hostEndAtMsRef.current,
      updatedAtMs: Date.now(),
    };
  }, []);

  const applySyncedTimerState = useCallback(
    (timer: SyncedTimerState, clockOffsetMs: number) => {
      clockOffsetRef.current = clockOffsetMs;
      if (timer.running && timer.endAtMs) {
        const hostNow = Date.now() + clockOffsetMs;
        const secs = Math.max(0, Math.ceil((timer.endAtMs - hostNow) / 1000));
        lastGuestTickRemainingRef.current = secs;
        guestRunKeyRef.current = `${timer.endAtMs}:${timer.duration}`;
        setGuestTimer({
          duration: timer.duration,
          remaining: secs,
          running: secs > 0,
          finished: secs <= 0 ? true : timer.finished,
          endAtMs: secs > 0 ? timer.endAtMs : null,
          updatedAtMs: timer.updatedAtMs,
        });
      } else {
        lastGuestTickRemainingRef.current = timer.remaining;
        if (
          timer.finished &&
          guestRunKeyRef.current &&
          guestBuzzedKeyRef.current !== guestRunKeyRef.current
        ) {
          guestBuzzedKeyRef.current = guestRunKeyRef.current;
          playBuzzer(soundRef.current);
        }
        if (!timer.finished) {
          guestRunKeyRef.current = null;
        }
        setGuestTimer({
          duration: timer.duration,
          remaining: timer.remaining,
          running: false,
          finished: timer.finished,
          endAtMs: null,
          updatedAtMs: timer.updatedAtMs,
        });
      }
    },
    [soundRef]
  );

  const clearGuestTimer = useCallback(() => {
    clockOffsetRef.current = 0;
    guestRunKeyRef.current = null;
    guestBuzzedKeyRef.current = null;
    setGuestTimer(null);
  }, []);

  const actionsValue = useMemo<PartyTimerActionsContextValue>(
    () => ({
      timerOpen,
      setTimerOpen,
      startTimer,
      pauseTimer,
      resetTimer,
      setTimerPreset,
      openTimer,
      getSyncedTimerSnapshot,
      applySyncedTimerState,
      clearGuestTimer,
      timerSyncVersion,
    }),
    [
      timerOpen,
      startTimer,
      pauseTimer,
      resetTimer,
      setTimerPreset,
      openTimer,
      getSyncedTimerSnapshot,
      applySyncedTimerState,
      clearGuestTimer,
      timerSyncVersion,
    ]
  );

  const activeTimer = isGuestControlled
    ? guestTimer ?? IDLE_GUEST_TIMER
    : {
        duration: hostDuration,
        remaining: hostRemaining,
        running: hostRunning,
        finished: hostFinished,
        endAtMs: hostEndAtMs,
      };

  const stateValue = useMemo<PartyTimerStateContextValue>(
    () => ({
      timerDuration: activeTimer.duration,
      timerRemaining: activeTimer.remaining,
      timerRunning: activeTimer.running,
      timerFinished: activeTimer.finished,
      timerEndAtMs: activeTimer.endAtMs,
    }),
    [
      activeTimer.duration,
      activeTimer.remaining,
      activeTimer.running,
      activeTimer.finished,
      activeTimer.endAtMs,
    ]
  );

  return (
    <PartyTimerActionsContext.Provider value={actionsValue}>
      <PartyTimerStateContext.Provider value={stateValue}>
        <TimerWakeLock />
        {children}
      </PartyTimerStateContext.Provider>
    </PartyTimerActionsContext.Provider>
  );
}

export function PartyProvider({ children }: { children: React.ReactNode }) {
  const [persistedPlayers, setPersistedPlayers] = useState<Player[]>(loadInitialPlayers);
  const [persistedTeams, setPersistedTeams] = useState<Team[]>(() =>
    readStorage<Team[]>('teams', DEFAULT_TEAMS)
  );
  const [persistedTeamMode, setPersistedTeamMode] = useState<boolean>(() =>
    readStorage<boolean>('teamMode', false)
  );
  const [history, setHistory] = useState<ScoreHistoryEntry[]>(loadInitialHistory);
  const [persistedSoundEnabled, setPersistedSoundEnabled] = useState<boolean>(() =>
    readStorage<boolean>('soundEnabled', true)
  );
  const [holidayBannerVisible, setHolidayBannerVisible] = useState<boolean>(() =>
    readStorage<boolean>('holidayBannerVisible', true)
  );

  // Overlays
  const [scorekeeperOpen, setScorekeeperOpen] = useState(false);
  const [toolkitOpen, setToolkitOpen] = useState(false);
  const [toolkitTab, setToolkitTab] = useState<ToolkitTab>('dice');
  const [rosterSyncVersion, setRosterSyncVersion] = useState<number>(0);

  // Transient Guest overlays (never persisted to localStorage)
  const [isGuestControlled, setIsGuestControlled] = useState<boolean>(false);
  const [guestRoster, setGuestRoster] = useState<GuestRosterOverlay | null>(null);
  const [guestSoundEnabled, setGuestSoundEnabled] = useState<boolean | null>(null);

  const isGuestControlledRef = useRef<boolean>(false);
  const persistedPlayersRef = useRef(persistedPlayers);
  persistedPlayersRef.current = persistedPlayers;
  const persistedTeamsRef = useRef(persistedTeams);
  persistedTeamsRef.current = persistedTeams;
  const persistedTeamModeRef = useRef(persistedTeamMode);
  persistedTeamModeRef.current = persistedTeamMode;
  const historyRef = useRef(history);
  historyRef.current = history;

  const effectiveSoundEnabled =
    isGuestControlled && guestSoundEnabled !== null
      ? guestSoundEnabled
      : persistedSoundEnabled;
  const soundRef = useRef(effectiveSoundEnabled);
  soundRef.current = effectiveSoundEnabled;

  const onGuestOverlayChangeRef = useRef<((active: boolean) => void) | null>(null);

  const bumpRosterSync = useCallback(() => {
    if (!isGuestControlledRef.current) {
      setRosterSyncVersion((v) => v + 1);
    }
  }, []);

  // Persist Solo/Host roster & preferences (Guest overlay state never touches these)
  useEffect(() => {
    writeStorage('players', persistedPlayers);
  }, [persistedPlayers]);

  useEffect(() => {
    writeStorage('teams', persistedTeams);
  }, [persistedTeams]);

  useEffect(() => {
    writeStorage('teamMode', persistedTeamMode);
  }, [persistedTeamMode]);

  useEffect(() => {
    writeStorage('scoreHistory', history.slice(0, 40));
  }, [history]);

  useEffect(() => {
    writeStorage('soundEnabled', persistedSoundEnabled);
  }, [persistedSoundEnabled]);

  useEffect(() => {
    writeStorage('holidayBannerVisible', holidayBannerVisible);
  }, [holidayBannerVisible]);

  const setTeamMode = useCallback(
    (enabled: boolean) => {
      if (isGuestControlledRef.current) return;
      persistedTeamModeRef.current = enabled;
      setPersistedTeamMode(enabled);
      bumpRosterSync();
    },
    [bumpRosterSync]
  );

  const addPlayer = useCallback(
    (name?: string, colorId?: MarkerColorId) => {
      if (isGuestControlledRef.current) return;
      setPersistedPlayers((prev) => {
        if (prev.length >= 12) return prev;
        const usedColors = prev.map((p) => p.colorId);
        const nextColor = colorId ?? getNextAvailableColor(usedColors);
        const nextIndex = prev.length + 1;
        const defaultTeamId = prev.length % 2 === 0 ? 'team-a' : 'team-b';
        const next = [
          ...prev,
          {
            id: `p-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            name: name?.trim() || `Player ${nextIndex}`,
            colorId: nextColor,
            score: 0,
            teamId: defaultTeamId,
          },
        ];
        persistedPlayersRef.current = next;
        return next;
      });
      bumpRosterSync();
    },
    [bumpRosterSync]
  );

  const removePlayer = useCallback(
    (id: string) => {
      if (isGuestControlledRef.current) return;
      setPersistedPlayers((prev) => {
        if (prev.length <= 1) return prev;
        const next = prev.filter((p) => p.id !== id);
        persistedPlayersRef.current = next;
        return next;
      });
      bumpRosterSync();
    },
    [bumpRosterSync]
  );

  const updatePlayer = useCallback(
    (id: string, patch: Partial<Pick<Player, 'name' | 'colorId' | 'teamId'>>) => {
      if (isGuestControlledRef.current) return;
      setPersistedPlayers((prev) => {
        const next = prev.map((p) => (p.id === id ? { ...p, ...patch } : p));
        persistedPlayersRef.current = next;
        return next;
      });
      bumpRosterSync();
    },
    [bumpRosterSync]
  );

  const updateTeamName = useCallback(
    (teamId: string, name: string) => {
      if (isGuestControlledRef.current) return;
      setPersistedTeams((prev) => {
        const next = prev.map((t) => (t.id === teamId ? { ...t, name } : t));
        persistedTeamsRef.current = next;
        return next;
      });
      bumpRosterSync();
    },
    [bumpRosterSync]
  );

  const awardPoints = useCallback(
    (playerId: string, delta: number, reason?: string) => {
      if (isGuestControlledRef.current || delta === 0) return;
      const target = persistedPlayersRef.current.find((p) => p.id === playerId);
      if (!target) return;

      const entry: ScoreHistoryEntry = {
        id: `h-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: Date.now(),
        playerId,
        playerName: target.name,
        delta,
        previousScore: target.score,
        reason,
      };
      const nextPlayers = persistedPlayersRef.current.map((p) =>
        p.id === playerId ? { ...p, score: p.score + delta } : p
      );
      const nextHistory = [entry, ...historyRef.current].slice(0, 40);

      persistedPlayersRef.current = nextPlayers;
      historyRef.current = nextHistory;
      setPersistedPlayers(nextPlayers);
      setHistory(nextHistory);

      if (delta > 0) {
        playClick(soundRef.current);
      }
      bumpRosterSync();
    },
    [bumpRosterSync]
  );

  const undoLastScore = useCallback(() => {
    if (isGuestControlledRef.current || historyRef.current.length === 0) return;
    const [latest, ...rest] = historyRef.current;
    const nextPlayers = persistedPlayersRef.current.map((p) =>
      p.id === latest.playerId ? { ...p, score: latest.previousScore } : p
    );
    persistedPlayersRef.current = nextPlayers;
    historyRef.current = rest;
    setPersistedPlayers(nextPlayers);
    setHistory(rest);
    bumpRosterSync();
  }, [bumpRosterSync]);

  const resetScores = useCallback(() => {
    if (isGuestControlledRef.current) return;
    setPersistedPlayers((prev) => {
      const next = prev.map((p) => ({ ...p, score: 0 }));
      persistedPlayersRef.current = next;
      return next;
    });
    historyRef.current = [];
    setHistory([]);
    bumpRosterSync();
  }, [bumpRosterSync]);

  const resetRoster = useCallback(() => {
    if (isGuestControlledRef.current) return;
    persistedPlayersRef.current = DEFAULT_PLAYERS;
    persistedTeamsRef.current = DEFAULT_TEAMS;
    historyRef.current = [];
    setPersistedPlayers(DEFAULT_PLAYERS);
    setPersistedTeams(DEFAULT_TEAMS);
    setHistory([]);
    bumpRosterSync();
  }, [bumpRosterSync]);

  const openToolkit = useCallback((tab: ToolkitTab = 'dice') => {
    setToolkitTab(tab);
    setToolkitOpen(true);
  }, []);

  const setSoundEnabled = useCallback((enabled: boolean) => {
    soundRef.current = enabled;
    if (isGuestControlledRef.current) {
      setGuestSoundEnabled(enabled);
    } else {
      setPersistedSoundEnabled(enabled);
    }
  }, []);

  const toggleSound = useCallback(() => {
    if (isGuestControlledRef.current) {
      setGuestSoundEnabled((prev) => {
        const next = !(prev ?? false);
        soundRef.current = next;
        return next;
      });
    } else {
      setPersistedSoundEnabled((prev) => {
        const next = !prev;
        soundRef.current = next;
        return next;
      });
    }
  }, []);

  const dismissHolidayBanner = useCallback(() => {
    setHolidayBannerVisible(false);
  }, []);

  const setGuestOverlayActive = useCallback(
    (active: boolean, initialMembers?: RoomMember[]) => {
      if (active) {
        isGuestControlledRef.current = true;
        soundRef.current = false;
        setIsGuestControlled(true);
        setGuestSoundEnabled(false);
        const initialPlayers: Player[] = (initialMembers ?? []).slice(0, 12).map((m, idx) => ({
          id: m.id,
          name: m.name,
          colorId: m.colorId,
          score: 0,
          teamId: idx % 2 === 0 ? 'team-a' : 'team-b',
        }));
        setGuestRoster({
          players: initialPlayers,
          teams: DEFAULT_TEAMS,
          teamMode: false,
        });
        onGuestOverlayChangeRef.current?.(true);
      } else {
        isGuestControlledRef.current = false;
        setIsGuestControlled(false);
        setGuestRoster(null);
        setGuestSoundEnabled(null);
        onGuestOverlayChangeRef.current?.(false);
      }
    },
    []
  );

  const applyGuestPartyRoster = useCallback(
    (players: Player[], teams: Team[], teamMode: boolean) => {
      if (!isGuestControlledRef.current) return;
      setGuestRoster({
        players,
        teams,
        teamMode,
      });
    },
    []
  );

  const syncRoomMembersIntoRoster = useCallback(
    (members: RoomMember[]) => {
      if (isGuestControlledRef.current || members.length === 0) return;
      setPersistedPlayers((prev) => {
        const next: Player[] = [];
        const existingById = new Map(prev.map((p) => [p.id, p]));
        const existingByName = new Map(
          prev.map((p) => [p.name.trim().toLowerCase(), p])
        );

        members.slice(0, 12).forEach((m, idx) => {
          const match =
            existingById.get(m.id) ||
            existingByName.get(m.name.trim().toLowerCase());
          next.push({
            id: m.id,
            name: m.name,
            colorId: m.colorId,
            score: match ? match.score : 0,
            teamId: match?.teamId ?? (idx % 2 === 0 ? 'team-a' : 'team-b'),
          });
        });
        persistedPlayersRef.current = next;
        return next;
      });
      bumpRosterSync();
    },
    [bumpRosterSync]
  );

  const getSyncedRosterSnapshot = useCallback(() => {
    return {
      players: persistedPlayersRef.current,
      teams: persistedTeamsRef.current,
      teamMode: persistedTeamModeRef.current,
    };
  }, []);

  const activePlayers =
    isGuestControlled && guestRoster ? guestRoster.players : persistedPlayers;
  const activeTeams =
    isGuestControlled && guestRoster ? guestRoster.teams : persistedTeams;
  const activeTeamMode =
    isGuestControlled && guestRoster ? guestRoster.teamMode : persistedTeamMode;

  const rosterValue = useMemo<PartyRosterContextValue>(
    () => ({
      players: activePlayers,
      teams: activeTeams,
      teamMode: activeTeamMode,
      isGuestControlled,
      setTeamMode,
      history,
      addPlayer,
      removePlayer,
      updatePlayer,
      updateTeamName,
      awardPoints,
      undoLastScore,
      resetScores,
      resetRoster,
      scorekeeperOpen,
      setScorekeeperOpen,
      toolkitOpen,
      toolkitTab,
      openToolkit,
      setToolkitOpen,
      soundEnabled: effectiveSoundEnabled,
      setSoundEnabled,
      toggleSound,
      holidayBannerVisible,
      dismissHolidayBanner,
      setGuestOverlayActive,
      applyGuestPartyRoster,
      syncRoomMembersIntoRoster,
      getSyncedRosterSnapshot,
      rosterSyncVersion,
    }),
    [
      activePlayers,
      activeTeams,
      activeTeamMode,
      isGuestControlled,
      setTeamMode,
      history,
      addPlayer,
      removePlayer,
      updatePlayer,
      updateTeamName,
      awardPoints,
      undoLastScore,
      resetScores,
      resetRoster,
      scorekeeperOpen,
      toolkitOpen,
      toolkitTab,
      openToolkit,
      effectiveSoundEnabled,
      setSoundEnabled,
      toggleSound,
      holidayBannerVisible,
      dismissHolidayBanner,
      setGuestOverlayActive,
      applyGuestPartyRoster,
      syncRoomMembersIntoRoster,
      getSyncedRosterSnapshot,
      rosterSyncVersion,
    ]
  );

  return (
    <PartyRosterContext.Provider value={rosterValue}>
      <PartyTimerProvider
        isGuestControlled={isGuestControlled}
        isGuestControlledRef={isGuestControlledRef}
        soundRef={soundRef}
        onGuestOverlayChangeRef={onGuestOverlayChangeRef}
      >
        {children}
      </PartyTimerProvider>
    </PartyRosterContext.Provider>
  );
}

export function usePartyRoster(): PartyRosterContextValue {
  const ctx = useContext(PartyRosterContext);
  if (!ctx) {
    throw new Error('usePartyRoster must be used within a PartyProvider');
  }
  return ctx;
}

export function usePartyTimerActions(): PartyTimerActionsContextValue {
  const ctx = useContext(PartyTimerActionsContext);
  if (!ctx) {
    throw new Error('usePartyTimerActions must be used within a PartyProvider');
  }
  return ctx;
}

export function usePartyTimerState(): PartyTimerStateContextValue {
  const ctx = useContext(PartyTimerStateContext);
  if (!ctx) {
    throw new Error('usePartyTimerState must be used within a PartyProvider');
  }
  return ctx;
}

/**
 * Compatibility wrapper combining all 3 split contexts during component migration.
 * Components that do not render the 1 Hz timer readout should prefer `usePartyRoster()`
 * or `usePartyTimerActions()` directly to avoid 1 Hz re-renders.
 */
export function useParty(): PartyContextValue {
  const roster = usePartyRoster();
  const timerActions = usePartyTimerActions();
  const timerState = usePartyTimerState();

  const getSyncedPartySnapshot = useCallback((): SyncedPartyState => {
    const r = roster.getSyncedRosterSnapshot();
    const t = timerActions.getSyncedTimerSnapshot();
    return {
      players: r.players,
      teams: r.teams,
      teamMode: r.teamMode,
      timer: t,
    };
  }, [roster, timerActions]);

  const applySyncedPartyState = useCallback(
    (state: SyncedPartyState, clockOffsetMs: number) => {
      roster.applyGuestPartyRoster(state.players, state.teams, state.teamMode);
      timerActions.applySyncedTimerState(state.timer, clockOffsetMs);
    },
    [roster, timerActions]
  );

  return useMemo<PartyContextValue>(
    () => ({
      ...roster,
      ...timerActions,
      ...timerState,
      getSyncedPartySnapshot,
      applySyncedPartyState,
      partySyncVersion: roster.rosterSyncVersion + timerActions.timerSyncVersion,
    }),
    [roster, timerActions, timerState, getSyncedPartySnapshot, applySyncedPartyState]
  );
}
