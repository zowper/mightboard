import React, { useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Eye,
  Grid3X3,
  Layers,
  RefreshCw,
  RotateCcw,
  Timer,
  XCircle,
} from 'lucide-react';
import type { GameCompanionProps } from '../../types/game';
import { PrivacyCurtain } from '../../components/PrivacyCurtain';
import { TimerWidget } from '../../components/TimerWidget';
import { playBuzzer, playChime, playClick } from '../../utils/audio';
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
  deckCursor: number;
  seed: number;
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
    deckCursor: 0,
    seed: Date.now(),
  };
}

const CrossCluesCompanion: React.FC<GameCompanionProps> = ({
  players,
  openTimer,
  soundEnabled,
}) => {
  const [board, setBoard] = useState<BoardState>(() => createBoard(4));
  const [twoCardHand, setTwoCardHand] = useState<boolean>(
    () => players.length > 0 && players.length <= 3
  );
  const [curtainMode, setCurtainMode] = useState<'hold' | 'tap'>('hold');
  const [selectedCellCoord, setSelectedCellCoord] = useState<string | null>(null);
  const [cellClueInput, setCellClueInput] = useState('');
  const [secretClueInput, setSecretClueInput] = useState('');
  const [gameEnded, setGameEnded] = useState(false);
  const [revealMissed, setRevealMissed] = useState(false);

  const modeConfig = CROSS_CLUES_MODES[board.size];

  const { solvedCount, missedCount, openCount } = useMemo(() => {
    let solved = 0;
    let missed = 0;
    let open = 0;
    Object.values(board.cells).forEach((cell) => {
      if (cell.status === 'solved') solved += 1;
      else if (cell.status === 'missed') missed += 1;
      else open += 1;
    });
    return { solvedCount: solved, missedCount: missed, openCount: open };
  }, [board.cells]);

  // Coordinates in the shuffled deck that are still 'open' (not yet resolved)
  const remainingOpenDeck = useMemo(
    () =>
      board.coordDeck
        .slice(board.deckCursor)
        .filter((coord) => board.cells[coord]?.status === 'open'),
    [board.coordDeck, board.deckCursor, board.cells]
  );

  // Active secret hand (1 card normally, or 2 cards for 2-3 players)
  const activeHandCoords = useMemo(() => {
    const handSize = twoCardHand ? 2 : 1;
    return remainingOpenDeck.slice(0, handSize);
  }, [remainingOpenDeck, twoCardHand]);

  const isBoardComplete = openCount === 0 || gameEnded;
  const rank = getCrossCluesRank(board.size, solvedCount);

  const startNewBoard = (size: CrossCluesGridSize) => {
    setBoard(createBoard(size));
    setSelectedCellCoord(null);
    setCellClueInput('');
    setSecretClueInput('');
    setGameEnded(false);
    setRevealMissed(false);
    playChime(soundEnabled);
  };

  const resolveCoordinate = (
    coord: string,
    status: CellStatus,
    clueWord?: string
  ) => {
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
            clueWord: status === 'solved' ? clueWord?.trim() || existing.clueWord : undefined,
          },
        },
      };
    });

    if (status === 'solved') {
      playChime(soundEnabled);
    } else if (status === 'missed') {
      playBuzzer(soundEnabled);
    } else {
      playClick(soundEnabled);
    }
  };

  const cycleToNextOpenCard = () => {
    if (remainingOpenDeck.length <= 1) return;
    // Move the front open card to the end of the deck so another player can peek a different coordinate
    setBoard((prev) => {
      const front = remainingOpenDeck[0];
      const nextDeck = prev.coordDeck.filter((c) => c !== front);
      nextDeck.push(front);
      return {
        ...prev,
        coordDeck: nextDeck,
        deckCursor: 0,
      };
    });
    setSecretClueInput('');
    playClick(soundEnabled);
  };

  const handleCellClick = (coord: string) => {
    playClick(soundEnabled);
    if (selectedCellCoord === coord) {
      setSelectedCellCoord(null);
      setCellClueInput('');
      return;
    }
    setSelectedCellCoord(coord);
    setCellClueInput(board.cells[coord]?.clueWord ?? '');
  };

  const selectedCell = selectedCellCoord ? board.cells[selectedCellCoord] : null;

  return (
    <div className="space-y-5">
      {/* Top Mode & Progress Bar */}
      <div className="cardstock-card rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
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
            title="Official 2–3 player rule: peek 2 coordinates at a time"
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
                {modeConfig.label} Final Rank • {solvedCount} / {modeConfig.totalCells} Solved
              </span>
              <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1F2430]">
                {rank.tier} — {rank.headline}
              </h3>
              <p className="text-sm text-[#525B6E] mt-0.5">{rank.description}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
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
                    Tap any cell to mark Solved (and optionally log the clue) or Discard Missed.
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

              {/* Responsive Matrix Table */}
              <div className="overflow-x-auto pb-1">
                <div
                  className="grid gap-1.5 sm:gap-2 min-w-[340px]"
                  style={{
                    gridTemplateColumns: `minmax(76px, 0.95fr) repeat(${board.size}, minmax(0, 1fr))`,
                  }}
                >
                  {/* Top-left corner cell */}
                  <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] flex flex-col items-center justify-center p-2 text-center">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#525B6E]">
                      Axis
                    </span>
                    <span className="font-display text-xs font-extrabold text-[#0F766E]">
                      A–{COL_LETTERS[board.size - 1]} × 1–{board.size}
                    </span>
                  </div>

                  {/* Column Headers */}
                  {board.colWords.map((word, cIdx) => (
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
                  {board.rowWords.map((rowWord, rIdx) => (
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
                      {board.colWords.map((_, cIdx) => {
                        const coord = `${COL_LETTERS[cIdx]}${rIdx + 1}`;
                        const cell = board.cells[coord];
                        const isSelected = selectedCellCoord === coord;

                        // Per official rules, missed cards are discarded silently without showing WHICH cell failed,
                        // unless the game is over and revealMissed is toggled on!
                        const showAsMissed = cell.status === 'missed' && revealMissed;
                        const isSolved = cell.status === 'solved';

                        return (
                          <button
                            key={coord}
                            type="button"
                            onClick={() => handleCellClick(coord)}
                            className={`min-h-[64px] sm:min-h-[76px] rounded-xl border-2 p-1.5 flex flex-col items-center justify-center text-center transition ${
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
                              <span className="text-[10px] font-semibold text-[#6B7280] mt-0.5">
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

              {/* Inline Cell Action Drawer when user clicks any cell */}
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
                        resolveCoordinate(selectedCell.coord, 'missed');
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

                {!isBoardComplete && (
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

        {/* Right: Secret Coordinate Dealer (PrivacyCurtain) + Built-in Timer */}
        <div className="xl:col-span-5 space-y-4">
          {/* PrivacyCurtain Coordinate Deck */}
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

            {activeHandCoords.length === 0 ? (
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
                resetKey={`${board.seed}-${activeHandCoords.join('-')}`}
              >
                <div className="space-y-3">
                  {activeHandCoords.map((coord, idx) => {
                    const cell = board.cells[coord];
                    const colWord = board.colWords[cell.colIndex];
                    const rowWord = board.rowWords[cell.rowIndex];

                    return (
                      <div
                        key={coord}
                        className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] p-4 text-center"
                      >
                        {activeHandCoords.length > 1 && (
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

                        {/* Quick Resolve Controls inside curtain (shown in Tap mode so Hold mode stays crisp) */}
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

            {/* Quick Silent Controls outside the curtain (works smoothly with Hold to Peek!) */}
            {activeHandCoords.length > 0 && !isBoardComplete && (
              <div className="cardstock-card rounded-2xl p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#525B6E]">
                    Resolve Secret Card{activeHandCoords.length > 1 ? 's' : ''} (without revealing):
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
                  {activeHandCoords.map((coord, idx) => (
                    <div
                      key={`resolve-${coord}`}
                      className="flex items-center justify-between gap-2"
                    >
                      {activeHandCoords.length > 1 && (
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

          {/* Built-in 5-Minute / 10-Minute Countdown Timer */}
          <TimerWidget
            key={`cc-timer-${board.size}-${board.seed}`}
            initialSeconds={modeConfig.timerSeconds}
            soundEnabled={soundEnabled}
            compact
            label={`${modeConfig.label} Countdown (${modeConfig.timerSeconds / 60}m)`}
          />
        </div>
      </div>
    </div>
  );
};

export default CrossCluesCompanion;
