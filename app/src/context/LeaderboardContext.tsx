import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { LeaderboardEntry } from '../types/leaderboard';

const STORAGE_KEY = 'mightboard:leaderboards:v1';

function readLeaderboardStorage(): LeaderboardEntry[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidEntry);
  } catch {
    return [];
  }
}

function isValidEntry(candidate: unknown): candidate is LeaderboardEntry {
  if (!candidate || typeof candidate !== 'object') return false;
  const obj = candidate as Record<string, unknown>;
  return (
    typeof obj.id === 'string' &&
    typeof obj.gameId === 'string' &&
    typeof obj.date === 'string' &&
    Array.isArray(obj.players) &&
    typeof obj.comment === 'string'
  );
}

export type NewLeaderboardEntry = Omit<LeaderboardEntry, 'id' | 'createdAt' | 'updatedAt'>;

interface ImportResult {
  ok: boolean;
  count: number;
  error?: string;
}

interface LeaderboardContextValue {
  entries: LeaderboardEntry[];
  getEntriesForGame: (gameId: string) => LeaderboardEntry[];
  addEntry: (draft: NewLeaderboardEntry) => LeaderboardEntry;
  updateEntry: (id: string, patch: NewLeaderboardEntry) => void;
  deleteEntry: (id: string) => void;
  exportJson: () => string;
  importJson: (jsonText: string, mode: 'merge' | 'replace') => ImportResult;
  hallOfFameOpen: boolean;
  setHallOfFameOpen: (open: boolean) => void;
}

const LeaderboardContext = createContext<LeaderboardContextValue | null>(null);

export function LeaderboardProvider({ children }: { children: React.ReactNode }) {
  const [entries, setEntries] = useState<LeaderboardEntry[]>(() => readLeaderboardStorage());
  const [hallOfFameOpen, setHallOfFameOpen] = useState(false);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
    } catch {
      // Ignore storage quota errors cleanly
    }
  }, [entries]);

  const getEntriesForGame = useCallback(
    (gameId: string) => entries.filter((e) => e.gameId === gameId),
    [entries]
  );

  const addEntry = useCallback((draft: NewLeaderboardEntry): LeaderboardEntry => {
    const now = Date.now();
    const created: LeaderboardEntry = {
      ...draft,
      id: `lb-${now}-${Math.random().toString(36).slice(2, 7)}`,
      createdAt: now,
      updatedAt: now,
    };
    setEntries((prev) => [created, ...prev]);
    return created;
  }, []);

  const updateEntry = useCallback((id: string, patch: NewLeaderboardEntry) => {
    setEntries((prev) =>
      prev.map((item) =>
        item.id === id
          ? {
              ...item,
              ...patch,
              id: item.id,
              createdAt: item.createdAt,
              updatedAt: Date.now(),
            }
          : item
      )
    );
  }, []);

  const deleteEntry = useCallback((id: string) => {
    setEntries((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const exportJson = useCallback(() => {
    return JSON.stringify(
      {
        app: 'Mightboard Games',
        schemaVersion: 1,
        exportedAt: new Date().toISOString(),
        entries,
      },
      null,
      2
    );
  }, [entries]);

  const importJson = useCallback(
    (jsonText: string, mode: 'merge' | 'replace'): ImportResult => {
      try {
        const parsed = JSON.parse(jsonText);
        const rawList = Array.isArray(parsed)
          ? parsed
          : parsed && Array.isArray(parsed.entries)
            ? parsed.entries
            : null;
        if (!rawList) {
          return { ok: false, count: 0, error: 'File must contain a Mightboard leaderboard backup array.' };
        }
        const valid: LeaderboardEntry[] = rawList
          .filter(isValidEntry)
          .map((item: LeaderboardEntry) => ({
            ...item,
            details: item.details && typeof item.details === 'object' ? item.details : {},
            teamOrGroupScore:
              typeof item.teamOrGroupScore === 'number' ? item.teamOrGroupScore : null,
            createdAt: typeof item.createdAt === 'number' ? item.createdAt : Date.now(),
            updatedAt: typeof item.updatedAt === 'number' ? item.updatedAt : Date.now(),
          }));

        if (valid.length === 0 && rawList.length > 0) {
          return { ok: false, count: 0, error: 'No valid leaderboard entries found in file.' };
        }

        if (mode === 'replace') {
          setEntries(valid);
        } else {
          setEntries((prev) => {
            const byId = new Map<string, LeaderboardEntry>();
            prev.forEach((e) => byId.set(e.id, e));
            valid.forEach((e) => byId.set(e.id, e));
            return Array.from(byId.values()).sort((a, b) => b.createdAt - a.createdAt);
          });
        }
        return { ok: true, count: valid.length };
      } catch {
        return { ok: false, count: 0, error: 'Invalid JSON file — please choose a Mightboard backup.' };
      }
    },
    []
  );

  return (
    <LeaderboardContext.Provider
      value={{
        entries,
        getEntriesForGame,
        addEntry,
        updateEntry,
        deleteEntry,
        exportJson,
        importJson,
        hallOfFameOpen,
        setHallOfFameOpen,
      }}
    >
      {children}
    </LeaderboardContext.Provider>
  );
}

export function useLeaderboard(): LeaderboardContextValue {
  const ctx = useContext(LeaderboardContext);
  if (!ctx) {
    throw new Error('useLeaderboard must be used within a LeaderboardProvider');
  }
  return ctx;
}
