import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { MarkerColorId, Player, ScoreHistoryEntry, Team } from '../types/game';
import type { RoomMember, SyncedPartyState } from '../types/room';
import { getNextAvailableColor } from '../utils/colors';
import { playBuzzer, playChime, playClick, playTick, unlockAudio } from '../utils/audio';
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

interface PartyContextValue {
  // Players & Scorekeeper
  players: Player[];
  teams: Team[];
  teamMode: boolean;
  setTeamMode: (enabled: boolean) => void;
  history: ScoreHistoryEntry[];
  addPlayer: (name?: string, colorId?: MarkerColorId) => void;
  removePlayer: (id: string) => void;
  updatePlayer: (id: string, patch: Partial<Pick<Player, 'name' | 'colorId' | 'teamId'>>) => void;
  updateTeamName: (teamId: string, name: string) => void;
  awardPoints: (playerId: string, delta: number, reason?: string) => void;
  undoLastScore: () => void;
  resetScores: () => void;
  resetRoster: () => void;

  // Drawers & Modals
  scorekeeperOpen: boolean;
  setScorekeeperOpen: (open: boolean) => void;
  timerOpen: boolean;
  setTimerOpen: (open: boolean) => void;
  toolkitOpen: boolean;
  toolkitTab: ToolkitTab;
  openToolkit: (tab?: ToolkitTab) => void;
  setToolkitOpen: (open: boolean) => void;

  // Global Timer
  timerDuration: number;
  timerRemaining: number;
  timerRunning: boolean;
  timerFinished: boolean;
  timerEndAtMs: number | null;
  startTimer: () => void;
  pauseTimer: () => void;
  resetTimer: (newDuration?: number) => void;
  setTimerPreset: (seconds: number, autoStart?: boolean) => void;
  openTimer: (initialSeconds?: number, autoStart?: boolean) => void;

  // Preferences
  soundEnabled: boolean;
  setSoundEnabled: (enabled: boolean) => void;
  toggleSound: () => void;
  holidayBannerVisible: boolean;
  dismissHolidayBanner: () => void;

  // Live Multi-Phone Room Sync Bridge
  getSyncedPartySnapshot: () => SyncedPartyState;
  applySyncedPartyState: (state: SyncedPartyState, clockOffsetMs: number) => void;
  syncRoomMembersIntoRoster: (members: RoomMember[]) => void;
  partySyncVersion: number;
}

const PartyContext = createContext<PartyContextValue | null>(null);

