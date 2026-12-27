import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  BookmarkCheck,
  CheckCircle2,
  Eye,
  EyeOff,
  Flag,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  SkipForward,
  XCircle,
} from 'lucide-react';
import type { GameCompanionProps } from '../../types/game';
import {
  ChoicePills,
  CollapsiblePanel,
  CompactScoreStrip,
  ConfirmButton,
  GuestSyncCard,
  OptionsDisclosure,
  PassPhoneCard,
  PrimaryButton,
  RoundEndCard,
  SecondaryButton,
  ShowTableButton,
  StageCard,
} from '../../components/GameFlow';
import { formatTimerClock } from '../../components/TimerWidget';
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

function createBoard(size: CrossCluesGridSize, presetWords?: string[]): BoardState {
  const picked =
    presetWords && presetWords.length === size * 2
      ? presetWords
      : shuffleArray(CROSS_CLUES_WORDS).slice(0, size * 2);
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
  soundEnabled,
}) => {
  const sync = useGameSync<CrossCluesPublicState, CrossCluesPrivateState>(game.id);
  const { addEntry } = useLeaderboard();

  const wordDeckRef = useRef<string[]>(shuffleArray(CROSS_CLUES_WORDS));
  const wordCursorRef = useRef<number>(0);

  const drawWordsForGrid = useCallback((size: CrossCluesGridSize): string[] => {
    const needed = size * 2;
    if (wordCursorRef.current + needed > wordDeckRef.current.length) {
      wordDeckRef.current = shuffleArray(CROSS_CLUES_WORDS);
      wordCursorRef.current = 0;
    }
    const slice = wordDeckRef.current.slice(wordCursorRef.current, wordCursorRef.current + needed);
    wordCursorRef.current += needed;
    return slice;
  }, []);

  const [board, setBoard] = useState<BoardState>(() => {
    const initialWords = wordDeckRef.current.slice(0, 8);
    wordCursorRef.current = 8;
    return createBoard(4, initialWords);
  });
  const [twoCardHand, setTwoCardHand] = useState<boolean>(
    () => players.length > 0 && players.length <= 3
  );
  const [curtainMode, setCurtainMode] = useState<'hold' | 'tap'>('hold');
  const [selectedCellCoord, setSelectedCellCoord] = useState<string | null>(null);
  const [cellClueInput, setCellClueInput] = useState('');
  const [usedClues, setUsedClues] = useState<string[]>([]);
  const [gameEnded, setGameEnded] = useState(false);
  const [endedByTimer, setEndedByTimer] = useState(false);
  const [revealMissed, setRevealMissed] = useState(false);
  const [savedToLeaderboard, setSavedToLeaderboard] = useState(false);

  const [assignments, setAssignments] = useState<Record<string, string[]>>({});
  const [liveTimer, setLiveTimer] = useState<SyncedInlineTimer>(() => createInitialTimer(4));
  const [hideMySecret, setHideMySecret] = useState(false);

  const [guestDisplaySeconds, setGuestDisplaySeconds] = useState<number>(300);
  const guestTimerAnchorRef = useRef<{ remaining: number; receivedAt: number; running: boolean }>({
    remaining: 300,
    receivedAt: Date.now(),
    running: false,
  });

  const soundRef = useRef(soundEnabled);
  soundRef.current = soundEnabled;

  // Unified countdown timer tick (runs in BOTH Solo and Live Host!)
  useEffect(() => {
    if (sync.isGuest || !liveTimer.running || !liveTimer.endAtMs) return;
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
  }, [sync.isGuest, liveTimer.running, liveTimer.endAtMs]);

  // Guest synced timer anchor & local tick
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

  // Host: Maintain disjoint per-member coordinate hands
  useEffect(() => {
    if (!sync.isLiveRoom || !sync.isHost) return;
    const targetHandSize = twoCardHand ? 2 : 1;

    setAssignments((prev) => {
      const memberIds = sync.members.map((m) => m.id);
      const next: Record<string, string[]> = {};
      const claimed = new Set<string>();

      memberIds.forEach((mid) => {
        const existing = (prev[mid] ?? []).filter(
          (coord) => board.cells[coord]?.status === 'open' && !claimed.has(coord)
        );
        const trimmed = existing.slice(0, targetHandSize);
        trimmed.forEach((c) => claimed.add(c));
        next[mid] = trimmed;
      });

      const unassignedPool = board.coordDeck.filter(
        (coord) => board.cells[coord]?.status === 'open' && !claimed.has(coord)
      );
      let poolIdx = 0;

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

  const resolveCoordinate = useCallback((coord: string, status: CellStatus, clueWord?: string) => {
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
            clueWord: status === 'solved' ? cleanedClue || existing.clueWord : undefined,
          },
        },
      };
    });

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
  }, []);

  // Host: Listen for Guest actions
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
          data.coord && memberCoords.includes(data.coord) ? data.coord : memberCoords[0];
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
    const assignedCount = Object.values(assignments).reduce((sum, list) => sum + list.length, 0);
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

  const viewSize = sync.isGuest ? (sync.publicState?.size ?? 4) : board.size;
  const viewColWords = sync.isGuest ? (sync.publicState?.colWords ?? []) : board.colWords;
  const viewRowWords = sync.isGuest ? (sync.publicState?.rowWords ?? []) : board.rowWords;
  const viewCells = sync.isGuest ? (sync.publicState?.cells ?? {}) : board.cells;
  const viewGameEnded = sync.isGuest ? (sync.publicState?.gameEnded ?? false) : gameEnded;
  const viewEndedByTimer = sync.isGuest ? (sync.publicState?.endedByTimer ?? false) : endedByTimer;
  const viewRevealMissed = sync.isGuest ? (sync.publicState?.revealMissed ?? false) : revealMissed;
  const viewUsedClues = sync.isGuest ? (sync.publicState?.usedClues ?? []) : usedClues;
  const viewTimer = sync.isGuest
    ? (sync.publicState?.timer ?? createInitialTimer(viewSize))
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
    setBoard(createBoard(size, drawWordsForGrid(size)));
    setAssignments({});
    setLiveTimer(createInitialTimer(size));
    setSelectedCellCoord(null);
    setCellClueInput('');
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
        timeRemaining: `${formatTimerClock(viewTimerSeconds)} left`,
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
      const startFrom =
        liveTimer.remainingSeconds > 0 ? liveTimer.remainingSeconds : liveTimer.totalSeconds;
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
    if (sync.isGuest) {
      sync.sendAction('next-coordinate', { coord, outcome });
      playClick(soundEnabled);
    } else {
      resolveCoordinate(coord, outcome);
    }
  };

  const selectedCell = !sync.isGuest && selectedCellCoord ? board.cells[selectedCellCoord] : null;
  const myLivePrivate = sync.myPrivate;
  const timerUrgent = viewTimer.finished || (viewTimerSeconds > 0 && viewTimerSeconds <= 10);

  const renderCoordinateGrid = (fullscreen = false) => (
    <div className={fullscreen ? 'bg-white rounded-2xl border border-[#E5DFD3] shadow-sm p-3 sm:p-5' : 'overflow-x-auto pb-0.5'}>
      <div
        className={`grid ${fullscreen ? 'gap-1.5 sm:gap-2.5' : 'gap-1 sm:gap-1.5'}`}
        style={{
          gridTemplateColumns: fullscreen
            ? `minmax(84px, 0.95fr) repeat(${viewSize}, minmax(0, 1fr))`
            : `minmax(66px, 0.9fr) repeat(${viewSize}, minmax(0, 1fr))`,
        }}
      >
        {/* Top-left corner */}
        <div className="rounded-lg bg-[#FAF7F2] border border-[#E5DFD3] flex flex-col items-center justify-center p-1 text-center">
          <span
            className={`font-display font-extrabold text-[#0F766E] ${
              fullscreen ? 'text-xs sm:text-sm' : 'text-[11px]'
            }`}
          >
            A–{COL_LETTERS[viewSize - 1]}
          </span>
          <span className={`font-bold text-[#525B6E] ${fullscreen ? 'text-[11px] sm:text-xs' : 'text-[10px]'}`}>
            1–{viewSize}
          </span>
        </div>

        {/* Column Headers */}
        {viewColWords.map((word, cIdx) => (
          <div
            key={`${fullscreen ? 'fs-' : ''}col-${COL_LETTERS[cIdx]}`}
            className={`min-w-0 rounded-lg bg-[#F0FDFA] border border-[#99F6E4] text-center flex flex-col items-center justify-center ${
              fullscreen ? 'px-1.5 py-2 sm:py-3' : 'px-1 py-1.5'
            }`}
          >
            <span
              className={`inline-flex items-center justify-center rounded-full bg-[#0F766E] text-white font-extrabold mb-0.5 ${
                fullscreen ? 'w-6 h-6 text-xs' : 'w-5 h-5 text-[10px]'
              }`}
            >
              {COL_LETTERS[cIdx]}
            </span>
            <span
              className={`w-full font-extrabold text-[#115E59] leading-tight break-words ${
                fullscreen
                  ? 'text-xs sm:text-base'
                  : viewSize === 5
                    ? 'text-[9px] tracking-tight sm:text-xs'
                    : 'text-[10px] sm:text-xs'
              }`}
            >
              {word}
            </span>
          </div>
        ))}

        {/* Grid Rows */}
        {viewRowWords.map((rowWord, rIdx) => (
          <React.Fragment key={`${fullscreen ? 'fs-' : ''}row-${rIdx + 1}`}>
            <div
              className={`min-w-0 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] flex flex-col items-center justify-center text-center ${
                fullscreen ? 'px-1.5 py-2 sm:py-3' : 'px-1 py-1.5'
              }`}
            >
              <span
                className={`inline-flex items-center justify-center rounded-full bg-[#B45309] text-white font-extrabold mb-0.5 ${
                  fullscreen ? 'w-6 h-6 text-xs' : 'w-5 h-5 text-[10px]'
                }`}
              >
                {rIdx + 1}
              </span>
              <span
                className={`w-full font-extrabold text-[#92400E] leading-tight break-words ${
                  fullscreen
                    ? 'text-xs sm:text-base'
                    : viewSize === 5
                      ? 'text-[9px] tracking-tight sm:text-xs'
                      : 'text-[10px] sm:text-xs'
                }`}
              >
                {rowWord}
              </span>
            </div>

            {viewColWords.map((_, cIdx) => {
              const coord = `${COL_LETTERS[cIdx]}${rIdx + 1}`;
              const cell = viewCells[coord];
              if (!cell) return null;
              const isSelected = !fullscreen && !sync.isGuest && selectedCellCoord === coord;
              const showAsMissed = cell.status === 'missed' && viewRevealMissed;
              const isSolved = cell.status === 'solved';

              if (fullscreen) {
                return (
                  <div
                    key={`fs-${coord}`}
                    className={`min-w-0 min-h-[60px] sm:min-h-[84px] rounded-xl border-2 p-1.5 flex flex-col items-center justify-center text-center ${
                      isSolved
                        ? 'bg-[#ECFDF5] border-[#059669] text-[#065F46]'
                        : showAsMissed
                          ? 'bg-[#FFF1F2] border-[#E11D48] text-[#9F1239]'
                          : 'bg-white border-[#E5DFD3] text-[#1F2430]'
                    }`}
                  >
                    <span className="text-xs sm:text-sm font-extrabold opacity-80">{coord}</span>
                    {isSolved ? (
                      <>
                        <CheckCircle2 className="w-4 h-4 text-[#059669] mt-0.5" />
                        {cell.clueWord && (
                          <span className="text-[11px] sm:text-xs font-bold leading-tight mt-0.5 line-clamp-1 max-w-full">
                            {cell.clueWord}
                          </span>
                        )}
                      </>
                    ) : showAsMissed ? (
                      <XCircle className="w-4 h-4 text-[#E11D48] mt-0.5" />
                    ) : null}
                  </div>
                );
              }

              return (
                <button
                  key={coord}
                  type="button"
                  disabled={sync.isGuest}
                  onClick={() => handleCellClick(coord)}
                  className={`min-w-0 min-h-[52px] sm:min-h-[68px] rounded-lg sm:rounded-xl border-2 p-1 flex flex-col items-center justify-center text-center transition disabled:cursor-default ${
                    isSolved
                      ? 'bg-[#ECFDF5] border-[#059669] text-[#065F46]'
                      : showAsMissed
                        ? 'bg-[#FFF1F2] border-[#E11D48] text-[#9F1239]'
                        : isSelected
                          ? 'bg-[#EFF6FF] border-[#2563EB] text-[#1E40AF]'
                          : 'bg-white border-[#E5DFD3] text-[#1F2430] hover:border-[#0D9488] hover:bg-[#FAF7F2]'
                  }`}
                >
                  <span className="text-[10px] font-extrabold opacity-75">{coord}</span>
                  {isSolved ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#059669] mt-0.5" />
                      {cell.clueWord && (
                        <span className="text-[10px] font-bold leading-tight mt-0.5 line-clamp-1 max-w-full">
                          {cell.clueWord}
                        </span>
                      )}
                    </>
                  ) : showAsMissed ? (
                    <XCircle className="w-3.5 h-3.5 text-[#E11D48] mt-0.5" />
                  ) : null}
                </button>
              );
            })}
          </React.Fragment>
        ))}
      </div>
    </div>
  );

  return (
    <div className="space-y-3">
      {/* Compact Score Strip + Inline 5:00 Start/Pause Pill */}
      <CompactScoreStrip
        left={`${viewSize}×${viewSize}`}
        items={[
          { label: 'Solved', value: `${solvedCount}/${modeConfig.totalCells}`, tone: 'emerald' },
          ...(missedCount > 0 ? [{ label: 'Missed', value: missedCount, tone: 'coral' as const }] : []),
        ]}
        right={
          !sync.isGuest ? (
            <button
              type="button"
              onClick={toggleLiveTimer}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-extrabold border transition tabular-nums ${
                timerUrgent
                  ? 'bg-[#BE123C] text-white border-[#BE123C]'
                  : liveTimer.running
                    ? 'bg-[#B45309] text-white border-[#B45309]'
                    : 'bg-[#0F766E] text-white border-[#0F766E]'
              }`}
              title={liveTimer.running ? 'Pause timer' : 'Start timer'}
            >
              {liveTimer.running ? (
                <Pause className="w-3 h-3 fill-current" />
              ) : (
                <Play className="w-3 h-3 fill-current" />
              )}
              {formatTimerClock(viewTimerSeconds)}
            </button>
          ) : (
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-extrabold tabular-nums border ${
                timerUrgent
                  ? 'bg-[#FFF1F2] text-[#9F1239] border-[#FECDD3]'
                  : 'bg-[#F0FDFA] text-[#115E59] border-[#99F6E4]'
              }`}
            >
              {formatTimerClock(viewTimerSeconds)}
            </span>
          )
        }
      />

      {/* Host Options Disclosure */}
      {!sync.isGuest && (
        <OptionsDisclosure
          summary={[
            `${board.size}×${board.size}`,
            twoCardHand ? '2-Card' : '1-Card',
            'New Grid',
          ]}
        >
          <ChoicePills
            label="Grid Size"
            value={board.size}
            onChange={(size) => startNewBoard(size)}
            accentColor="#0F766E"
            size="sm"
            options={([3, 4, 5] as CrossCluesGridSize[]).map((size) => ({
              value: size,
              label: CROSS_CLUES_MODES[size].label,
            }))}
          />

          <div className="flex flex-wrap gap-3">
            <ChoicePills
              label="Hand Size"
              value={twoCardHand ? '2' : '1'}
              onChange={(v) => {
                setTwoCardHand(v === '2');
                playClick(soundEnabled);
              }}
              accentColor="#0F766E"
              size="sm"
              options={[
                { value: '1', label: '1-Card (4+p)' },
                { value: '2', label: '2-Card (2–3p)' },
              ]}
            />

            {!sync.isLiveRoom && (
              <ChoicePills
                label="Peek Mode"
                value={curtainMode}
                onChange={(m) => setCurtainMode(m)}
                accentColor="#0F766E"
                size="sm"
                options={[
                  { value: 'hold', label: 'Hold' },
                  { value: 'tap', label: 'Tap' },
                ]}
              />
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <ConfirmButton
              label="New Grid"
              confirmLabel="Confirm New Grid?"
              icon={<RefreshCw className="w-3.5 h-3.5" />}
              onConfirm={() => startNewBoard(board.size)}
            />
            <SecondaryButton
              size="sm"
              icon={<RotateCcw className="w-3.5 h-3.5" />}
              onClick={resetLiveTimer}
            >
              Reset Clock
            </SecondaryButton>
            {!isBoardComplete && (
              <SecondaryButton
                size="sm"
                variant="warm"
                icon={<Flag className="w-3.5 h-3.5" />}
                onClick={() => {
                  setGameEnded(true);
                  playChime(soundEnabled);
                }}
              >
                Finish &amp; Grade
              </SecondaryButton>
            )}
          </div>
        </OptionsDisclosure>
      )}

      {/* End-of-Game Co-op Rank Banner */}
      {isBoardComplete && (
        <RoundEndCard
          eyebrow={`${viewEndedByTimer ? "Time's Up · " : ''}${solvedCount}/${modeConfig.totalCells} Solved`}
          title={`${rank.tier} — ${rank.headline}`}
          detail={rank.description}
          tone={rank.tier === 'Failed' ? 'coral' : 'emerald'}
          icon={<Award className="w-5 h-5" />}
          hideHallOfFame
          primaryAction={
            !sync.isGuest
              ? {
                  label: 'Play Next Grid',
                  onClick: () => startNewBoard(board.size),
                  icon: <RotateCcw className="w-4 h-4" />,
                  tone: 'teal',
                }
              : undefined
          }
          waitingMessage={
            sync.isGuest ? 'Waiting for Host to deal the next grid…' : undefined
          }
          secondaryAction={
            !sync.isGuest
              ? {
                  label: savedToLeaderboard ? 'Saved' : 'Save Score',
                  onClick: handleSaveToLeaderboard,
                  disabled: savedToLeaderboard,
                  icon: <BookmarkCheck className="w-4 h-4" />,
                }
              : undefined
          }
        >
          {!sync.isGuest && (openCount > 0 || missedCount > 0) && (
            <div className="flex flex-wrap gap-2">
              {openCount > 0 && (
                <SecondaryButton
                  size="sm"
                  onClick={() => {
                    setGameEnded(false);
                    setEndedByTimer(false);
                    playClick(soundEnabled);
                  }}
                >
                  Keep Playing (Untimed)
                </SecondaryButton>
              )}
              {missedCount > 0 && (
                <SecondaryButton
                  size="sm"
                  icon={<Eye className="w-3.5 h-3.5" />}
                  onClick={() => setRevealMissed((v) => !v)}
                >
                  {revealMissed ? 'Hide Missed' : `Reveal ${missedCount} Missed`}
                </SecondaryButton>
              )}
            </div>
          )}
        </RoundEndCard>
      )}

      {/* Interactive Code-Word Grid */}
      {sync.isGuest && viewColWords.length === 0 ? (
        <GuestSyncCard title="Syncing Cross Clues Grid…" />
      ) : (
        <StageCard
          accentColor="#0D9488"
          padding="compact"
          eyebrow={`A–${COL_LETTERS[viewSize - 1]} × 1–${viewSize} Coordinate Grid`}
          headerAction={
            viewColWords.length > 0 ? (
              <ShowTableButton
                title={`Cross Clues ${viewSize}×${viewSize} Grid`}
                subtitle={`Solved ${solvedCount}/${modeConfig.totalCells} · ${formatTimerClock(viewTimerSeconds)}`}
                accentColor="#0D9488"
              >
                {renderCoordinateGrid(true)}
              </ShowTableButton>
            ) : undefined
          }
        >
          {renderCoordinateGrid(false)}

          {/* Inline Cell Tap Popover (Optional clue word kept ONLY here) */}
          {selectedCell && (
            <div className="mt-3 rounded-xl bg-[#FAF7F2] border-2 border-[#D3C9B8] p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-extrabold text-[#1F2430]">
                  <span className="text-[#0F766E] mr-1.5">{selectedCell.coord}</span>
                  {board.colWords[selectedCell.colIndex]} × {board.rowWords[selectedCell.rowIndex]}
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedCellCoord(null)}
                  className="text-xs font-bold text-[#525B6E] hover:text-[#1F2430]"
                >
                  Close
                </button>
              </div>

              <input
                type="text"
                value={cellClueInput}
                onChange={(e) => setCellClueInput(e.target.value)}
                placeholder="Optional clue word…"
                className="w-full px-3 py-2 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#0D9488]"
              />

              {isDuplicateClue(cellClueInput) && (
                <p className="inline-flex items-center gap-1 text-xs font-bold text-[#B45309]">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  &ldquo;{cellClueInput.trim()}&rdquo; was already used.
                </p>
              )}

              <div className="flex flex-wrap gap-2">
                <PrimaryButton
                  size="sm"
                  tone="emerald"
                  icon={<CheckCircle2 className="w-3.5 h-3.5" />}
                  onClick={() => {
                    resolveCoordinate(selectedCell.coord, 'solved', cellClueInput);
                    setSelectedCellCoord(null);
                    setCellClueInput('');
                  }}
                >
                  Solved
                </PrimaryButton>
                <PrimaryButton
                  size="sm"
                  tone="coral"
                  icon={<XCircle className="w-3.5 h-3.5" />}
                  onClick={() => {
                    resolveCoordinate(selectedCell.coord, 'missed', cellClueInput);
                    setSelectedCellCoord(null);
                    setCellClueInput('');
                  }}
                >
                  Missed
                </PrimaryButton>
                {selectedCell.status !== 'open' && (
                  <SecondaryButton
                    size="sm"
                    onClick={() => {
                      resolveCoordinate(selectedCell.coord, 'open');
                      setSelectedCellCoord(null);
                      setCellClueInput('');
                    }}
                  >
                    Reset Open
                  </SecondaryButton>
                )}
              </div>
            </div>
          )}
        </StageCard>
      )}

      {/* Unified Coordinate Footer */}
      {sync.isLiveRoom ? (
        <StageCard
          accentColor="#0F766E"
          eyebrow={
            <span className="inline-flex items-center gap-1">
              <ShieldAlert className="w-3.5 h-3.5" />
              {sync.me?.name ? `${sync.me.name}'s Private Hand` : 'Private Hand'}
            </span>
          }
          headerAction={
            <SecondaryButton
              size="sm"
              variant="ghost"
              icon={hideMySecret ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              onClick={() => setHideMySecret((v) => !v)}
            >
              {hideMySecret ? 'Show' : 'Shield'}
            </SecondaryButton>
          }
        >
          {!myLivePrivate || myLivePrivate.coords.length === 0 ? (
            <p className="text-sm font-bold text-[#525B6E] text-center py-3">
              {isBoardComplete ? 'All coordinates played!' : 'No open coordinates left to deal.'}
            </p>
          ) : hideMySecret ? (
            <div className="py-4 text-center">
              <PrimaryButton size="sm" tone="teal" onClick={() => setHideMySecret(false)}>
                Reveal My Coordinate
              </PrimaryButton>
            </div>
          ) : (
            <div className="space-y-2.5">
              {myLivePrivate.coords.map((item) => (
                <div
                  key={item.coord}
                  className="rounded-xl bg-[#FAF7F2] border-2 border-[#99F6E4] p-3.5 text-center space-y-2.5"
                >
                  <div className="font-display text-3xl font-extrabold text-[#0F766E]">
                    {item.coord}
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2 text-sm font-extrabold text-[#1F2430]">
                    <span className="px-2.5 py-1 rounded-lg bg-[#F0FDFA] text-[#115E59] border border-[#99F6E4]">
                      {item.colWord}
                    </span>
                    <span className="text-[#525B6E]">×</span>
                    <span className="px-2.5 py-1 rounded-lg bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]">
                      {item.rowWord}
                    </span>
                  </div>
                  {!isBoardComplete && (
                    <div className="grid grid-cols-2 gap-2">
                      <PrimaryButton
                        size="sm"
                        tone="emerald"
                        fullWidth
                        icon={<CheckCircle2 className="w-3.5 h-3.5" />}
                        onClick={() => handleMyLiveCoordAction(item.coord, 'solved')}
                      >
                        Solved &amp; Next
                      </PrimaryButton>
                      <PrimaryButton
                        size="sm"
                        tone="coral"
                        fullWidth
                        icon={<XCircle className="w-3.5 h-3.5" />}
                        onClick={() => handleMyLiveCoordAction(item.coord, 'missed')}
                      >
                        Missed
                      </PrimaryButton>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </StageCard>
      ) : activeSoloHandCoords.length > 0 && !isBoardComplete ? (
        <div className="space-y-2">
          <PassPhoneCard
            mode={curtainMode}
            markerColorId="teal"
            stepBadge={`${remainingOpenDeck.length} left`}
            title="Peek Secret Coordinate"
            hint="Give ONE word connecting both Code Words."
            revealLabel="Peek Secret Coordinate"
            doneLabel="Hide Coordinate"
            resetKey={`${board.seed}-${activeSoloHandCoords.join('-')}`}
          >
            <div className="space-y-2.5">
              {activeSoloHandCoords.map((coord, idx) => {
                const cell = board.cells[coord];
                const colWord = board.colWords[cell.colIndex];
                const rowWord = board.rowWords[cell.rowIndex];
                return (
                  <div
                    key={coord}
                    className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] p-3 text-center space-y-2"
                  >
                    {activeSoloHandCoords.length > 1 && (
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#525B6E]">
                        Card {idx + 1}
                      </span>
                    )}
                    <div className="font-display text-3xl font-extrabold text-[#0F766E]">
                      {coord}
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-2 text-sm font-extrabold text-[#1F2430]">
                      <span className="px-2.5 py-1 rounded-lg bg-[#F0FDFA] text-[#115E59] border border-[#99F6E4]">
                        {colWord}
                      </span>
                      <span className="text-[#525B6E]">×</span>
                      <span className="px-2.5 py-1 rounded-lg bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]">
                        {rowWord}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </PassPhoneCard>

          {/* Compact Integrated Resolve Row (Solved / Missed / Cycle without spoiling) */}
          <div className="space-y-1.5">
            {activeSoloHandCoords.map((coord, idx) => (
              <div key={`act-${coord}`} className="flex items-center gap-2">
                {activeSoloHandCoords.length > 1 && (
                  <span className="text-xs font-extrabold text-[#525B6E] shrink-0">
                    #{idx + 1}
                  </span>
                )}
                <PrimaryButton
                  size="sm"
                  tone="emerald"
                  fullWidth
                  icon={<CheckCircle2 className="w-3.5 h-3.5" />}
                  onClick={() => resolveCoordinate(coord, 'solved')}
                >
                  Solved
                </PrimaryButton>
                <PrimaryButton
                  size="sm"
                  tone="coral"
                  fullWidth
                  icon={<XCircle className="w-3.5 h-3.5" />}
                  onClick={() => resolveCoordinate(coord, 'missed')}
                >
                  Missed
                </PrimaryButton>
                {idx === 0 && remainingOpenDeck.length > 1 && (
                  <SecondaryButton
                    size="sm"
                    icon={<SkipForward className="w-3.5 h-3.5" />}
                    onClick={cycleToNextOpenCard}
                    aria-label="Cycle Next Card"
                  >
                    Cycle
                  </SecondaryButton>
                )}
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {/* Collapsible Used Clues */}
      {viewUsedClues.length > 0 && (
        <CollapsiblePanel title="Used Clues" badge={viewUsedClues.length}>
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
        </CollapsiblePanel>
      )}
    </div>
  );
};

export default CrossCluesCompanion;
