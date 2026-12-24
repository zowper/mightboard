import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  BookmarkCheck,
  CheckCircle2,
  Eye,
  EyeOff,
  Grid3X3,
  Layers,
  Pause,
  Play,
  Radio,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Timer,
  XCircle,
} from 'lucide-react';
import type { GameCompanionProps } from '../../types/game';
import { PrivacyCurtain } from '../../components/PrivacyCurtain';
import { TimerWidget, formatTimerClock } from '../../components/TimerWidget';
import { useLeaderboard } from '../../context/LeaderboardContext';
import { useGameSync } from '../../hooks/useGameSync';
import { playBuzzer, playChime, playClick, playTick } from '../../utils/audio';
import {
  CROSS_CLUES_MODES,
  CROSS_CLUES_WORDS,
  getCrossCluesRank,
  type CrossCluesGridSize,
} from '../data/cross-clues';

const COL_LETTERS = ['A', 'B', 'C', 'D', 'E'] as const;

type CellStatus = 'open' | 'solved' | 'missed';

interface CellData {
  coord: string;
  colIndex: number;
  rowIndex: number;
  status: CellStatus;
  clueWord?: string;
}

interface BoardState {
  size: CrossCluesGridSize;
  colWords: string[];
  rowWords: string[];
  cells: Record<string, CellData>;
  coordDeck: string[];
  seed: number;
}

interface SyncedInlineTimer {
  running: boolean;
  endAtMs: number | null;
  remainingSeconds: number;
  totalSeconds: number;
  finished: boolean;
}

interface CrossCluesPublicState {
  size: CrossCluesGridSize;
  colWords: string[];
  rowWords: string[];
  cells: Record<string, CellData>;
  remainingOpenCount: number;
  twoCardHand: boolean;
  gameEnded: boolean;
  endedByTimer: boolean;
  revealMissed: boolean;
  usedClues: string[];
  seed: number;
  timer: SyncedInlineTimer;
}

interface AssignedCoordinateView {
  coord: string;
  colWord: string;
  rowWord: string;
}

interface CrossCluesPrivateState {
  coords: AssignedCoordinateView[];
  unassignedCount: number;
}

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function createBoard(size: CrossCluesGridSize): BoardState {
  const picked = shuffleArray(CROSS_CLUES_WORDS).slice(0, size * 2);
  const colWords = picked.slice(0, size);
  const rowWords = picked.slice(size, size * 2);

  const cells: Record<string, CellData> = {};
  const allCoords: string[] = [];

  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      const coord = `${COL_LETTERS[c]}${r + 1}`;
      allCoords.push(coord);
      cells[coord] = {
        coord,
        colIndex: c,
        rowIndex: r,
        status: 'open',
      };
    }
  }

  return {
    size,
    colWords,
    rowWords,
    cells,
    coordDeck: shuffleArray(allCoords),
    seed: Date.now(),
  };
}

function createInitialTimer(size: CrossCluesGridSize): SyncedInlineTimer {
  const secs = CROSS_CLUES_MODES[size].timerSeconds;
  return {
    running: false,
    endAtMs: null,
    remainingSeconds: secs,
    totalSeconds: secs,
    finished: false,
  };
}