export function PartyProvider({ children }: { children: React.ReactNode }) {
  const [players, setPlayers] = useState<Player[]>(loadInitialPlayers);
  const [teams, setTeams] = useState<Team[]>(() =>
    readStorage<Team[]>('teams', DEFAULT_TEAMS)
  );
  const [teamMode, setTeamModeState] = useState<boolean>(() =>
    readStorage<boolean>('teamMode', false)
  );
  const [history, setHistory] = useState<ScoreHistoryEntry[]>(loadInitialHistory);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() =>
    readStorage<boolean>('soundEnabled', true)
  );
  const [holidayBannerVisible, setHolidayBannerVisible] = useState<boolean>(() =>
    readStorage<boolean>('holidayBannerVisible', true)
  );

  // Overlays
  const [scorekeeperOpen, setScorekeeperOpen] = useState(false);
  const [timerOpen, setTimerOpen] = useState(false);
  const [toolkitOpen, setToolkitOpen] = useState(false);
  const [toolkitTab, setToolkitTab] = useState<ToolkitTab>('dice');

  // Global Timer State (with wall-clock endAtMs for cross-phone lockstep sync)
  const [timerDuration, setTimerDuration] = useState<number>(60);
  const [timerRemaining, setTimerRemaining] = useState<number>(60);
  const [timerRunning, setTimerRunning] = useState<boolean>(false);
  const [timerFinished, setTimerFinished] = useState<boolean>(false);
  const [timerEndAtMs, setTimerEndAtMs] = useState<number | null>(null);
  const [partySyncVersion, setPartySyncVersion] = useState<number>(0);

  const soundRef = useRef(soundEnabled);
  soundRef.current = soundEnabled;

  const playersRef = useRef(players);
  playersRef.current = players;
  const historyRef = useRef(history);
  historyRef.current = history;
  const timerEndAtMsRef = useRef(timerEndAtMs);
  timerEndAtMsRef.current = timerEndAtMs;

  // Ref for clock offset when syncing timer as Guest (hostTime - localTime)
  const clockOffsetRef = useRef<number>(0);
  // Track exact references received from Host so Guest mirror never clobbers local storage
  const remotePlayersRef = useRef<Player[] | null>(null);
  const remoteTeamsRef = useRef<Team[] | null>(null);
  const remoteTeamModeRef = useRef<boolean | null>(null);
  const applyingRemoteRef = useRef<boolean>(false);
  const lastTickRemainingRef = useRef<number>(60);

  const bumpSyncVersion = useCallback(() => {
    if (!applyingRemoteRef.current) {
      setPartySyncVersion((v) => v + 1);
    }
  }, []);

  // Persist roster & preferences (skip overwriting local storage while viewing Guest mirror)
  useEffect(() => {
    if (players === remotePlayersRef.current) return;
    writeStorage('players', players);
  }, [players]);

  useEffect(() => {
    if (teams === remoteTeamsRef.current) return;
    writeStorage('teams', teams);
  }, [teams]);

  useEffect(() => {
    if (remoteTeamModeRef.current !== null && teamMode === remoteTeamModeRef.current) {
      remoteTeamModeRef.current = null;
      return;
    }
    writeStorage('teamMode', teamMode);
  }, [teamMode]);

  useEffect(() => {
    writeStorage('scoreHistory', history.slice(0, 40));
  }, [history]);

  useEffect(() => {
    writeStorage('soundEnabled', soundEnabled);
  }, [soundEnabled]);

  useEffect(() => {
    writeStorage('holidayBannerVisible', holidayBannerVisible);
  }, [holidayBannerVisible]);

  // Lockstep wall-clock countdown loop for Global Timer (drift-free across background tabs)
  useEffect(() => {
    if (!timerRunning || !timerEndAtMs) return;

    const tick = () => {
      const hostNow = Date.now() + clockOffsetRef.current;
      const msLeft = timerEndAtMs - hostNow;
      const secsLeft = Math.max(0, Math.ceil(msLeft / 1000));

      if (secsLeft <= 0) {
        setTimerRemaining(0);
        setTimerRunning(false);
        setTimerFinished(true);
        setTimerEndAtMs(null);
        if (lastTickRemainingRef.current > 0) {
          lastTickRemainingRef.current = 0;
          playBuzzer(soundRef.current);
        }
        return;
      }

      if (secsLeft !== lastTickRemainingRef.current) {
        lastTickRemainingRef.current = secsLeft;
        setTimerRemaining(secsLeft);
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
  }, [timerRunning, timerEndAtMs]);

  const setTeamMode = useCallback(
    (enabled: boolean) => {
      setTeamModeState(enabled);
      bumpSyncVersion();
    },
    [bumpSyncVersion]
  );

  const addPlayer = useCallback(
    (name?: string, colorId?: MarkerColorId) => {
      setPlayers((prev) => {
        if (prev.length >= 12) return prev;
        const usedColors = prev.map((p) => p.colorId);
        const nextColor = colorId ?? getNextAvailableColor(usedColors);
        const nextIndex = prev.length + 1;
        const defaultTeamId = prev.length % 2 === 0 ? 'team-a' : 'team-b';
        return [
          ...prev,
          {
            id: `p-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            name: name?.trim() || `Player ${nextIndex}`,
            colorId: nextColor,
            score: 0,
            teamId: defaultTeamId,
          },
        ];
      });
      bumpSyncVersion();
    },
    [bumpSyncVersion]
  );

  const removePlayer = useCallback(
    (id: string) => {
      setPlayers((prev) => (prev.length <= 1 ? prev : prev.filter((p) => p.id !== id)));
      bumpSyncVersion();
    },
    [bumpSyncVersion]
  );

  const updatePlayer = useCallback(
    (id: string, patch: Partial<Pick<Player, 'name' | 'colorId' | 'teamId'>>) => {
      setPlayers((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)));
      bumpSyncVersion();
    },
    [bumpSyncVersion]
  );

  const updateTeamName = useCallback(
    (teamId: string, name: string) => {
      setTeams((prev) => prev.map((t) => (t.id === teamId ? { ...t, name } : t)));
      bumpSyncVersion();
    },
    [bumpSyncVersion]
  );

  const awardPoints = useCallback(
    (playerId: string, delta: number, reason?: string) => {
      if (delta === 0) return;
      const target = playersRef.current.find((p) => p.id === playerId);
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
      const nextPlayers = playersRef.current.map((p) =>
        p.id === playerId ? { ...p, score: p.score + delta } : p
      );
      const nextHistory = [entry, ...historyRef.current].slice(0, 40);

      playersRef.current = nextPlayers;
      historyRef.current = nextHistory;
      setPlayers(nextPlayers);
      setHistory(nextHistory);

      if (delta > 0) {
        playClick(soundRef.current);
      }
      bumpSyncVersion();
    },
    [bumpSyncVersion]
  );

  const undoLastScore = useCallback(() => {
    if (historyRef.current.length === 0) return;
    const [latest, ...rest] = historyRef.current;
    const nextPlayers = playersRef.current.map((p) =>
      p.id === latest.playerId ? { ...p, score: latest.previousScore } : p
    );
    playersRef.current = nextPlayers;
    historyRef.current = rest;
    setPlayers(nextPlayers);
    setHistory(rest);
    bumpSyncVersion();
  }, [bumpSyncVersion]);

  const resetScores = useCallback(() => {
    setPlayers((prev) => prev.map((p) => ({ ...p, score: 0 })));
    setHistory([]);
    bumpSyncVersion();
  }, [bumpSyncVersion]);

  const resetRoster = useCallback(() => {
    setPlayers(DEFAULT_PLAYERS);
    setTeams(DEFAULT_TEAMS);
    setHistory([]);
    bumpSyncVersion();
  }, [bumpSyncVersion]);

  const startTimer = useCallback(() => {
    unlockAudio();
    clockOffsetRef.current = 0;
    const secs = timerRemaining <= 0 ? timerDuration : timerRemaining;
    const endAt = Date.now() + secs * 1000;
    lastTickRemainingRef.current = secs;
    setTimerFinished(false);
    setTimerRemaining(secs);
    setTimerEndAtMs(endAt);
    setTimerRunning(true);
    playChime(soundRef.current);
    bumpSyncVersion();
  }, [timerDuration, timerRemaining, bumpSyncVersion]);

  const pauseTimer = useCallback(() => {
    const endAt = timerEndAtMsRef.current;
    if (endAt !== null) {
      const hostNow = Date.now() + clockOffsetRef.current;
      const exactRemaining = Math.max(0, Math.ceil((endAt - hostNow) / 1000));
      lastTickRemainingRef.current = exactRemaining;
      setTimerRemaining(exactRemaining);
    }
    setTimerRunning(false);
    setTimerEndAtMs(null);
    bumpSyncVersion();
  }, [bumpSyncVersion]);

  const resetTimer = useCallback(
    (newDuration?: number) => {
      clockOffsetRef.current = 0;
      const target = newDuration ?? timerDuration;
      lastTickRemainingRef.current = target;
      setTimerRunning(false);
      setTimerFinished(false);
      setTimerEndAtMs(null);
      if (newDuration !== undefined) {
        setTimerDuration(newDuration);
      }
      setTimerRemaining(target);
      bumpSyncVersion();
    },
    [timerDuration, bumpSyncVersion]
  );

  const setTimerPreset = useCallback(
    (seconds: number, autoStart = false) => {
      clockOffsetRef.current = 0;
      const clamped = Math.max(5, Math.min(3600, Math.round(seconds)));
      lastTickRemainingRef.current = clamped;
      setTimerDuration(clamped);
      setTimerRemaining(clamped);
      setTimerFinished(false);
      if (autoStart) {
        unlockAudio();
        setTimerEndAtMs(Date.now() + clamped * 1000);
        setTimerRunning(true);
        playChime(soundRef.current);
      } else {
        setTimerEndAtMs(null);
        setTimerRunning(false);
      }
      bumpSyncVersion();
    },
    [bumpSyncVersion]
  );

  const openTimer = useCallback(
    (initialSeconds?: number, autoStart = false) => {
      if (initialSeconds !== undefined) {
        setTimerPreset(initialSeconds, autoStart);
      }
      setTimerOpen(true);
    },
    [setTimerPreset]
  );

  const openToolkit = useCallback((tab: ToolkitTab = 'dice') => {
    setToolkitTab(tab);
    setToolkitOpen(true);
  }, []);

  const toggleSound = useCallback(() => {
    setSoundEnabled((prev) => !prev);
  }, []);

  const dismissHolidayBanner = useCallback(() => {
    setHolidayBannerVisible(false);
  }, []);

  // Live Multi-Phone Sync Helpers
  const getSyncedPartySnapshot = useCallback((): SyncedPartyState => {
    return {
      players,
      teams,
      teamMode,
      timer: {
        duration: timerDuration,
        remaining: timerRemaining,
        running: timerRunning,
        finished: timerFinished,
        endAtMs: timerEndAtMs,
        updatedAtMs: Date.now(),
      },
    };
  }, [players, teams, teamMode, timerDuration, timerRemaining, timerRunning, timerFinished, timerEndAtMs]);

  const applySyncedPartyState = useCallback(
    (state: SyncedPartyState, clockOffsetMs: number) => {
      applyingRemoteRef.current = true;
      clockOffsetRef.current = clockOffsetMs;
      remotePlayersRef.current = state.players;
      remoteTeamsRef.current = state.teams;
      remoteTeamModeRef.current = state.teamMode;
      playersRef.current = state.players;
      setPlayers(state.players);
      setTeams(state.teams);
      setTeamModeState(state.teamMode);
      setTimerDuration(state.timer.duration);
      setTimerRunning(state.timer.running);
      setTimerFinished(state.timer.finished);
      setTimerEndAtMs(state.timer.endAtMs);
      if (state.timer.running && state.timer.endAtMs) {
        const hostNow = Date.now() + clockOffsetMs;
        const secs = Math.max(0, Math.ceil((state.timer.endAtMs - hostNow) / 1000));
        lastTickRemainingRef.current = secs;
        setTimerRemaining(secs);
      } else {
        lastTickRemainingRef.current = state.timer.remaining;
        setTimerRemaining(state.timer.remaining);
      }
      applyingRemoteRef.current = false;
    },
    []
  );

  const syncRoomMembersIntoRoster = useCallback(
    (members: RoomMember[]) => {
      if (members.length === 0) return;
      setPlayers((prev) => {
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
        return next;
      });
      bumpSyncVersion();
    },
    [bumpSyncVersion]
  );

  const value = useMemo<PartyContextValue>(
    () => ({
      players,
      teams,
      teamMode,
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
      timerOpen,
      setTimerOpen,
      toolkitOpen,
      toolkitTab,
      openToolkit,
      setToolkitOpen,
      timerDuration,
      timerRemaining,
      timerRunning,
      timerFinished,
      timerEndAtMs,
      startTimer,
      pauseTimer,
      resetTimer,
      setTimerPreset,
      openTimer,
      soundEnabled,
      setSoundEnabled,
      toggleSound,
      holidayBannerVisible,
      dismissHolidayBanner,
      getSyncedPartySnapshot,
      applySyncedPartyState,
      syncRoomMembersIntoRoster,
      partySyncVersion,
    }),
    [
      players,
      teams,
      teamMode,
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
      timerOpen,
      toolkitOpen,
      toolkitTab,
      openToolkit,
      timerDuration,
      timerRemaining,
      timerRunning,
      timerFinished,
      timerEndAtMs,
      startTimer,
      pauseTimer,
      resetTimer,
      setTimerPreset,
      openTimer,
      soundEnabled,
      toggleSound,
      holidayBannerVisible,
      dismissHolidayBanner,
      getSyncedPartySnapshot,
      applySyncedPartyState,
      syncRoomMembersIntoRoster,
      partySyncVersion,
    ]
  );

  return <PartyContext.Provider value={value}>{children}</PartyContext.Provider>;
}

export function useParty(): PartyContextValue {
  const ctx = useContext(PartyContext);
  if (!ctx) {
    throw new Error('useParty must be used within a PartyProvider');
  }
  return ctx;
}
