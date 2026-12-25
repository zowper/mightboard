import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Dices,
  LayoutGrid,
  Lock,
  LockOpen,
  Minus,
  Plus,
  Radio,
  RotateCcw,
  Send,
  Sparkles,
  Trophy,
  UserCheck,
} from 'lucide-react';
import type { GameCompanionProps } from '../../types/game';
import { useGameSync } from '../../hooks/useGameSync';
import { getMarkerColor } from '../../utils/colors';
import { playBuzzer, playChime, playClick, playTick } from '../../utils/audio';
import {
  computeQwixxLegalCombos,
  getQwixxRowPoints,
  QWIXX_ROWS,
  QWIXX_TRIANGULAR_TABLE,
  rollQwixxDice,
  type QwixxColorId,
  type QwixxDiceState,
} from '../data/qwixx';

interface QwixxPublicState {
  dice: QwixxDiceState;
  lockedRows: Record<QwixxColorId, boolean>;
  rolling: boolean;
  turnCount: number;
  activeRollerIndex: number;
  gameScores: Record<string, number>;
}

const INITIAL_DICE: QwixxDiceState = {
  white1: 3,
  white2: 4,
  red: 5,
  yellow: 2,
  green: 6,
  blue: 1,
};

const INITIAL_LOCKS: Record<QwixxColorId, boolean> = {
  red: false,
  yellow: false,
  green: false,
  blue: false,
};

/**
 * Standard 1..6 die pip coordinates on a 100×100 SVG die face.
 */
const PIP_POSITIONS: Record<number, [number, number][]> = {
  1: [[50, 50]],
  2: [
    [28, 28],
    [72, 72],
  ],
  3: [
    [28, 28],
    [50, 50],
    [72, 72],
  ],
  4: [
    [28, 28],
    [72, 28],
    [28, 72],
    [72, 72],
  ],
  5: [
    [28, 28],
    [72, 28],
    [50, 50],
    [28, 72],
    [72, 72],
  ],
  6: [
    [28, 24],
    [72, 24],
    [28, 50],
    [72, 50],
    [28, 76],
    [72, 76],
  ],
};

function DieFaceSvg({
  value,
  bgHex,
  borderHex,
  pipHex,
  label,
  locked = false,
  rolling = false,
}: {
  value: number;
  bgHex: string;
  borderHex: string;
  pipHex: string;
  label: string;
  locked?: boolean;
  rolling?: boolean;
}) {
  const pips = PIP_POSITIONS[value] ?? PIP_POSITIONS[1];

  return (
    <div className="flex flex-col items-center gap-1.5">
      <div
        className={`relative rounded-2xl transition-transform ${
          rolling && !locked ? 'animate-wobble' : ''
        } ${locked ? 'opacity-45 grayscale-[35%]' : ''}`}
      >
        <svg
          width={68}
          height={68}
          viewBox="0 0 100 100"
          className="drop-shadow-xs"
          role="img"
          aria-label={`${label} die showing ${value}${locked ? ' (locked)' : ''}`}
        >
          <rect
            x={4}
            y={4}
            width={92}
            height={92}
            rx={20}
            fill={bgHex}
            stroke={borderHex}
            strokeWidth={5}
          />
          {pips.map(([cx, cy], idx) => (
            <circle key={idx} cx={cx} cy={cy} r={9.5} fill={pipHex} />
          ))}
        </svg>

        {locked && (
          <div className="absolute inset-0 flex items-center justify-center rounded-2xl bg-[#1F2430]/55">
            <Lock className="w-6 h-6 text-white" />
          </div>
        )}
      </div>

      <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E]">
        {label} {locked ? '· Out' : `(${value})`}
      </span>
    </div>
  );
}

