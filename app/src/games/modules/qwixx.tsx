import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Dices,
  LayoutGrid,
  Lock,
  LockOpen,
  Minus,
  Plus,
  Radio,
  RotateCcw,
  Send,
  Trophy,
} from 'lucide-react';
import type { GameCompanionProps } from '../../types/game';
import {
  ChoicePills,
  CollapsiblePanel,
  CompactScoreStrip,
  ConfirmButton,
  OptionsDisclosure,
  PrimaryButton,
  RoundEndCard,
  SecondaryButton,
  ShowTableButton,
  StageCard,
} from '../../components/GameFlow';
import { useGameSync } from '../../hooks/useGameSync';
import { getMarkerColor } from '../../utils/colors';
import { playBuzzer, playChime, playClick, playTick } from '../../utils/audio';
import {
  computeQwixxLegalCombos,
  getQwixxRowPoints,
  getQwixxRowsForVariant,
  rollQwixxDice,
  type QwixxColorId,
  type QwixxDiceState,
  type QwixxVariantId,
} from '../data/qwixx';

interface QwixxPublicState {
  dice: QwixxDiceState;
  lockedRows: Record<QwixxColorId, boolean>;
  rolling: boolean;
  turnCount: number;
  activeRollerIndex: number;
  gameScores: Record<string, number>;
  variant: QwixxVariantId;
  endedByPenalties: boolean;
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
  const [variant, setVariant] = useState<QwixxVariantId>('classic');
  const [endedByPenalties, setEndedByPenalties] = useState(false);
  const rollIntervalRef = useRef<number | null>(null);

  // Local UI state (Triangular Score Calculator — collapsed during play, auto-opens on 2 locks!)
  const [scoreOpen, setScoreOpen] = useState(false);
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
      variant,
      endedByPenalties,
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
    variant,
    endedByPenalties,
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
    setEndedByPenalties(false);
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
  const viewVariant: QwixxVariantId = sync.isGuest ? (ps?.variant ?? 'classic') : variant;
  const viewEndedByPenalties = sync.isGuest ? (ps?.endedByPenalties ?? false) : endedByPenalties;
  const activeRows = useMemo(() => getQwixxRowsForVariant(viewVariant), [viewVariant]);

  const lockedCount = useMemo(
    () => Object.values(viewLocks).filter(Boolean).length,
    [viewLocks]
  );
  const isGameOver = lockedCount >= 2 || viewEndedByPenalties;

