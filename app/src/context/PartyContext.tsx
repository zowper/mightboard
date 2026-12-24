import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { MarkerColorId, Player, ScoreHistoryEntry, Team } from '../types/game';
import { getNextAvailableColor } from '../utils/colors';
import { playBuzzer, playChime, playClick, playTick } from '../utils/audio';
import { readStorage, writeStorage } from '../utils/storage';

export type ToolkitTab = 'dice' | 'first-player' | 'spinner' | 'coin';

const DEFAULT_TEAMS: Team[] = [
  { id: 'team-a', name: 'Team Cobalt', colorId: 'cobalt' },
  { id: 'team-b', name: 'Team Coral', colorId: 'coral' },
  { id: 'team-c', name: 'Team Emerald', colorId: 'emerald' },
  { id: 'team-d', name: 'Team Marigold', colorId: 'marigold' },
];

const DEFAULT_PLAYERS: Player[] = [
  { id: 'p-1', name: 'Melinda', colorId: 'coral', score: 0, teamId: 'team-a' },
  { id: 'p-2', name: 'Player 2', colorId: 'cobalt', score: 0, teamId: 'team-b' },
  { id: 'p-3', name: 'Player 3', colorId: 'emerald', score: 0, teamId: 'team-a' },
  { id: 'p-4', name: 'Player 4', colorId: 'marigold', score: 0, teamId: 'team-b' },
];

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
  giftGuideOpen: boolean;
  setGiftGuideOpen: (open: boolean) => void;

  // Global Timer
  timerDuration: number;
  timerRemaining: number;
  timerRunning: boolean;
  timerFinished: boolean;
  startTimer: () => void;
  pauseTimer: () => void;
  resetTimer: (newDuration?: number) => void;
  setTimerPreset: (seconds: number, autoStart?: boolean) => void;
  openTimer: (initialSeconds?: number, autoStart?: boolean) => void;

  // Preferences
  soundEnabled: boolean;
  toggleSound: () => void;
  holidayBannerVisible: boolean;
  dismissHolidayBanner: () => void;
}

const PartyContext = createContext<PartyContextValue | null>(null);