const CrossCluesCompanion: React.FC<GameCompanionProps> = ({
  game,
  players,
  openTimer,
  soundEnabled,
}) => {
  const sync = useGameSync<CrossCluesPublicState, CrossCluesPrivateState>(game.id);
  const { addEntry } = useLeaderboard();

  const [board, setBoard] = useState<BoardState>(() => createBoard(4));
  const [twoCardHand, setTwoCardHand] = useState<boolean>(
    () => players.length > 0 && players.length <= 3
  );
  const [curtainMode, setCurtainMode] = useState<'hold' | 'tap'>('hold');
  const [selectedCellCoord, setSelectedCellCoord] = useState<string | null>(null);
  const [cellClueInput, setCellClueInput] = useState('');
  const [secretClueInput, setSecretClueInput] = useState('');
  const [usedClues, setUsedClues] = useState<string[]>([]);
  const [gameEnded, setGameEnded] = useState(false);
  const [endedByTimer, setEndedByTimer] = useState(false);
  const [revealMissed, setRevealMissed] = useState(false);
  const [savedToLeaderboard, setSavedToLeaderboard] = useState(false);

  // Live Multi-Phone state (Host assigns disjoint secret coordinates per connected member)
  const [assignments, setAssignments] = useState<Record<string, string[]>>({});
  const [liveTimer, setLiveTimer] = useState<SyncedInlineTimer>(() => createInitialTimer(4));
  const [hideMySecret, setHideMySecret] = useState(false);

  // Clock-skew-proof display seconds for Guests when timer is running
  const [guestDisplaySeconds, setGuestDisplaySeconds] = useState<number>(300);
  const guestTimerAnchorRef = useRef<{ remaining: number; receivedAt: number; running: boolean }>({
    remaining: 300,
    receivedAt: Date.now(),
    running: false,
  });

  const soundRef = useRef(soundEnabled);
  soundRef.current = soundEnabled;

  // Host inline synced timer tick (pure state updates; side effects outside updater)
  useEffect(() => {
    if (!sync.isLiveRoom || !sync.isHost || !liveTimer.running || !liveTimer.endAtMs) return;
    const endAt = liveTimer.endAtMs;
    let lastSec = liveTimer.remainingSeconds;
    const id = window.setInterval(() => {
      const rem = Math.max(0, Math.ceil((endAt - Date.now()) / 1000));
      if (rem <= 0) {
        window.clearInterval(id);
        setLiveTimer((prev) =>
          prev.running
            ? { ...prev, running: false, endAtMs: null, remainingSeconds: 0, finished: true }
            : prev
        );
        if (lastSec > 0) {
          lastSec = 0;
          playBuzzer(soundRef.current);
        }
        setEndedByTimer(true);
        setGameEnded(true);
        return;
      }
      if (rem !== lastSec) {
        lastSec = rem;
        setLiveTimer((prev) =>
          prev.running && prev.remainingSeconds !== rem ? { ...prev, remainingSeconds: rem } : prev
        );
        if (rem <= 5) playTick(true, soundRef.current);
        else if (rem <= 10) playTick(false, soundRef.current);
      }
    }, 250);
    return () => window.clearInterval(id);
  }, [sync.isLiveRoom, sync.isHost, liveTimer.running, liveTimer.endAtMs]);

  // Guest synced timer anchor & local 1s tick
  useEffect(() => {
    if (!sync.isGuest || !sync.publicState?.timer) return;
    const t = sync.publicState.timer;
    guestTimerAnchorRef.current = {
      remaining: t.remainingSeconds,
      receivedAt: Date.now(),
      running: t.running,
    };
    setGuestDisplaySeconds(t.remainingSeconds);

    if (!t.running) return;
    const id = window.setInterval(() => {
      const anchor = guestTimerAnchorRef.current;
      if (!anchor.running) return;
      const elapsed = Math.floor((Date.now() - anchor.receivedAt) / 1000);
      setGuestDisplaySeconds(Math.max(0, anchor.remaining - elapsed));
    }, 250);
    return () => window.clearInterval(id);
  }, [
    sync.isGuest,
    sync.publicState?.timer?.running,
    sync.publicState?.timer?.remainingSeconds,
    sync.publicState?.timer?.endAtMs,
  ]);

  // Host: Keep per-member disjoint coordinate assignments topped up whenever board, members, or hand size changes
  useEffect(() => {
    if (!sync.isLiveRoom || !sync.isHost) return;
    const targetHandSize = twoCardHand ? 2 : 1;

    setAssignments((prev) => {
      const memberIds = sync.members.map((m) => m.id);
      const next: Record<string, string[]> = {};
      const claimed = new Set<string>();

      // Preserve existing still-open assignments for currently connected members
      memberIds.forEach((mid) => {
        const existing = (prev[mid] ?? []).filter(
          (coord) => board.cells[coord]?.status === 'open' && !claimed.has(coord)
        );
        const trimmed = existing.slice(0, targetHandSize);
        trimmed.forEach((c) => claimed.add(c));
        next[mid] = trimmed;
      });

      // Fill any member slots from remaining unassigned open coordinates in shuffled deck order
      const unassignedPool = board.coordDeck.filter(
        (coord) => board.cells[coord]?.status === 'open' && !claimed.has(coord)
      );
      let poolIdx = 0;

      // Round-robin fill so everyone gets at least 1 card before anyone gets a 2nd
      for (let slot = 0; slot < targetHandSize; slot += 1) {
        for (const mid of memberIds) {
          if (next[mid].length <= slot && poolIdx < unassignedPool.length) {
            const coord = unassignedPool[poolIdx];
            poolIdx += 1;
            next[mid] = [...next[mid], coord];
            claimed.add(coord);
          }
        }
      }

      if (JSON.stringify(prev) === JSON.stringify(next)) return prev;
      return next;
    });
  }, [sync.isLiveRoom, sync.isHost, sync.members, board.cells, board.coordDeck, twoCardHand]);

  const resolveCoordinate = useCallback(
    (coord: string, status: CellStatus, clueWord?: string) => {
      const cleanedClue = clueWord?.trim();
      setBoard((prev) => {
        const existing = prev.cells[coord];
        if (!existing) return prev;
        return {
          ...prev,
          cells: {
            ...prev.cells,
            [coord]: {
              ...existing,
              status,
              clueWord:
                status === 'solved' ? cleanedClue || existing.clueWord : undefined,
            },
          },
        };
      });

      // Official rule: clues cannot be reused (including missed clues!)
      if (cleanedClue && status !== 'open') {
        setUsedClues((prev) => {
          const lower = cleanedClue.toLowerCase();
          if (prev.some((w) => w.toLowerCase() === lower)) return prev;
          return [...prev, cleanedClue];
        });
      }

      if (status === 'solved') {
        playChime(soundRef.current);
      } else if (status === 'missed') {
        playBuzzer(soundRef.current);
      } else {
        playClick(soundRef.current);
      }
    },
    []
  );

  // Host: Listen for Guest actions ('next-coordinate' / 'claim-solved')
  useEffect(() => {
    if (!sync.isLiveRoom || !sync.isHost) return;
    sync.onAction((from, type, payload) => {
      const data = (payload ?? {}) as {
        coord?: string;
        outcome?: 'solved' | 'missed';
        clueWord?: string;
      };
      if (type === 'claim-solved' || type === 'next-coordinate') {
        const memberCoords = assignments[from.id] ?? [];
        const targetCoord =
          data.coord && memberCoords.includes(data.coord)
            ? data.coord
            : memberCoords[0];
        if (!targetCoord) return;
        const outcome: CellStatus =
          type === 'claim-solved'
            ? 'solved'
            : data.outcome === 'missed'
              ? 'missed'
              : 'solved';
        resolveCoordinate(targetCoord, outcome, data.clueWord);
      }
    });
  }, [sync.isLiveRoom, sync.isHost, sync.onAction, assignments, resolveCoordinate]);

  // Host: Publish public grid + strictly private per-member coordinates
  useEffect(() => {
    if (!sync.isLiveRoom || !sync.isHost) return;

    const openCoords = Object.values(board.cells).filter((c) => c.status === 'open');
    const assignedCount = Object.values(assignments).reduce(
      (sum, list) => sum + list.length,
      0
    );
    const unassignedCount = Math.max(0, openCoords.length - assignedCount);

    const publicState: CrossCluesPublicState = {
      size: board.size,
      colWords: board.colWords,
      rowWords: board.rowWords,
      cells: board.cells,
      remainingOpenCount: openCoords.length,
      twoCardHand,
      gameEnded,
      endedByTimer,
      revealMissed,
      usedClues,
      seed: board.seed,
      timer: liveTimer,
    };

    const privateMap: Record<string, CrossCluesPrivateState | null> = {};
    sync.members.forEach((m) => {
      const coords = (assignments[m.id] ?? [])
        .filter((coord) => board.cells[coord]?.status === 'open')
        .map((coord) => {
          const cell = board.cells[coord];
          return {
            coord,
            colWord: board.colWords[cell.colIndex],
            rowWord: board.rowWords[cell.rowIndex],
          };
        });
      privateMap[m.id] = { coords, unassignedCount };
    });

    sync.publishState(publicState, privateMap);
  }, [
    sync.isLiveRoom,
    sync.isHost,
    sync.members,
    sync.publishState,
    board,
    assignments,
    twoCardHand,
    gameEnded,
    endedByTimer,
    revealMissed,
    usedClues,
    liveTimer,
  ]);

  // Unified display values (Guest reads publicState; Host/Solo reads local state)
  const viewSize = sync.isGuest ? sync.publicState?.size ?? 4 : board.size;
  const viewColWords = sync.isGuest ? sync.publicState?.colWords ?? [] : board.colWords;
  const viewRowWords = sync.isGuest ? sync.publicState?.rowWords ?? [] : board.rowWords;
  const viewCells = sync.isGuest ? sync.publicState?.cells ?? {} : board.cells;
  const viewGameEnded = sync.isGuest ? sync.publicState?.gameEnded ?? false : gameEnded;
  const viewEndedByTimer = sync.isGuest ? sync.publicState?.endedByTimer ?? false : endedByTimer;
  const viewRevealMissed = sync.isGuest ? sync.publicState?.revealMissed ?? false : revealMissed;
  const viewUsedClues = sync.isGuest ? sync.publicState?.usedClues ?? [] : usedClues;
  const viewTimer = sync.isGuest
    ? sync.publicState?.timer ?? createInitialTimer(viewSize)
    : liveTimer;
  const viewTimerSeconds = sync.isGuest ? guestDisplaySeconds : liveTimer.remainingSeconds;

  const modeConfig = CROSS_CLUES_MODES[viewSize];

  const { solvedCount, missedCount, openCount } = useMemo(() => {
    let solved = 0;
    let missed = 0;
    let open = 0;
    Object.values(viewCells).forEach((cell) => {
      if (cell.status === 'solved') solved += 1;
      else if (cell.status === 'missed') missed += 1;
      else open += 1;
    });
    return { solvedCount: solved, missedCount: missed, openCount: open };
  }, [viewCells]);

  // Solo mode deck helpers
  const remainingOpenDeck = useMemo(
    () => board.coordDeck.filter((coord) => board.cells[coord]?.status === 'open'),
    [board.coordDeck, board.cells]
  );

  const activeSoloHandCoords = useMemo(() => {
    const handSize = twoCardHand ? 2 : 1;
    return remainingOpenDeck.slice(0, handSize);
  }, [remainingOpenDeck, twoCardHand]);

  const isBoardComplete = (Object.keys(viewCells).length > 0 && openCount === 0) || viewGameEnded;
  const rank = getCrossCluesRank(viewSize, solvedCount);

  const isDuplicateClue = useCallback(
    (raw: string) => {
      const cleaned = raw.trim().toLowerCase();
      if (!cleaned) return false;
      return viewUsedClues.some((c) => c.toLowerCase() === cleaned);
    },
    [viewUsedClues]
  );

  const startNewBoard = (size: CrossCluesGridSize) => {
    setBoard(createBoard(size));
    setAssignments({});
    setLiveTimer(createInitialTimer(size));
    setSelectedCellCoord(null);
    setCellClueInput('');
    setSecretClueInput('');
    setUsedClues([]);
    setGameEnded(false);
    setEndedByTimer(false);
    setRevealMissed(false);
    setSavedToLeaderboard(false);
    playChime(soundEnabled);
  };

  const handleSaveToLeaderboard = () => {
    if (savedToLeaderboard) return;
    const gridSizeLabel =
      viewSize === 3
        ? 'Express 3×3 (9)'
        : viewSize === 4
          ? 'Classic 4×4 (16)'
          : 'Expert 5×5 (25)';
    addEntry({
      gameId: game.id,
      date: new Date().toISOString().slice(0, 10),
      players: players.map((p) => ({
        name: p.name,
        score: solvedCount,
        isWinner: rank.tier !== 'Failed',
      })),
      teamOrGroupScore: solvedCount,
      denominator: modeConfig.totalCells,
      details: {
        gridSize: gridSizeLabel,
        timeRemaining: sync.isLiveRoom ? `${formatTimerClock(viewTimerSeconds)} left` : '',
      },
      comment: `${rank.tier} (${solvedCount}/${modeConfig.totalCells}) on ${modeConfig.label}!`,
    });
    setSavedToLeaderboard(true);
    playChime(soundEnabled);
  };

  const toggleLiveTimer = () => {
    if (liveTimer.running) {
      setLiveTimer((prev) => ({
        ...prev,
        running: false,
        endAtMs: null,
      }));
      playClick(soundEnabled);
    } else {
      const startFrom = liveTimer.remainingSeconds > 0 ? liveTimer.remainingSeconds : liveTimer.totalSeconds;
      setLiveTimer((prev) => ({
        ...prev,
        running: true,
        finished: false,
        remainingSeconds: startFrom,
        endAtMs: Date.now() + startFrom * 1000,
      }));
      playChime(soundEnabled);
    }
  };

  const resetLiveTimer = () => {
    setLiveTimer(createInitialTimer(board.size));
    playClick(soundEnabled);
  };

  const cycleToNextOpenCard = () => {
    if (remainingOpenDeck.length <= 1) return;
    setBoard((prev) => {
      const front = remainingOpenDeck[0];
      const nextDeck = prev.coordDeck.filter((c) => c !== front);
      nextDeck.push(front);
      return {
        ...prev,
        coordDeck: nextDeck,
      };
    });
    setSecretClueInput('');
    playClick(soundEnabled);
  };

  const handleCellClick = (coord: string) => {
    if (sync.isGuest) return;
    playClick(soundEnabled);
    if (selectedCellCoord === coord) {
      setSelectedCellCoord(null);
      setCellClueInput('');
      return;
    }
    setSelectedCellCoord(coord);
    setCellClueInput(board.cells[coord]?.clueWord ?? '');
  };

  const handleMyLiveCoordAction = (coord: string, outcome: 'solved' | 'missed') => {
    const trimmedClue = secretClueInput.trim();
    if (sync.isGuest) {
      sync.sendAction('next-coordinate', {
        coord,
        outcome,
        clueWord: trimmedClue || undefined,
      });
      setSecretClueInput('');
      playClick(soundEnabled);
    } else {
      resolveCoordinate(coord, outcome, trimmedClue);
      setSecretClueInput('');
    }
  };

  const selectedCell = !sync.isGuest && selectedCellCoord ? board.cells[selectedCellCoord] : null;
  const myLivePrivate = sync.myPrivate;

  return (
    <div className="space-y-5">
      {/* Top Mode & Progress Bar (Host controls vs Guest live header) */}
      <div className="cardstock-card rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        {sync.isGuest ? (
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="px-3.5 py-1.5 rounded-xl text-xs font-extrabold bg-[#0F766E] text-white">
              {modeConfig.label}
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
              <Radio className="w-3.5 h-3.5 animate-pulse" />
              Live Table • Your Secret Card Below
            </span>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2">
              {([3, 4, 5] as CrossCluesGridSize[]).map((size) => {
                const cfg = CROSS_CLUES_MODES[size];
                const active = board.size === size;
                return (
                  <button
                    key={size}
                    type="button"
                    onClick={() => startNewBoard(size)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-extrabold border transition ${
                      active
                        ? 'bg-[#0F766E] text-white border-[#0F766E] shadow-xs'
                        : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#F5EFE6]'
                    }`}
                  >
                    {cfg.label}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setTwoCardHand((v) => !v);
                  playClick(soundEnabled);
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition ${
                  twoCardHand
                    ? 'bg-[#EFF6FF] text-[#1E40AF] border-[#BFDBFE]'
                    : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#F5EFE6]'
                }`}
                title="Official 2–3 player rule: hold 2 coordinates at a time"
              >
                <Layers className="w-3.5 h-3.5" />
                {twoCardHand ? '2-Card Hand (2–3p)' : '1-Card Hand (4+p)'}
              </button>

              <button
                type="button"
                onClick={() => openTimer(modeConfig.timerSeconds, true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
              >
                <Timer className="w-3.5 h-3.5 text-[#0D9488]" />
                {modeConfig.timerSeconds / 60}m Drawer
              </button>

              <button
                type="button"
                onClick={() => startNewBoard(board.size)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-[#0F766E] hover:bg-[#115E59] transition"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                New Grid
              </button>
            </div>
          </>
        )}
      </div>

      {/* End-of-Game Co-op Rank Banner */}
      {isBoardComplete && (
        <div
          className="rounded-2xl border-2 p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4"
          style={{
            backgroundColor: rank.badgeBg,
            borderColor: rank.borderHex,
          }}
        >
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-white border border-[#E5DFD3] flex items-center justify-center shrink-0">
              <Award className="w-6 h-6" style={{ color: rank.badgeText }} />
            </div>
            <div>
              <span
                className="text-xs font-extrabold uppercase tracking-wider"
                style={{ color: rank.badgeText }}
              >
                {viewEndedByTimer ? "Time's Up! • " : ''}
                {modeConfig.label} Final Rank • {solvedCount} / {modeConfig.totalCells} Solved
              </span>
              <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1F2430]">
                {rank.tier} — {rank.headline}
              </h3>
              <p className="text-sm text-[#525B6E] mt-0.5">{rank.description}</p>
            </div>
          </div>

          {!sync.isGuest && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleSaveToLeaderboard}
                disabled={savedToLeaderboard}
                className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold transition ${
                  savedToLeaderboard
                    ? 'bg-white text-[#065F46] border border-[#A7F3D0] cursor-default'
                    : 'bg-[#047857] hover:bg-[#065F46] text-white shadow-xs'
                }`}
              >
                <BookmarkCheck className="w-3.5 h-3.5" />
                {savedToLeaderboard ? 'Saved to Leaderboard' : 'Save to Leaderboard'}
              </button>
              {openCount > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setGameEnded(false);
                    setEndedByTimer(false);
                    playClick(soundEnabled);
                  }}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
                >
                  Keep Playing (Untimed)
                </button>
              )}
              {missedCount > 0 && (
                <button
                  type="button"
                  onClick={() => setRevealMissed((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
                >
                  <Eye className="w-3.5 h-3.5" />
                  {revealMissed ? 'Hide Missed Cells' : `Reveal ${missedCount} Missed`}
                </button>
              )}
              <button
                type="button"
                onClick={() => startNewBoard(board.size)}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-[#0F766E] hover:bg-[#115E59] transition"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Play Next Grid
              </button>
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Left: Live Code-Word Grid */}
        <div className="xl:col-span-7 space-y-4">
          <div className="cardstock-card rounded-2xl overflow-hidden">
            <div className="h-2 w-full bg-[#0D9488]" />
            <div className="p-4 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <div>
                  <h3 className="font-display text-lg font-bold text-[#1F2430] flex items-center gap-2">
                    <Grid3X3 className="w-4 h-4 text-[#0D9488]" />
                    {modeConfig.label} Code-Word Grid
                  </h3>
                  <p className="text-xs text-[#525B6E]">
                    {sync.isGuest
                      ? 'Shared live table grid — updates instantly as clues are solved!'
                      : 'Tap any cell to mark Solved (and optionally log the clue) or Discard Missed.'}
                  </p>
                </div>

                <div className="flex items-center gap-2 text-xs font-extrabold">
                  <span className="px-2.5 py-1 rounded-full bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0] tabular-nums">
                    Solved: {solvedCount}
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-[#FFF1F2] text-[#9F1239] border border-[#FECDD3] tabular-nums">
                    Missed: {missedCount}
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-[#FAF7F2] text-[#525B6E] border border-[#E5DFD3] tabular-nums">
                    Open: {openCount}
                  </span>
                </div>
              </div>

              {viewColWords.length === 0 ? (
                <div className="whiteboard-frame rounded-2xl p-10 text-center">
                  <p className="font-display text-xl font-bold text-[#1F2430]">
                    Syncing Code-Word Grid from Host…
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto pb-1">
                  <div
                    className="grid gap-1.5 sm:gap-2 min-w-[340px]"
                    style={{
                      gridTemplateColumns: `minmax(76px, 0.95fr) repeat(${viewSize}, minmax(0, 1fr))`,
                    }}
                  >
                    {/* Top-left corner cell */}
                    <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] flex flex-col items-center justify-center p-2 text-center">
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#525B6E]">
                        Axis
                      </span>
                      <span className="font-display text-xs font-extrabold text-[#0F766E]">
                        A–{COL_LETTERS[viewSize - 1]} × 1–{viewSize}
                      </span>
                    </div>

                    {/* Column Headers */}
                    {viewColWords.map((word, cIdx) => (
                      <div
                        key={`col-${COL_LETTERS[cIdx]}`}
                        className="rounded-xl bg-[#F0FDFA] border border-[#99F6E4] px-1.5 py-2.5 text-center flex flex-col items-center justify-center"
                      >
                        <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-[#0F766E] text-white text-xs font-extrabold mb-1">
                          {COL_LETTERS[cIdx]}
                        </span>
                        <span className="text-xs sm:text-sm font-extrabold text-[#115E59] leading-tight break-words">
                          {word}
                        </span>
                      </div>
                    ))}

                    {/* Grid Rows */}
                    {viewRowWords.map((rowWord, rIdx) => (
                      <React.Fragment key={`row-${rIdx + 1}`}>
                        {/* Row Header */}
                        <div className="rounded-xl bg-[#FFFBEB] border border-[#FDE68A] px-2 py-2.5 flex flex-col items-center justify-center text-center">
                          <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-[#B45309] text-white text-xs font-extrabold mb-1">
                            {rIdx + 1}
                          </span>
                          <span className="text-xs sm:text-sm font-extrabold text-[#92400E] leading-tight break-words">
                            {rowWord}
                          </span>
                        </div>

                        {/* Cells */}
                        {viewColWords.map((_, cIdx) => {
                          const coord = `${COL_LETTERS[cIdx]}${rIdx + 1}`;
                          const cell = viewCells[coord];
                          if (!cell) return null;
                          const isSelected = !sync.isGuest && selectedCellCoord === coord;

                          const showAsMissed = cell.status === 'missed' && viewRevealMissed;
                          const isSolved = cell.status === 'solved';

                          return (
                            <button
                              key={coord}
                              type="button"
                              disabled={sync.isGuest}
                              onClick={() => handleCellClick(coord)}
                              className={`min-h-[64px] sm:min-h-[76px] rounded-xl border-2 p-1.5 flex flex-col items-center justify-center text-center transition disabled:cursor-default ${
                                isSolved
                                  ? 'bg-[#ECFDF5] border-[#059669] text-[#065F46]'
                                  : showAsMissed
                                    ? 'bg-[#FFF1F2] border-[#E11D48] text-[#9F1239]'
                                    : isSelected
                                      ? 'bg-[#EFF6FF] border-[#2563EB] text-[#1E40AF] shadow-xs'
                                      : 'bg-white border-[#E5DFD3] text-[#1F2430] hover:border-[#0D9488] hover:bg-[#FAF7F2]'
                              }`}
                            >
                              <span className="text-[11px] font-extrabold tracking-wide opacity-75">
                                {coord}
                              </span>

                              {isSolved ? (
                                <>
                                  <CheckCircle2 className="w-4 h-4 text-[#059669] mt-0.5" />
                                  {cell.clueWord && (
                                    <span className="text-[11px] font-bold leading-tight mt-0.5 line-clamp-1 max-w-full">
                                      {cell.clueWord}
                                    </span>
                                  )}
                                </>
                              ) : showAsMissed ? (
                                <XCircle className="w-4 h-4 text-[#E11D48] mt-0.5" />
                              ) : (
                                <span className="text-[10px] font-semibold text-[#525B6E] mt-0.5">
                                  Open
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </React.Fragment>
                    ))}
                  </div>
                </div>
              )}

              {/* Inline Cell Action Drawer (Host/Solo only) */}
              {selectedCell && (
                <div className="mt-4 rounded-xl bg-[#FAF7F2] border-2 border-[#D3C9B8] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <div>
                      <span className="text-xs font-extrabold uppercase tracking-wider text-[#0F766E]">
                        Cell {selectedCell.coord}
                      </span>
                      <p className="text-sm font-bold text-[#1F2430]">
                        {board.colWords[selectedCell.colIndex]} ×{' '}
                        {board.rowWords[selectedCell.rowIndex]}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedCellCoord(null)}
                      className="text-xs font-bold text-[#525B6E] hover:text-[#1F2430]"
                    >
                      Close
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={cellClueInput}
                      onChange={(e) => setCellClueInput(e.target.value)}
                      placeholder="Optional clue word (e.g. Vet)..."
                      className="flex-1 min-w-[180px] px-3 py-2 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#0D9488]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        resolveCoordinate(selectedCell.coord, 'solved', cellClueInput);
                        setSelectedCellCoord(null);
                        setCellClueInput('');
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#047857] hover:bg-[#065F46] transition"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Mark Solved
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        resolveCoordinate(selectedCell.coord, 'missed', cellClueInput);
                        setSelectedCellCoord(null);
                        setCellClueInput('');
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#BE123C] hover:bg-[#9F1239] transition"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      Discard Missed
                    </button>
                    {selectedCell.status !== 'open' && (
                      <button
                        type="button"
                        onClick={() => {
                          resolveCoordinate(selectedCell.coord, 'open');
                          setSelectedCellCoord(null);
                          setCellClueInput('');
                        }}
                        className="px-3 py-2 rounded-xl text-xs font-bold text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
                      >
                        Reset Open
                      </button>
                    )}
                  </div>
                  {isDuplicateClue(cellClueInput) && (
                    <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-bold text-[#B45309]">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      Heads up: &ldquo;{cellClueInput.trim()}&rdquo; was already used this game (official rule: no reused clues!).
                    </p>
                  )}
                </div>
              )}

              {/* Used Clues Tracker (Official Rule: No Reused Clues) */}
              {viewUsedClues.length > 0 && (
                <div className="mt-4 pt-3.5 border-t border-[#E5DFD3]">
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E] mb-2">
                    Used Clues — Cannot Reuse ({viewUsedClues.length})
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {viewUsedClues.map((clue) => (
                      <span
                        key={clue}
                        className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#FAF7F2] text-[#1F2430] border border-[#D3C9B8]"
                      >
                        {clue}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Score Rank Reference & Finish Game Button */}
              <div className="mt-4 pt-4 border-t border-[#E5DFD3] flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-[#525B6E] flex flex-wrap items-center gap-2">
                  <span className="font-extrabold text-[#1F2430]">Rank Guide:</span>
                  <span>Avg {modeConfig.thresholds.average}+</span>
                  <span>•</span>
                  <span>Good {modeConfig.thresholds.good}+</span>
                  <span>•</span>
                  <span className="font-bold text-[#047857]">
                    Awesome {modeConfig.thresholds.awesome}+
                  </span>
                </div>

                {!sync.isGuest && !isBoardComplete && (
                  <button
                    type="button"
                    onClick={() => {
                      setGameEnded(true);
                      playChime(soundEnabled);
                    }}
                    className="px-3.5 py-2 rounded-xl text-xs font-bold text-[#1F2430] bg-[#F5EFE6] border border-[#D3C9B8] hover:bg-[#EAE1D3] transition"
                  >
                    Finish &amp; Grade Team
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Right: Secret Coordinate Panel (Live Multi-Phone personal card OR Solo PrivacyCurtain) + Timer */}
        <div className="xl:col-span-5 space-y-4">
          {sync.isLiveRoom ? (
            /* LIVE TABLE MODE: Each phone (Host AND Guests) sees ONLY their own private coordinate(s)! */
            <div className="cardstock-card rounded-2xl overflow-hidden">
              <div className="h-2 w-full bg-[#0F766E]" />
              <div className="p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#F0FDFA] text-[#115E59] border border-[#99F6E4]">
                    <ShieldAlert className="w-3.5 h-3.5" />
                    {sync.me?.name ? `${sync.me.name}'s Private Hand` : 'Your Private Hand'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setHideMySecret((v) => !v)}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#525B6E] hover:text-[#1F2430]"
                  >
                    {hideMySecret ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                    {hideMySecret ? 'Show Card' : 'Shield Screen'}
                  </button>
                </div>

                {!myLivePrivate || myLivePrivate.coords.length === 0 ? (
                  <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] p-6 text-center">
                    <p className="font-display text-lg font-bold text-[#1F2430]">
                      {isBoardComplete
                        ? 'All Coordinates Played!'
                        : 'No Open Coordinates Left to Deal'}
                    </p>
                    <p className="text-xs text-[#525B6E] mt-1">
                      Help teammates guess their remaining coordinates on the grid!
                    </p>
                  </div>
                ) : hideMySecret ? (
                  <div className="rounded-xl border-2 border-dashed border-[#D3C9B8] bg-[#FAF7F2] p-8 text-center">
                    <EyeOff className="w-7 h-7 text-[#525B6E] mx-auto mb-2" />
                    <p className="text-sm font-bold text-[#1F2430] mb-3">
                      Your secret coordinate is shielded
                    </p>
                    <button
                      type="button"
                      onClick={() => setHideMySecret(false)}
                      className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#0F766E] hover:bg-[#115E59] transition"
                    >
                      Tap to Reveal My Coordinate
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <input
                      type="text"
                      value={secretClueInput}
                      onChange={(e) => setSecretClueInput(e.target.value)}
                      placeholder="Optional clue word to record when solved..."
                      className="w-full px-3 py-2 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#0D9488]"
                    />

                    {myLivePrivate.coords.map((item, idx) => (
                      <div
                        key={item.coord}
                        className="rounded-xl bg-[#FAF7F2] border-2 border-[#99F6E4] p-4 text-center"
                      >
                        {myLivePrivate.coords.length > 1 && (
                          <span className="text-[11px] font-bold uppercase tracking-wider text-[#525B6E]">
                            Secret Card {idx + 1}
                          </span>
                        )}
                        <div className="font-display text-4xl font-extrabold text-[#0F766E] tracking-tight my-1">
                          {item.coord}
                        </div>
                        <div className="flex flex-wrap items-center justify-center gap-2 text-sm font-extrabold text-[#1F2430] mb-3.5">
                          <span className="px-3 py-1 rounded-lg bg-[#F0FDFA] text-[#115E59] border border-[#99F6E4]">
                            {item.colWord}
                          </span>
                          <span className="text-[#525B6E]">×</span>
                          <span className="px-3 py-1 rounded-lg bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]">
                            {item.rowWord}
                          </span>
                        </div>

                        {!isBoardComplete && (
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() => handleMyLiveCoordAction(item.coord, 'solved')}
                              className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs font-bold text-white bg-[#047857] hover:bg-[#065F46] transition"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Claim Solved &amp; Next
                            </button>
                            <button
                              type="button"
                              onClick={() => handleMyLiveCoordAction(item.coord, 'missed')}
                              className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs font-bold text-white bg-[#BE123C] hover:bg-[#9F1239] transition"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              Discard Missed
                            </button>
                          </div>
                        )}
                      </div>
                    ))}

                    <p className="text-[11px] text-[#525B6E] text-center">
                      Only your phone sees this coordinate • {myLivePrivate.unassignedCount} cards left in draw pile
                    </p>
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* SOLO MODE: 100% unchanged Pass-and-Play PrivacyCurtain */
            <div className="space-y-2.5">
              <div className="flex items-center justify-between px-1">
                <span className="text-xs font-extrabold uppercase tracking-wider text-[#525B6E]">
                  Secret Coordinate Deck ({remainingOpenDeck.length} left)
                </span>
                <button
                  type="button"
                  onClick={() => setCurtainMode((m) => (m === 'hold' ? 'tap' : 'hold'))}
                  className="text-xs font-bold text-[#0F766E] hover:underline"
                >
                  Mode: {curtainMode === 'hold' ? 'Hold to Peek' : 'Tap to Toggle'}
                </button>
              </div>

              {activeSoloHandCoords.length === 0 ? (
                <div className="cardstock-card rounded-2xl p-6 text-center">
                  <p className="font-display text-xl font-bold text-[#1F2430] mb-1">
                    All Coordinates Played!
                  </p>
                  <p className="text-xs text-[#525B6E]">
                    Check your final team rank banner above or deal a fresh grid.
                  </p>
                </div>
              ) : (
                <PrivacyCurtain
                  mode={curtainMode}
                  markerColorId="teal"
                  title="Peek Your Secret Coordinate"
                  subtitle="Only the active clue-giver should look! Give ONE word connecting both Code Words."
                  revealLabel="Peek Coordinate"
                  doneLabel="Hide Coordinate"
                  resetKey={`${board.seed}-${activeSoloHandCoords.join('-')}`}
                >
                  <div className="space-y-3">
                    {activeSoloHandCoords.map((coord, idx) => {
                      const cell = board.cells[coord];
                      const colWord = board.colWords[cell.colIndex];
                      const rowWord = board.rowWords[cell.rowIndex];

                      return (
                        <div
                          key={coord}
                          className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] p-4 text-center"
                        >
                          {activeSoloHandCoords.length > 1 && (
                            <span className="text-[11px] font-bold uppercase tracking-wider text-[#525B6E]">
                              Option {idx + 1}
                            </span>
                          )}
                          <div className="font-display text-4xl font-extrabold text-[#0F766E] tracking-tight my-1">
                            {coord}
                          </div>
                          <div className="flex items-center justify-center gap-2 text-sm font-extrabold text-[#1F2430]">
                            <span className="px-2.5 py-1 rounded-lg bg-[#F0FDFA] text-[#115E59] border border-[#99F6E4]">
                              {colWord}
                            </span>
                            <span className="text-[#525B6E]">×</span>
                            <span className="px-2.5 py-1 rounded-lg bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]">
                              {rowWord}
                            </span>
                          </div>

                          {curtainMode === 'tap' && (
                            <div className="mt-3 pt-3 border-t border-[#E5DFD3] space-y-2">
                              <input
                                type="text"
                                value={secretClueInput}
                                onChange={(e) => setSecretClueInput(e.target.value)}
                                placeholder="Optional clue word to record..."
                                className="w-full px-3 py-1.5 rounded-lg border border-[#D3C9B8] bg-white text-[#1F2430] text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#0D9488]"
                              />
                              <div className="grid grid-cols-2 gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    resolveCoordinate(coord, 'solved', secretClueInput);
                                    setSecretClueInput('');
                                  }}
                                  className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-bold text-white bg-[#047857] hover:bg-[#065F46] transition"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  Mark Solved
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    resolveCoordinate(coord, 'missed');
                                    setSecretClueInput('');
                                  }}
                                  className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-bold text-white bg-[#BE123C] hover:bg-[#9F1239] transition"
                                >
                                  <XCircle className="w-3.5 h-3.5" />
                                  Discard Missed
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </PrivacyCurtain>
              )}

              {activeSoloHandCoords.length > 0 && !isBoardComplete && (
                <div className="cardstock-card rounded-2xl p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#525B6E]">
                      Resolve Secret Card{activeSoloHandCoords.length > 1 ? 's' : ''} (without revealing):
                    </span>
                    {remainingOpenDeck.length > 1 && (
                      <button
                        type="button"
                        onClick={cycleToNextOpenCard}
                        className="px-2.5 py-1 rounded-lg text-xs font-bold text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
                      >
                        Cycle Next Card
                      </button>
                    )}
                  </div>

                  <input
                    type="text"
                    value={secretClueInput}
                    onChange={(e) => setSecretClueInput(e.target.value)}
                    placeholder="Optional winning clue word (e.g. Vet)..."
                    className="w-full px-3 py-2 rounded-lg border border-[#D3C9B8] bg-white text-[#1F2430] text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#0D9488]"
                  />

                  <div className="space-y-1.5">
                    {activeSoloHandCoords.map((coord, idx) => (
                      <div
                        key={`resolve-${coord}`}
                        className="flex items-center justify-between gap-2"
                      >
                        {activeSoloHandCoords.length > 1 && (
                          <span className="text-xs font-extrabold text-[#1F2430]">
                            Option {idx + 1}:
                          </span>
                        )}
                        <div className="flex items-center gap-1.5 flex-1">
                          <button
                            type="button"
                            onClick={() => {
                              resolveCoordinate(coord, 'solved', secretClueInput);
                              setSecretClueInput('');
                            }}
                            className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg text-xs font-bold text-white bg-[#047857] hover:bg-[#065F46] transition"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Mark Solved
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              resolveCoordinate(coord, 'missed');
                              setSecretClueInput('');
                            }}
                            className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg text-xs font-bold text-white bg-[#BE123C] hover:bg-[#9F1239] transition"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            Discard Missed
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Countdown Timer: Lockstep Synchronized in Live Table Mode; Classic TimerWidget in Solo Mode */}
          {sync.isLiveRoom ? (
            <div className="cardstock-card rounded-2xl p-5">
              <div className="flex items-center justify-between gap-2 mb-3">
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#525B6E]">
                  <Timer className="w-4 h-4 text-[#0D9488]" />
                  Synced {modeConfig.label} Timer
                </span>
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#065F46]">
                  <Radio className="w-3 h-3 animate-pulse" />
                  {viewTimer.running ? 'Running' : viewTimer.finished ? "Time's Up!" : 'Ready'}
                </span>
              </div>

              <div className="whiteboard-frame rounded-2xl py-5 px-4 text-center">
                <div
                  className={`font-display text-5xl font-extrabold tabular-nums tracking-tight ${
                    viewTimer.finished || (viewTimerSeconds > 0 && viewTimerSeconds <= 10)
                      ? 'text-[#BE123C]'
                      : 'text-[#1F2430]'
                  }`}
                >
                  {formatTimerClock(viewTimerSeconds)}
                </div>
                <div className="mt-3 h-2 w-full rounded-full bg-[#EDE7DC] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${
                        viewTimer.totalSeconds > 0
                          ? Math.round((viewTimerSeconds / viewTimer.totalSeconds) * 100)
                          : 0
                      }%`,
                      backgroundColor:
                        viewTimerSeconds <= 10 ? '#E11D48' : '#0D9488',
                    }}
                  />
                </div>
              </div>

              {sync.isHost && (
                <div className="mt-3 flex items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={toggleLiveTimer}
                    className={`flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl font-bold text-sm text-white shadow-xs transition ${
                      liveTimer.running
                        ? 'bg-[#B45309] hover:bg-[#92400E]'
                        : 'bg-[#0F766E] hover:bg-[#115E59]'
                    }`}
                  >
                    {liveTimer.running ? (
                      <>
                        <Pause className="w-4 h-4 fill-current" />
                        Pause Timer
                      </>
                    ) : (
                      <>
                        <Play className="w-4 h-4 fill-current" />
                        {liveTimer.finished
                          ? 'Restart Timer'
                          : liveTimer.remainingSeconds < liveTimer.totalSeconds
                            ? 'Resume Timer'
                            : 'Start Synced Timer'}
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={resetLiveTimer}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl font-bold text-sm text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
                  >
                    <RotateCcw className="w-4 h-4" />
                    Reset
                  </button>
                </div>
              )}
            </div>
          ) : (
            <TimerWidget
              key={`cc-timer-${board.size}-${board.seed}`}
              initialSeconds={modeConfig.timerSeconds}
              soundEnabled={soundEnabled}
              compact
              label={`${modeConfig.label} Countdown (${modeConfig.timerSeconds / 60}m)`}
            />
          )}
        </div>
      </div>
    </div>
  );
};

export default CrossCluesCompanion;