  // Auto-open Score Calculator the moment 2+ rows are locked or 4th penalty ends the game!
  useEffect(() => {
    if (isGameOver) {
      setScoreOpen(true);
    }
  }, [isGameOver]);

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
      `Awarded ${scoreBreakdown.total} pts to ${player?.name ?? 'Player'} in Scoreboard!`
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
    <div className="space-y-3">
      {/* Compact Status Strip */}
      <CompactScoreStrip
        left={`Roll #${viewTurn}`}
        items={[
          ...(activeRoller && activeRollerColor
            ? [
                {
                  label: activeRoller.name,
                  value: 'Active',
                  dotColor: activeRollerColor.hex,
                  highlight: true,
                },
              ]
            : []),
          {
            label: 'Locks',
            value: `${lockedCount}/2`,
            tone: isGameOver ? ('coral' as const) : ('neutral' as const),
          },
        ]}
        right={
          sync.isLiveRoom ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
              <Radio className="w-3 h-3" />
              Live
            </span>
          ) : undefined
        }
      />

      {/* Game Over Banner when 2+ Rows are Locked or 4th Penalty Triggered */}
      {isGameOver && (
        <RoundEndCard
          eyebrow="Game Over"
          title={
            lockedCount >= 2
              ? `${lockedCount} Rows Locked — Score Now!`
              : '4th Penalty Reached — Score Now!'
          }
          detail="Count X's per row (+1 bonus X for any Lock icon) in Score Game below."
          tone="coral"
          icon={<AlertTriangle className="w-5 h-5" />}
          primaryAction={
            !sync.isGuest
              ? {
                  label: 'Start Fresh Game',
                  onClick: () => {
                    resetQwixxGame();
                    setScoreOpen(false);
                  },
                  icon: <RotateCcw className="w-4 h-4" />,
                }
              : {
                  label: 'Open Score Calculator',
                  onClick: () => setScoreOpen(true),
                  icon: <Trophy className="w-4 h-4" />,
                }
          }
        />
      )}

      {/* Main 6-Dice Arena + 1-Glance Legal Combos */}
      <StageCard
        accentColor={game.accentColor}
        headerAction={
          <ShowTableButton
            title={`Qwixx · Roll #${viewTurn}`}
            subtitle={
              activeRoller
                ? `${activeRoller.name}'s Roll · White Sum ${combos.whiteSum}`
                : `White Sum ${combos.whiteSum} · ${lockedCount}/2 Locks`
            }
            accentColor={game.accentColor}
          >
            <div className="bg-white rounded-3xl border border-[#E5DFD3] shadow-md p-5 sm:p-8 space-y-6">
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-4 justify-items-center">
                <DieFaceSvg
                  value={viewDice.white1}
                  bgHex="#FFFFFF"
                  borderHex="#64748B"
                  pipHex="#1F2430"
                  label="White 1"
                />
                <DieFaceSvg
                  value={viewDice.white2}
                  bgHex="#FFFFFF"
                  borderHex="#64748B"
                  pipHex="#1F2430"
                  label="White 2"
                />
                {activeRows.map((row) => {
                  const isYellow = row.id === 'yellow';
                  return (
                    <DieFaceSvg
                      key={`fs-${row.id}`}
                      value={viewDice[row.id]}
                      bgHex={isYellow ? '#FACC15' : row.solidBg}
                      borderHex={isYellow ? '#A16207' : row.dieBorder}
                      pipHex={isYellow ? '#1F2430' : '#FFFFFF'}
                      label={row.label}
                      locked={viewLocks[row.id]}
                    />
                  );
                })}
              </div>

              <div className="rounded-2xl bg-[#1F2430] text-white px-5 py-4 flex items-center justify-between gap-4">
                <div>
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[#FDE68A]">
                    Everyone May Mark
                  </span>
                  <p className="text-sm text-[#E5DFD3]">White 1 + White 2 on any unlocked row</p>
                </div>
                <div className="min-w-[64px] h-14 px-4 rounded-2xl bg-white text-[#1F2430] font-display text-4xl font-extrabold flex items-center justify-center tabular-nums">
                  {combos.whiteSum}
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-extrabold uppercase tracking-wider text-[#525B6E]">
                  {activeRoller
                    ? `${activeRoller.name} Only (White + Color)`
                    : 'Active Roller Only (White + Color)'}
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {activeRows.map((row) => {
                    const isLocked = viewLocks[row.id];
                    const sums = combos.byColor[row.id];
                    return (
                      <div
                        key={`fs-combo-${row.id}`}
                        className="rounded-2xl p-3 border-2 flex items-center justify-between gap-2"
                        style={{
                          backgroundColor: isLocked ? '#F8FAFC' : row.softBg,
                          borderColor: isLocked ? '#CBD5E1' : row.borderHex,
                        }}
                      >
                        <span
                          className="text-sm font-extrabold"
                          style={{ color: isLocked ? '#64748B' : row.softText }}
                        >
                          {row.label}
                        </span>
                        {isLocked ? (
                          <Lock className="w-5 h-5 text-[#64748B]" />
                        ) : (
                          <div className="flex items-center gap-1.5">
                            {sums.map((val) => (
                              <span
                                key={val}
                                className="min-w-[36px] h-10 px-2 rounded-xl text-white font-display text-xl font-extrabold flex items-center justify-center tabular-nums"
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
            </div>
          </ShowTableButton>
        }
        footer={
          !sync.isGuest ? (
            <PrimaryButton
              tone="coral"
              size="lg"
              fullWidth
              disabled={rolling}
              icon={<Dices className="w-5 h-5" />}
              trailingIcon={!rolling && players.length > 0 ? <ArrowRight className="w-4 h-4" /> : undefined}
              onClick={() => rollAllActiveDice(true)}
            >
              {rolling ? 'Rolling Dice…' : 'Roll Next Turn'}
            </PrimaryButton>
          ) : undefined
        }
      >
        <div className="space-y-4">
          {/* 6 SVG Dice */}
          <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] p-3.5 sm:p-4">
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-3 justify-items-center">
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
              {activeRows.map((row) => {
                const isYellow = row.id === 'yellow';
                return (
                  <DieFaceSvg
                    key={row.id}
                    value={viewDice[row.id]}
                    bgHex={isYellow ? '#FACC15' : row.solidBg}
                    borderHex={isYellow ? '#A16207' : row.dieBorder}
                    pipHex={isYellow ? '#1F2430' : '#FFFFFF'}
                    label={row.label}
                    locked={viewLocks[row.id]}
                    rolling={viewRolling}
                  />
                );
              })}
            </div>
          </div>

          {/* Crisp 1-Glance Combos Strip */}
          <div className="space-y-2">
            {/* Everyone: White Sum */}
            <div className="rounded-xl bg-[#1F2430] text-white px-4 py-2.5 flex items-center justify-between gap-3">
              <div>
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#FDE68A]">
                  Everyone May Mark
                </span>
                <p className="text-xs text-[#E5DFD3]">Any unlocked row</p>
              </div>
              <div className="min-w-[48px] h-11 px-3 rounded-xl bg-white text-[#1F2430] font-display text-3xl font-extrabold flex items-center justify-center tabular-nums">
                {combos.whiteSum}
              </div>
            </div>

            {/* Active Roller: White + Color Chips */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 px-0.5">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E]">
                  {activeRoller
                    ? `${activeRoller.name} Only (White + Color)`
                    : 'Active Roller Only (White + Color)'}
                </span>
                <span className="text-[10px] font-bold text-[#9F1239]">
                  No mark = −5 penalty
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {activeRows.map((row) => {
                  const isLocked = viewLocks[row.id];
                  const sums = combos.byColor[row.id];
                  return (
                    <div
                      key={row.id}
                      className="rounded-xl px-2.5 py-2 border flex items-center justify-between gap-1.5"
                      style={{
                        backgroundColor: isLocked ? '#F8FAFC' : row.softBg,
                        borderColor: isLocked ? '#CBD5E1' : row.borderHex,
                      }}
                    >
                      <div className="min-w-0">
                        <p
                          className="text-xs font-extrabold leading-tight"
                          style={{ color: isLocked ? '#64748B' : row.softText }}
                        >
                          {row.label}
                        </p>
                        <p className="text-[10px] font-bold text-[#525B6E]">
                          {viewVariant === 'mixed'
                            ? `Lock ${row.lockNumber}`
                            : row.direction === 'asc'
                              ? '2→12'
                              : '12→2'}
                        </p>
                      </div>
                      {isLocked ? (
                        <Lock className="w-4 h-4 text-[#64748B] shrink-0" />
                      ) : (
                        <div className="flex items-center gap-1 shrink-0">
                          {sums.map((val) => (
                            <span
                              key={val}
                              className="min-w-[30px] h-8 px-1.5 rounded-lg text-white font-display text-base font-extrabold flex items-center justify-center tabular-nums"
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
          </div>
        </div>
      </StageCard>

      {/* ROW LOCKS & OPTIONS DISCLOSURE */}
      <OptionsDisclosure
        label="Row Locks & Options"
        summary={[
          `${lockedCount}/2 Locks`,
          viewVariant === 'mixed' ? 'Mixed Sheet' : 'Classic Sheet',
        ]}
      >
        <div className="space-y-2">
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E]">
            Row Locks (Retires Die · 2 Locks or 4th Penalty = Game Over)
          </div>
          <p className="text-[11px] text-[#525B6E]">
            Need 5+ X&apos;s in a row to cross its end number &amp; lock it (+1 bonus X).
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {activeRows.map((row) => {
              const isLocked = viewLocks[row.id];
              return (
                <button
                  key={row.id}
                  type="button"
                  disabled={sync.isGuest}
                  onClick={() => toggleRowLock(row.id)}
                  className={`flex items-center justify-between px-3 py-2 rounded-xl border-2 text-xs font-extrabold transition ${
                    isLocked
                      ? 'bg-[#1F2430] text-white border-[#1F2430]'
                      : 'bg-white text-[#1F2430] hover:bg-[#FAF7F2]'
                  } disabled:cursor-default`}
                  style={!isLocked ? { borderColor: row.borderHex } : undefined}
                >
                  <span className="flex items-center gap-1.5">
                    <span
                      className="w-2.5 h-2.5 rounded-full"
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

        {!sync.isGuest && (
          <div className="space-y-2.5 pt-2 border-t border-[#EDE7DC]">
            <ChoicePills<QwixxVariantId>
              label="Whiteboard Sheet Variant"
              value={variant}
              onChange={(next) => {
                setVariant(next);
                playClick(soundEnabled);
              }}
              accentColor={game.accentColor}
              size="sm"
              options={[
                { value: 'classic', label: 'Classic (2→12 / 12→2)' },
                { value: 'mixed', label: 'Mixed Numbers' },
              ]}
            />
            <div className="flex flex-wrap gap-2">
              <SecondaryButton
                size="sm"
                variant="outline"
                disabled={rolling}
                icon={<RotateCcw className="w-3.5 h-3.5" />}
                onClick={() => rollAllActiveDice(false)}
              >
                Re-Roll Same Turn
              </SecondaryButton>
              <SecondaryButton
                size="sm"
                variant={endedByPenalties ? 'warm' : 'outline'}
                icon={<AlertTriangle className="w-3.5 h-3.5 text-[#BE123C]" />}
                onClick={() => {
                  setEndedByPenalties((v) => {
                    if (!v) playBuzzer(soundEnabled);
                    else playClick(soundEnabled);
                    return !v;
                  });
                }}
              >
                {endedByPenalties ? 'Undo 4th Penalty End' : '4th Penalty End'}
              </SecondaryButton>
              <ConfirmButton
                label="New Game"
                confirmLabel="Confirm New Game?"
                icon={<RotateCcw className="w-3.5 h-3.5" />}
                onConfirm={() => {
                  resetQwixxGame();
                  setScoreOpen(false);
                }}
              />
            </div>
          </div>
        )}

        {/* Whiteboard Sheet Layout Reference */}
        <details className="pt-2 border-t border-[#EDE7DC]">
          <summary className="text-xs font-extrabold text-[#1F2430] cursor-pointer flex items-center gap-1.5">
            <LayoutGrid className="w-3.5 h-3.5 text-[#BE123C]" />
            <span>
              Whiteboard Sheet Layout ({viewVariant === 'mixed' ? 'Mixed Numbers' : 'Classic'})
            </span>
          </summary>
          <div className="mt-2.5 space-y-1.5">
            {activeRows.map((row) => (
              <div key={row.id} className="flex items-center gap-1 overflow-x-auto pb-0.5">
                <span
                  className="w-14 shrink-0 text-center py-1 rounded-md text-[10px] font-extrabold text-white"
                  style={{ backgroundColor: row.solidBg }}
                >
                  {row.label}
                </span>
                {row.numbers.map((num) => (
                  <span
                    key={num}
                    className="w-7 h-7 shrink-0 rounded-md border flex items-center justify-center text-[11px] font-extrabold"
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
                  className="w-7 h-7 shrink-0 rounded-md border flex items-center justify-center"
                  style={{
                    backgroundColor: row.softBg,
                    color: row.softText,
                    borderColor: row.borderHex,
                  }}
                  title="Lock Bonus (+1 X)"
                >
                  <Lock className="w-3 h-3" />
                </span>
              </div>
            ))}
          </div>
        </details>
      </OptionsDisclosure>

      {/* COLLAPSIBLE SCORE CALCULATOR (Auto-Opens at 2 Locked Rows) */}
      <CollapsiblePanel
        title="Score Game"
        badge={`${scoreBreakdown.total} pts`}
        icon={<Trophy className="w-4 h-4 text-[#BE123C]" />}
        open={scoreOpen}
        onOpenChange={setScoreOpen}
      >
        <div className="space-y-3.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#525B6E]">
              Count X&apos;s per row (include Lock bonus X)
            </span>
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
              Clear
            </button>
          </div>

          {/* 4 Colored Row Mark Counters + Penalty Counter */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
            {activeRows.map((row) => {
              const count = rowMarks[row.id];
              const pts = scoreBreakdown[row.id];
              return (
                <div
                  key={row.id}
                  className="rounded-xl p-3 border space-y-2"
                  style={{ backgroundColor: row.softBg, borderColor: row.borderHex }}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold" style={{ color: row.softText }}>
                      {row.label}
                    </span>
                    <span
                      className="px-2 py-0.5 rounded-full text-[11px] font-extrabold text-white tabular-nums"
                      style={{ backgroundColor: row.solidBg }}
                    >
                      +{pts}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-1.5">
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
                    <span className="font-display text-xl font-extrabold text-[#1F2430] tabular-nums">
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
            <div className="rounded-xl p-3 border border-[#D3C9B8] bg-[#FAF7F2] space-y-2 col-span-2 sm:col-span-1">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-[#1F2430]">Penalties</span>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-[#1F2430] text-white tabular-nums">
                  −{scoreBreakdown.penPts}
                </span>
              </div>

              <div className="flex items-center justify-between gap-1.5">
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
                <span className="font-display text-xl font-extrabold text-[#BE123C] tabular-nums">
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

          {/* Final Score Total & Push to Scorekeeper */}
          <div className="rounded-xl bg-[#FFF1F2] border border-[#FECDD3] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#9F1239]">
                Final Score
              </p>
              <div className="flex items-baseline gap-2 flex-wrap">
                <span className="font-display text-3xl font-extrabold text-[#1F2430] tabular-nums">
                  {scoreBreakdown.total} pts
                </span>
                <span className="text-xs font-semibold text-[#525B6E]">
                  ({scoreBreakdown.red}+{scoreBreakdown.yellow}+{scoreBreakdown.green}+{scoreBreakdown.blue}−{scoreBreakdown.penPts})
                </span>
              </div>
            </div>

            {sync.isGuest ? (
              <PrimaryButton
                tone="coral"
                icon={<Send className="w-4 h-4" />}
                onClick={handleBankScore}
              >
                {guestScoreSent ? 'Resend to Host' : `Send ${scoreBreakdown.total} pts`}
              </PrimaryButton>
            ) : players.length > 0 ? (
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={selectedPlayerId}
                  onChange={(e) => setSelectedPlayerId(e.target.value)}
                  aria-label="Select player to award Qwixx score"
                  className="px-3 py-2 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#BE123C]"
                >
                  {players.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
                <PrimaryButton
                  tone="emerald"
                  icon={<Check className="w-4 h-4" />}
                  onClick={handleBankScore}
                >
                  Award
                </PrimaryButton>
              </div>
            ) : (
              <SecondaryButton size="sm" variant="outline" onClick={openScorekeeper}>
                Add Players
              </SecondaryButton>
            )}
          </div>

          {awardBanner && !sync.isGuest && (
            <p className="text-xs font-bold text-[#065F46] bg-[#ECFDF5] border border-[#A7F3D0] rounded-xl px-3 py-2">
              {awardBanner}
            </p>
          )}

          {leaderboard.length > 0 && (
            <div className="pt-2 border-t border-[#EDE7DC] space-y-1.5">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E]">
                Recorded Scores
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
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
                          className="w-2.5 h-2.5 rounded-full"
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
      </CollapsiblePanel>
    </div>
  );
};

export default QwixxCompanion;