export function PartyProvider({ children }: { children: React.ReactNode }) {
  const [players, setPlayers] = useState<Player[]>(() =>
    readStorage<Player[]>('players', DEFAULT_PLAYERS)
  );
  const [teams, setTeams] = useState<Team[]>(() =>
    readStorage<Team[]>('teams', DEFAULT_TEAMS)
  );
  const [teamMode, setTeamModeState] = useState<boolean>(() =>
    readStorage<boolean>('teamMode', false)
  );
  const [history, setHistory] = useState<ScoreHistoryEntry[]>(() =>
    readStorage<ScoreHistoryEntry[]>('scoreHistory', [])
  );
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
  const [giftGuideOpen, setGiftGuideOpen] = useState(false);

  // Global Timer State
  const [timerDuration, setTimerDuration] = useState<number>(60);
  const [timerRemaining, setTimerRemaining] = useState<number>(60);
  const [timerRunning, setTimerRunning] = useState<boolean>(false);
  const [timerFinished, setTimerFinished] = useState<boolean>(false);

  const soundRef = useRef(soundEnabled);
  soundRef.current = soundEnabled;

  // Persist roster & preferences
  useEffect(() => {
    writeStorage('players', players);
  }, [players]);

  useEffect(() => {
    writeStorage('teams', teams);
  }, [teams]);

  useEffect(() => {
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

  // Countdown loop for Global Timer
  useEffect(() => {
    if (!timerRunning) return;

    const interval = window.setInterval(() => {
      setTimerRemaining((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          setTimerFinished(true);
          playBuzzer(soundRef.current);
          return 0;
        }
        const next = prev - 1;
        if (next <= 5) {
          playTick(true, soundRef.current);
        } else if (next <= 10) {
          playTick(false, soundRef.current);
        }
        return next;
      });
    }, 1000);

    return () => window.clearInterval(interval);
  }, [timerRunning]);

  const setTeamMode = useCallback((enabled: boolean) => {
    setTeamModeState(enabled);
  }, []);

  const addPlayer = useCallback((name?: string, colorId?: MarkerColorId) => {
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
  }, []);

  const removePlayer = useCallback((id: string) => {
    setPlayers((prev) => (prev.length <= 1 ? prev : prev.filter((p) => p.id !== id)));
  }, []);

  const updatePlayer = useCallback(
    (id: string, patch: Partial<Pick<Player, 'name' | 'colorId' | 'teamId'>>) => {
      setPlayers((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)));
    },
    []
  );

  const updateTeamName = useCallback((teamId: string, name: string) => {
    setTeams((prev) => prev.map((t) => (t.id === teamId ? { ...t, name } : t)));
  }, []);

  const awardPoints = useCallback((playerId: string, delta: number, reason?: string) => {
    if (delta === 0) return;
    setPlayers((prev) => {
      const target = prev.find((p) => p.id === playerId);
      if (!target) return prev;
      const entry: ScoreHistoryEntry = {
        id: `h-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: Date.now(),
        playerId,
        playerName: target.name,
        delta,
        previousScore: target.score,
        reason,
      };
      setHistory((h) => [entry, ...h].slice(0, 40));
      return prev.map((p) => (p.id === playerId ? { ...p, score: p.score + delta } : p));
    });
    if (delta > 0) {
      playClick(soundRef.current);
    }
  }, []);

  const undoLastScore = useCallback(() => {
    setHistory((prevHistory) => {
      if (prevHistory.length === 0) return prevHistory;
      const [latest, ...rest] = prevHistory;
      setPlayers((prevPlayers) =>
        prevPlayers.map((p) =>
          p.id === latest.playerId ? { ...p, score: latest.previousScore } : p
        )
      );
      return rest;
    });
  }, []);

  const resetScores = useCallback(() => {
    setPlayers((prev) => prev.map((p) => ({ ...p, score: 0 })));
    setHistory([]);
  }, []);

  const resetRoster = useCallback(() => {
    setPlayers(DEFAULT_PLAYERS);
    setTeams(DEFAULT_TEAMS);
    setHistory([]);
  }, []);

  const startTimer = useCallback(() => {
    setTimerFinished(false);
    setTimerRemaining((prev) => {
      if (prev <= 0) {
        return timerDuration;
      }
      return prev;
    });
    setTimerRunning(true);
    playChime(soundRef.current);
  }, [timerDuration]);

  const pauseTimer = useCallback(() => {
    setTimerRunning(false);
  }, []);

  const resetTimer = useCallback(
    (newDuration?: number) => {
      const target = newDuration ?? timerDuration;
      setTimerRunning(false);
      setTimerFinished(false);
      if (newDuration !== undefined) {
        setTimerDuration(newDuration);
      }
      setTimerRemaining(target);
    },
    [timerDuration]
  );

  const setTimerPreset = useCallback((seconds: number, autoStart = false) => {
    const clamped = Math.max(5, Math.min(3600, Math.round(seconds)));
    setTimerDuration(clamped);
    setTimerRemaining(clamped);
    setTimerFinished(false);
    setTimerRunning(autoStart);
    if (autoStart) {
      playChime(soundRef.current);
    }
  }, []);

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

  return (
    <PartyContext.Provider
      value={{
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
        giftGuideOpen,
        setGiftGuideOpen,
        timerDuration,
        timerRemaining,
        timerRunning,
        timerFinished,
        startTimer,
        pauseTimer,
        resetTimer,
        setTimerPreset,
        openTimer,
        soundEnabled,
        toggleSound,
        holidayBannerVisible,
        dismissHolidayBanner,
      }}
    >
      {children}
    </PartyContext.Provider>
  );
}

export function useParty(): PartyContextValue {
  const ctx = useContext(PartyContext);
  if (!ctx) {
    throw new Error('useParty must be used within a PartyProvider');
  }
  return ctx;
}