const QwixxCompanion: React.FC<GameCompanionProps> = ({
  game,
  players,
  awardPoints,
  openScorekeeper,
  soundEnabled,
}) => {
  const sync = useGameSync<QwixxPublicState>(game.id);
  const soundRef = useRef(soundEnabled);
  soundRef.current = soundEnabled;

  // Host-authoritative state
  const [dice, setDice] = useState<QwixxDiceState>(() => rollQwixxDice(INITIAL_DICE, INITIAL_LOCKS));
  const [lockedRows, setLockedRows] = useState<Record<QwixxColorId, boolean>>(INITIAL_LOCKS);
  const [rolling, setRolling] = useState(false);
  const [turnCount, setTurnCount] = useState(1);
  const [activeRollerIndex, setActiveRollerIndex] = useState(0);
  const [gameScores, setGameScores] = useState<Record<string, number>>({});
  const rollIntervalRef = useRef<number | null>(null);

  // Local UI state (Sheet Layout Guide + Triangular Score Calculator)
  const [showLayoutGuide, setShowLayoutGuide] = useState(false);
  const [rowMarks, setRowMarks] = useState<Record<QwixxColorId, number>>({
    red: 0,
    yellow: 0,
    green: 0,
    blue: 0,
  });
  const [penalties, setPenalties] = useState(0);
  const [selectedPlayerId, setSelectedPlayerId] = useState<string>(() => players[0]?.id ?? '');
  const [awardBanner, setAwardBanner] = useState<string | null>(null);
  const [guestScoreSent, setGuestScoreSent] = useState(false);

  useEffect(() => {
    if (players.length > 0 && !players.some((p) => p.id === selectedPlayerId)) {
      setSelectedPlayerId(players[0].id);
    }
  }, [players, selectedPlayerId]);

  useEffect(() => {
    return () => {
      if (rollIntervalRef.current !== null) window.clearInterval(rollIntervalRef.current);
    };
  }, []);

  // Host receives guest score submissions
  useEffect(() => {
    if (!sync.isLiveRoom || !sync.isHost) return;
    sync.onAction((from, type, payload) => {
      if (type === 'submit-score') {
        const total = Math.round(Number((payload as { total?: number })?.total ?? 0));
        const matched = players.find(
          (p) => p.id === from.id || p.name.toLowerCase() === from.name.toLowerCase()
        );
        if (matched) {
          awardPoints(matched.id, total, `Qwixx Final Score (${total} pts)`);
          setGameScores((prev) => ({ ...prev, [matched.id]: total }));
          setAwardBanner(`${from.name} submitted a Qwixx score of ${total} pts!`);
          playChime(soundRef.current);
        }
      }
    });
  }, [sync, players, awardPoints]);

  // Host publishes live public state
  useEffect(() => {
    if (!sync.isLiveRoom || !sync.isHost) return;
    sync.publishState({
      dice,
      lockedRows,
      rolling,
      turnCount,
      activeRollerIndex,
      gameScores,
    });
  }, [
    sync.isLiveRoom,
    sync.isHost,
    sync.publishState,
    dice,
    lockedRows,
    rolling,
    turnCount,
    activeRollerIndex,
    gameScores,
  ]);

  const rollAllActiveDice = (advanceRoller: boolean) => {
    if (rolling) return;
    setRolling(true);

    const finalRoll = rollQwixxDice(dice, lockedRows);
    let steps = 0;

    rollIntervalRef.current = window.setInterval(() => {
      steps += 1;
      setDice((prev) => rollQwixxDice(prev, lockedRows));
      playTick(steps >= 8, soundRef.current);

      if (steps >= 10) {
        if (rollIntervalRef.current !== null) {
          window.clearInterval(rollIntervalRef.current);
          rollIntervalRef.current = null;
        }
        setDice(finalRoll);
        if (advanceRoller) {
          setTurnCount((t) => t + 1);
          if (players.length > 0) {
            setActiveRollerIndex((idx) => (idx + 1) % players.length);
          }
        }
        setRolling(false);
        playChime(soundRef.current);
      }
    }, 60);
  };

  const toggleRowLock = (color: QwixxColorId) => {
    setLockedRows((prev) => {
      const next = { ...prev, [color]: !prev[color] };
      const lockedTotal = Object.values(next).filter(Boolean).length;
      if (lockedTotal >= 2 && !prev[color]) {
        playBuzzer(soundEnabled);
      } else {
        playClick(soundEnabled);
      }
      return next;
    });
  };

  const resetQwixxGame = () => {
    setLockedRows(INITIAL_LOCKS);
    setTurnCount(1);
    setActiveRollerIndex(0);
    setGameScores({});
    setRowMarks({ red: 0, yellow: 0, green: 0, blue: 0 });
    setPenalties(0);
    setAwardBanner(null);
    setDice(rollQwixxDice(INITIAL_DICE, INITIAL_LOCKS));
    playChime(soundEnabled);
  };

  // Unified View Model
  const ps = sync.isGuest ? sync.publicState : null;
  const viewDice = sync.isGuest ? (ps?.dice ?? INITIAL_DICE) : dice;
  const viewLocks = sync.isGuest ? (ps?.lockedRows ?? INITIAL_LOCKS) : lockedRows;
  const viewRolling = sync.isGuest ? (ps?.rolling ?? false) : rolling;
  const viewTurn = sync.isGuest ? (ps?.turnCount ?? 1) : turnCount;
  const viewRollerIdx = sync.isGuest ? (ps?.activeRollerIndex ?? 0) : activeRollerIndex;
  const viewScores = sync.isGuest ? (ps?.gameScores ?? {}) : gameScores;

  const lockedCount = useMemo(
    () => Object.values(viewLocks).filter(Boolean).length,
    [viewLocks]
  );
  const isGameOverByLocks = lockedCount >= 2;

  const activeRoller = players.length > 0 ? players[viewRollerIdx % players.length] : null;
  const activeRollerColor = activeRoller ? getMarkerColor(activeRoller.colorId) : null;

  const combos = useMemo(
    () => computeQwixxLegalCombos(viewDice, viewLocks),
    [viewDice, viewLocks]
  );

  // Triangular Score Calculator
  const scoreBreakdown = useMemo(() => {
    const rPts = getQwixxRowPoints(rowMarks.red);
    const yPts = getQwixxRowPoints(rowMarks.yellow);
    const gPts = getQwixxRowPoints(rowMarks.green);
    const bPts = getQwixxRowPoints(rowMarks.blue);
    const penPts = penalties * 5;
    const total = rPts + yPts + gPts + bPts - penPts;
    return { red: rPts, yellow: yPts, green: gPts, blue: bPts, penPts, total };
  }, [rowMarks, penalties]);

  const handleBankScore = () => {
    if (sync.isGuest) {
      sync.sendAction('submit-score', { total: scoreBreakdown.total });
      setGuestScoreSent(true);
      playChime(soundEnabled);
      return;
    }
    if (!selectedPlayerId) return;
    const player = players.find((p) => p.id === selectedPlayerId);
    awardPoints(selectedPlayerId, scoreBreakdown.total, `Qwixx (${scoreBreakdown.total} pts)`);
    setGameScores((prev) => ({ ...prev, [selectedPlayerId]: scoreBreakdown.total }));
    setAwardBanner(
      `Awarded ${scoreBreakdown.total} pts to ${player?.name ?? 'Player'} in Scorekeeper!`
    );
    playChime(soundEnabled);
  };

  const leaderboard = useMemo(() => {
    return players
      .filter((p) => viewScores[p.id] !== undefined)
      .map((p) => ({ player: p, score: viewScores[p.id] }))
      .sort((a, b) => b.score - a.score);
  }, [players, viewScores]);

  return (
    <div className="space-y-5">
      {/* Top Status & Active Roller Ribbon */}
      <div className="cardstock-card rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold bg-[#BE123C] text-white">
            <Dices className="w-3.5 h-3.5" />
            Roll #{viewTurn}
          </span>

          {activeRoller && activeRollerColor && (
            <span
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold border"
              style={{
                backgroundColor: activeRollerColor.softBg,
                color: activeRollerColor.softText,
                borderColor: activeRollerColor.borderHex,
              }}
            >
              <UserCheck className="w-3.5 h-3.5" />
              Active Roller: {activeRoller.name}
            </span>
          )}

          <span
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold border ${
              isGameOverByLocks
                ? 'bg-[#FFF1F2] text-[#9F1239] border-[#FECDD3]'
                : 'bg-[#FAF7F2] text-[#1F2430] border-[#D3C9B8]'
            }`}
          >
            <Lock className="w-3 h-3" />
            {lockedCount} / 2 Rows Locked
          </span>

          {sync.isLiveRoom && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
              <Radio className="w-3 h-3" />
              {sync.isHost ? 'Hosting 6 Dice' : 'Synced 6 Dice'}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowLayoutGuide((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
          >
            <LayoutGrid className="w-3.5 h-3.5 text-[#BE123C]" />
            Whiteboard Sheet Layout
            {showLayoutGuide ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>

          {!sync.isGuest && (
            <button
              type="button"
              onClick={resetQwixxGame}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-[#525B6E] bg-[#FAF7F2] border border-[#E5DFD3] hover:bg-[#F5EFE6] hover:text-[#1F2430] transition"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              New Game
            </button>
          )}
        </div>
      </div>

      {/* Game Over Banner when 2+ Rows are Locked */}
      {isGameOverByLocks && (
        <div className="rounded-2xl p-4 sm:p-5 bg-[#FFF1F2] border-2 border-[#BE123C] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#BE123C] text-white flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display text-lg font-extrabold text-[#881337]">
                Game Over — {lockedCount} Rows Locked! Score Now!
              </h3>
              <p className="text-xs sm:text-sm text-[#9F1239]">
                Count the X&apos;s in each colored row (remember +1 bonus X for any Lock icon you marked!) and use the Triangular Score Calculator below.
              </p>
            </div>
          </div>
          {!sync.isGuest && (
            <button
              type="button"
              onClick={resetQwixxGame}
              className="px-4 py-2 rounded-xl font-bold text-xs text-white bg-[#BE123C] hover:bg-[#9F1239] transition whitespace-nowrap"
            >
              Start Fresh Game
            </button>
          )}
        </div>
      )}

      {/* Expandable Whiteboard Sheet Layout Guide */}
      {showLayoutGuide && (
        <div className="cardstock-card rounded-2xl p-5 bg-[#FAF7F2] space-y-3">
          <div>
            <h3 className="font-display text-base font-bold text-[#1F2430]">
              Quick Whiteboard Sheet Layout (Draw in 15 Seconds!)
            </h3>
            <p className="text-xs text-[#525B6E]">
              Always cross left-to-right! Need <strong>5+ X&apos;s</strong> in a row before crossing its final Lock number (12 or 2).
            </p>
          </div>
          <div className="space-y-2">
            {QWIXX_ROWS.map((row) => (
              <div
                key={row.id}
                className="flex items-center gap-1.5 overflow-x-auto pb-0.5"
              >
                <span
                  className="w-16 shrink-0 text-center py-1 rounded-lg text-[11px] font-extrabold text-white"
                  style={{ backgroundColor: row.solidBg }}
                >
                  {row.label}
                </span>
                {row.numbers.map((num) => (
                  <span
                    key={num}
                    className="w-8 h-8 shrink-0 rounded-lg border flex items-center justify-center text-xs font-extrabold"
                    style={{
                      backgroundColor: row.softBg,
                      color: row.softText,
                      borderColor: row.borderHex,
                    }}
                  >
                    {num}
                  </span>
                ))}
                <span
                  className="w-8 h-8 shrink-0 rounded-lg border flex items-center justify-center"
                  style={{
                    backgroundColor: row.softBg,
                    color: row.softText,
                    borderColor: row.borderHex,
                  }}
                  title="Lock Bonus (+1 X)"
                >
                  <Lock className="w-3.5 h-3.5" />
                </span>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E5DFD3] text-xs">
            <div className="flex items-center gap-2">
              <span className="font-bold text-[#1F2430]">4 Penalty Boxes (−5 each):</span>
              {[1, 2, 3, 4].map((n) => (
                <span
                  key={n}
                  className="w-7 h-7 rounded-md bg-white border-2 border-[#D3C9B8] inline-flex items-center justify-center text-[10px] font-bold text-[#525B6E]"
                >
                  −5
                </span>
              ))}
            </div>
            <span className="text-[11px] font-semibold text-[#525B6E]">
              4th Penalty Box also triggers Game Over immediately!
            </span>
          </div>
        </div>
      )}

      {/* 6-Dice Roller + Instant Legal Combos HUD */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: 6-Dice Tray & Row-Lock Controls */}
        <div className="lg:col-span-7 cardstock-card rounded-2xl p-5 sm:p-6 space-y-5">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-lg font-bold text-[#1F2430]">
              6-Dice Arena
            </h3>
            <span className="text-xs font-bold text-[#525B6E]">
              2 White + {4 - lockedCount} Active Colored Dice
            </span>
          </div>

          {/* 6 SVG Dice */}
          <div className="rounded-2xl bg-[#FAF7F2] border-2 border-[#E5DFD3] p-4 sm:p-5">
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-4 justify-items-center">
              <DieFaceSvg
                value={viewDice.white1}
                bgHex="#FFFFFF"
                borderHex="#64748B"
                pipHex="#1F2430"
                label="White 1"
                rolling={viewRolling}
              />
              <DieFaceSvg
                value={viewDice.white2}
                bgHex="#FFFFFF"
                borderHex="#64748B"
                pipHex="#1F2430"
                label="White 2"
                rolling={viewRolling}
              />
              {QWIXX_ROWS.map((row) => (
                <DieFaceSvg
                  key={row.id}
                  value={viewDice[row.id]}
                  bgHex={row.solidBg}
                  borderHex={row.dieBorder}
                  pipHex="#FFFFFF"
                  label={row.label}
                  locked={viewLocks[row.id]}
                  rolling={viewRolling}
                />
              ))}
            </div>
          </div>

          {/* Roll Actions (Host) */}
          {!sync.isGuest && (
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => rollAllActiveDice(true)}
                disabled={rolling}
                className="inline-flex items-center justify-center gap-2 px-7 py-3 rounded-xl font-bold text-sm text-white bg-[#BE123C] hover:bg-[#9F1239] disabled:opacity-50 shadow-sm transition"
              >
                <Dices className="w-4 h-4" />
                {rolling
                  ? 'Rolling Dice…'
                  : players.length > 0
                    ? `Next Turn & Roll`
                    : 'Roll All Active Dice'}
                {!rolling && players.length > 0 && <ArrowRight className="w-4 h-4" />}
              </button>

              <button
                type="button"
                onClick={() => rollAllActiveDice(false)}
                disabled={rolling}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-xl font-bold text-xs text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Re-Roll Same Turn
              </button>
            </div>
          )}

          {/* Row-Lock Toggles */}
          <div className="pt-4 border-t border-[#E5DFD3] space-y-2.5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-extrabold uppercase tracking-wider text-[#525B6E]">
                Row-Lock Toggles (Retires Die · 2 Locks = Game Over)
              </p>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {QWIXX_ROWS.map((row) => {
                const isLocked = viewLocks[row.id];
                return (
                  <button
                    key={row.id}
                    type="button"
                    disabled={sync.isGuest}
                    onClick={() => toggleRowLock(row.id)}
                    className={`flex items-center justify-between px-3 py-2.5 rounded-xl border-2 text-xs font-extrabold transition ${
                      isLocked
                        ? 'bg-[#1F2430] text-white border-[#1F2430]'
                        : 'bg-white text-[#1F2430] hover:bg-[#FAF7F2]'
                    } disabled:cursor-default`}
                    style={!isLocked ? { borderColor: row.borderHex } : undefined}
                  >
                    <span className="flex items-center gap-1.5">
                      <span
                        className="w-3 h-3 rounded-full"
                        style={{ backgroundColor: row.solidBg }}
                      />
                      {row.label} ({row.lockNumber})
                    </span>
                    {isLocked ? (
                      <Lock className="w-3.5 h-3.5 text-[#FDE68A]" />
                    ) : (
                      <LockOpen className="w-3.5 h-3.5 text-[#64748B]" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: Instant Legal Combos HUD */}
        <div className="lg:col-span-5 cardstock-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#BE123C]" />
            <h3 className="font-display text-base font-bold text-[#1F2430]">
              Instant Legal Combos HUD
            </h3>
          </div>

          {/* Action 1: EVERYONE White Sum */}
          <div className="rounded-2xl bg-[#1F2430] text-white p-4 flex items-center justify-between gap-3">
            <div>
              <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-white/15 text-[#FDE68A]">
                Action 1 · Everyone May Mark
              </span>
              <p className="mt-1 text-xs text-[#E5DFD3]">
                White {viewDice.white1} + White {viewDice.white2} in ANY unlocked row
              </p>
            </div>
            <div className="w-16 h-16 rounded-2xl bg-white text-[#1F2430] font-display text-4xl font-extrabold flex items-center justify-center shrink-0 shadow-sm tabular-nums">
              {combos.whiteSum}
            </div>
          </div>

          {/* Action 2: Active Player White + Color Sums */}
          <div className="space-y-2">
            <p className="text-xs font-extrabold uppercase tracking-wider text-[#525B6E]">
              Action 2 · {activeRoller ? `${activeRoller.name} Only` : 'Active Roller Only'} (White + Color)
            </p>

            <div className="space-y-2">
              {QWIXX_ROWS.map((row) => {
                const isLocked = viewLocks[row.id];
                const sums = combos.byColor[row.id];
                return (
                  <div
                    key={row.id}
                    className="rounded-xl px-3.5 py-2.5 border flex items-center justify-between gap-2"
                    style={{
                      backgroundColor: isLocked ? '#F8FAFC' : row.softBg,
                      borderColor: isLocked ? '#CBD5E1' : row.borderHex,
                    }}
                  >
                    <div>
                      <p
                        className="text-sm font-extrabold"
                        style={{ color: isLocked ? '#64748B' : row.softText }}
                      >
                        {row.label} Row ({row.direction === 'asc' ? '2 → 12' : '12 → 2'})
                      </p>
                      <p className="text-[11px] font-semibold text-[#525B6E]">
                        {isLocked
                          ? 'Row Locked — Die Retired'
                          : `Die ${viewDice[row.id]} + White (${viewDice.white1} or ${viewDice.white2})`}
                      </p>
                    </div>

                    {isLocked ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-extrabold bg-[#475569] text-white">
                        <Lock className="w-3 h-3" />
                        Locked
                      </span>
                    ) : (
                      <div className="flex items-center gap-1.5">
                        {sums.map((val) => (
                          <span
                            key={val}
                            className="min-w-[40px] h-10 px-2.5 rounded-xl text-white font-display text-xl font-extrabold flex items-center justify-center shadow-xs tabular-nums"
                            style={{ backgroundColor: row.chipBg }}
                          >
                            {val}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <p className="text-[11px] text-[#525B6E] bg-[#FAF7F2] border border-[#E5DFD3] rounded-xl px-3 py-2">
            <strong>Penalty Reminder:</strong> Only the Active Roller takes a <strong>−5 pt</strong> Penalty Box if they cross off 0 numbers on their turn!
          </p>
        </div>
      </div>

      {/* Interactive Triangular Score Calculator */}
      <div className="cardstock-card rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Trophy className="w-5 h-5 text-[#BE123C]" />
            <div>
              <h3 className="font-display text-base font-bold text-[#1F2430]">
                Triangular Score Calculator
              </h3>
              <p className="text-xs text-[#525B6E]">
                Count X&apos;s per row (including Lock bonus X!) · 1=1, 2=3, 3=6, 4=10, 5=15, 6=21, 7=28, 8=36, 9=45, 10=55, 11=66, 12=78
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setRowMarks({ red: 0, yellow: 0, green: 0, blue: 0 });
              setPenalties(0);
              setGuestScoreSent(false);
              playClick(soundEnabled);
            }}
            className="text-xs font-bold text-[#9F1239] hover:underline"
          >
            Clear Calculator
          </button>
        </div>

        {/* 4 Colored Row Mark Counters + Penalty Counter */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {QWIXX_ROWS.map((row) => {
            const count = rowMarks[row.id];
            const pts = scoreBreakdown[row.id];
            return (
              <div
                key={row.id}
                className="rounded-xl p-3.5 border space-y-2.5"
                style={{ backgroundColor: row.softBg, borderColor: row.borderHex }}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold" style={{ color: row.softText }}>
                    {row.label} X&apos;s
                  </span>
                  <span
                    className="px-2 py-0.5 rounded-full text-xs font-extrabold text-white tabular-nums"
                    style={{ backgroundColor: row.solidBg }}
                  >
                    +{pts}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setRowMarks((prev) => ({
                        ...prev,
                        [row.id]: Math.max(0, prev[row.id] - 1),
                      }));
                      playClick(soundEnabled);
                    }}
                    disabled={count === 0}
                    aria-label={`Decrease ${row.label} marks`}
                    className="w-8 h-8 rounded-lg bg-white border border-[#D3C9B8] text-[#1F2430] disabled:opacity-40 flex items-center justify-center"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="font-display text-2xl font-extrabold text-[#1F2430] tabular-nums">
                    {count}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setRowMarks((prev) => ({
                        ...prev,
                        [row.id]: Math.min(12, prev[row.id] + 1),
                      }));
                      playClick(soundEnabled);
                    }}
                    disabled={count >= 12}
                    aria-label={`Increase ${row.label} marks`}
                    className="w-8 h-8 rounded-lg text-white disabled:opacity-40 flex items-center justify-center"
                    style={{ backgroundColor: row.solidBg }}
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}

          {/* Penalty Boxes Counter */}
          <div className="rounded-xl p-3.5 border border-[#D3C9B8] bg-[#FAF7F2] space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-[#1F2430]">Penalties</span>
              <span className="px-2 py-0.5 rounded-full text-xs font-extrabold bg-[#1F2430] text-white tabular-nums">
                −{scoreBreakdown.penPts}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  setPenalties((p) => Math.max(0, p - 1));
                  playClick(soundEnabled);
                }}
                disabled={penalties === 0}
                aria-label="Decrease penalties"
                className="w-8 h-8 rounded-lg bg-white border border-[#D3C9B8] text-[#1F2430] disabled:opacity-40 flex items-center justify-center"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="font-display text-2xl font-extrabold text-[#BE123C] tabular-nums">
                {penalties}
              </span>
              <button
                type="button"
                onClick={() => {
                  setPenalties((p) => Math.min(4, p + 1));
                  playClick(soundEnabled);
                }}
                disabled={penalties >= 4}
                aria-label="Increase penalties"
                className="w-8 h-8 rounded-lg bg-[#BE123C] text-white disabled:opacity-40 flex items-center justify-center"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Triangular Reference Strip */}
        <div className="overflow-x-auto pb-1">
          <div className="inline-flex items-center gap-1 min-w-full">
            {QWIXX_TRIANGULAR_TABLE.slice(1).map((pts, idx) => (
              <div
                key={idx}
                className="flex-1 min-w-[44px] rounded-lg bg-[#FAF7F2] border border-[#E5DFD3] px-1.5 py-1 text-center"
              >
                <div className="text-[10px] font-bold text-[#525B6E]">{idx + 1}×</div>
                <div className="text-xs font-extrabold text-[#1F2430] tabular-nums">{pts}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Final Score Total & Push to Scorekeeper */}
        <div className="rounded-2xl bg-[#FFF1F2] border-2 border-[#FECDD3] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#9F1239]">
              Final Qwixx Score
            </p>
            <div className="flex items-baseline gap-2">
              <span className="font-display text-3xl font-extrabold text-[#1F2430] tabular-nums">
                {scoreBreakdown.total} pts
              </span>
              <span className="text-xs font-semibold text-[#525B6E]">
                (R {scoreBreakdown.red} + Y {scoreBreakdown.yellow} + G {scoreBreakdown.green} + B {scoreBreakdown.blue} − {scoreBreakdown.penPts})
              </span>
            </div>
          </div>

          {sync.isGuest ? (
            <button
              type="button"
              onClick={handleBankScore}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm text-white bg-[#BE123C] hover:bg-[#9F1239] transition"
            >
              <Send className="w-4 h-4" />
              {guestScoreSent ? 'Resend Score to Host' : `Send ${scoreBreakdown.total} pts to Host`}
            </button>
          ) : players.length > 0 ? (
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={selectedPlayerId}
                onChange={(e) => setSelectedPlayerId(e.target.value)}
                aria-label="Select player to award Qwixx score"
                className="px-3 py-2.5 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#BE123C]"
              >
                {players.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleBankScore}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl font-bold text-sm text-white bg-[#047857] hover:bg-[#065F46] transition"
              >
                <Check className="w-4 h-4" />
                Award to Scorekeeper
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={openScorekeeper}
              className="px-4 py-2.5 rounded-xl font-bold text-xs text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
            >
              Open Scorekeeper to Add Players
            </button>
          )}
        </div>

        {awardBanner && !sync.isGuest && (
          <p className="text-xs font-bold text-[#065F46] bg-[#ECFDF5] border border-[#A7F3D0] rounded-xl px-3 py-2">
            {awardBanner}
          </p>
        )}

        {/* Session Leaderboard */}
        {leaderboard.length > 0 && (
          <div className="pt-2 border-t border-[#E5DFD3] space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-extrabold uppercase tracking-wider text-[#525B6E]">
                Qwixx Table Leaderboard
              </p>
              <button
                type="button"
                onClick={openScorekeeper}
                className="text-xs font-bold text-[#1D4ED8] hover:underline"
              >
                Full Scorekeeper
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {leaderboard.map(({ player, score }, idx) => {
                const col = getMarkerColor(player.colorId);
                return (
                  <div
                    key={player.id}
                    className={`flex items-center justify-between px-3 py-2 rounded-xl border ${
                      idx === 0
                        ? 'bg-[#FFFBEB] border-[#FDE68A]'
                        : 'bg-white border-[#E5DFD3]'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-extrabold text-[#525B6E]">#{idx + 1}</span>
                      <span
                        className="w-3 h-3 rounded-full"
                        style={{ backgroundColor: col.hex }}
                      />
                      <span className="text-sm font-bold text-[#1F2430]">{player.name}</span>
                    </div>
                    <span className="font-display text-base font-extrabold text-[#BE123C] tabular-nums">
                      {score} pts
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default QwixxCompanion;
