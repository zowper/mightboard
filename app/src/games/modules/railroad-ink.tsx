import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Dices,
  Map as MapIcon,
  Minus,
  Plus,
  Radio,
  RotateCcw,
  Send,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import type { GameCompanionProps } from '../../types/game';
import {
  CollapsiblePanel,
  ConfirmButton,
  GameStepBar,
  OptionsDisclosure,
  PrimaryButton,
  RoundEndCard,
  SecondaryButton,
  ShowTableButton,
  StageCard,
} from '../../components/GameFlow';
import { useGameSync } from '../../hooks/useGameSync';
import { getMarkerColor } from '../../utils/colors';
import { playChime, playClick, playTick } from '../../utils/audio';
import {
  BOARD_7X7_EXITS,
  dealRailroadInkGoals,
  getExitNetworkPoints,
  rollFourRouteDice,
  SPECIAL_ROUTE_TILES,
  type RailroadInkGoalCard,
  type RolledRouteDie,
  type RouteSide,
  type RouteTileDef,
} from '../data/railroad-ink';

interface RailroadInkPublicState {
  roundNumber: number; // 1..7
  dice: RolledRouteDie[];
  rolling: boolean;
  roundHistory: { round: number; dice: RolledRouteDie[] }[];
  gameScores: Record<string, number>;
  goalsEnabled: boolean;
  activeGoals: RailroadInkGoalCard[];
}

const SIDE_POINT: Record<RouteSide, [number, number]> = {
  N: [50, 0],
  E: [100, 50],
  S: [50, 100],
  W: [0, 50],
};

function isOpposite(a: RouteSide, b: RouteSide): boolean {
  return (
    (a === 'N' && b === 'S') ||
    (a === 'S' && b === 'N') ||
    (a === 'E' && b === 'W') ||
    (a === 'W' && b === 'E')
  );
}

/**
 * Builds crisp SVG path(s) connecting a set of edges on a 100×100 tile.
 */
function buildRoutePaths(sides: RouteSide[], hasCenterStop: boolean): string[] {
  if (sides.length === 0) return [];
  if (sides.length === 2 && !hasCenterStop) {
    const [a, b] = sides;
    const [x1, y1] = SIDE_POINT[a];
    const [x2, y2] = SIDE_POINT[b];
    if (isOpposite(a, b)) {
      return [`M ${x1} ${y1} L ${x2} ${y2}`];
    }
    return [`M ${x1} ${y1} Q 50 50 ${x2} ${y2}`];
  }
  return sides.map((s) => {
    const [x, y] = SIDE_POINT[s];
    return `M ${x} ${y} L 50 50`;
  });
}

/**
 * Crisp, unmistakable high-contrast SVG renderer for every Railroad Ink die face & Special Route.
 * - Highways: Cobalt blue roadbed with dashed white/blue centerline
 * - Railways: Dark charcoal track with perpendicular sleeper cross-ties
 * - Overpass: Highway cleanly bridging over Railway with guardrails (unconnected)
 * - Station: Bold central transfer square linking Highways and Railways
 */
function RouteTileSvg({
  tile,
  size = 88,
}: {
  tile: RouteTileDef;
  size?: number;
}) {
  const highwayPaths = buildRoutePaths(tile.highways, Boolean(tile.hasStation));
  const railPaths = buildRoutePaths(tile.rails, Boolean(tile.hasStation));

  const renderRailways = () =>
    railPaths.map((d, i) => (
      <g key={`rail-${i}`}>
        {/* Perpendicular cross-ties (sleepers) */}
        <path
          d={d}
          fill="none"
          stroke="#334155"
          strokeWidth={17}
          strokeDasharray="3.5 6.5"
          strokeLinecap="butt"
        />
        {/* Main steel rail */}
        <path
          d={d}
          fill="none"
          stroke="#1F2430"
          strokeWidth={5.5}
          strokeLinecap="butt"
        />
        {/* Crisp inner highlight */}
        <path
          d={d}
          fill="none"
          stroke="#F8FAFC"
          strokeWidth={1.6}
          strokeLinecap="butt"
        />
      </g>
    ));

  const renderHighways = () => (
    <g>
      {highwayPaths.map((d, i) => (
        <path
          key={`hw-outer-${i}`}
          d={d}
          fill="none"
          stroke="#1D4ED8"
          strokeWidth={22}
          strokeLinecap="butt"
        />
      ))}
      {tile.highways.length >= 3 && !tile.hasStation && (
        <circle cx={50} cy={50} r={11} fill="#1D4ED8" />
      )}
      {highwayPaths.map((d, i) => (
        <path
          key={`hw-inner-${i}`}
          d={d}
          fill="none"
          stroke="#DBEAFE"
          strokeWidth={15}
          strokeLinecap="butt"
        />
      ))}
      {tile.highways.length >= 3 && !tile.hasStation && (
        <circle cx={50} cy={50} r={7.5} fill="#DBEAFE" />
      )}
      {highwayPaths.map((d, i) => (
        <path
          key={`hw-dash-${i}`}
          d={d}
          fill="none"
          stroke="#1D4ED8"
          strokeWidth={2.8}
          strokeDasharray="6 5"
          strokeLinecap="butt"
        />
      ))}
    </g>
  );

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      className="rounded-xl bg-white border-2 border-[#D3C9B8] shadow-xs shrink-0"
      role="img"
      aria-label={tile.name}
    >
      {/* Subtle warm grid corner ticks */}
      <rect x={1} y={1} width={98} height={98} rx={10} fill="#FFFFFF" />

      {/* Layer 1: Railways */}
      {renderRailways()}

      {/* Layer 2: Overpass Bridge Separation Mask (so bridge clearly crosses WITHOUT connecting!) */}
      {tile.isOverpass && (
        <g>
          <rect x={34} y={34} width={32} height={32} fill="#FFFFFF" />
          <path
            d="M 31 30 L 35 34 L 35 66 L 31 70"
            fill="none"
            stroke="#1E3A8A"
            strokeWidth={2.6}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M 69 30 L 65 34 L 65 66 L 69 70"
            fill="none"
            stroke="#1E3A8A"
            strokeWidth={2.6}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      )}

      {/* Layer 3: Highways */}
      {renderHighways()}

      {/* Layer 4: Center Junction Rail Dot for 3/4-way non-station rails */}
      {tile.rails.length >= 3 && !tile.hasStation && (
        <circle cx={50} cy={50} r={6} fill="#1F2430" stroke="#F8FAFC" strokeWidth={1.8} />
      )}

      {/* Layer 5: Central Station Square */}
      {tile.hasStation && (
        <g>
          <rect
            x={32}
            y={32}
            width={36}
            height={36}
            rx={6}
            fill="#1F2430"
            stroke="#FFFFFF"
            strokeWidth={3}
          />
          <rect
            x={40}
            y={40}
            width={20}
            height={20}
            rx={3}
            fill="#FAF7F2"
            stroke="#B45309"
            strokeWidth={2}
          />
          <circle cx={50} cy={50} r={4} fill="#1F2430" />
        </g>
      )}
    </svg>
  );
}

/**
 * 7×7 Whiteboard Exit Blueprint SVG showing exact Highway & Rail edge exits + 3×3 Center Bonus Box.
 */
function ExitBlueprintSvg() {
  const n = 7;
  const cell = 34;
  const margin = 36;
  const total = margin * 2 + n * cell;

  return (
    <div className="flex flex-col md:flex-row items-center gap-5">
      <svg
        width={total}
        height={total}
        viewBox={`0 0 ${total} ${total}`}
        className="max-w-full h-auto rounded-2xl bg-white border border-[#D3C9B8] p-1 shrink-0"
        role="img"
        aria-label="7 by 7 Railroad Ink whiteboard exit blueprint"
      >
        {/* 7x7 Grid Squares */}
        {Array.from({ length: n }).map((_, r) =>
          Array.from({ length: n }).map((__, c) => {
            const isCenter = r >= 2 && r <= 4 && c >= 2 && c <= 4;
            return (
              <rect
                key={`${r}-${c}`}
                x={margin + c * cell}
                y={margin + r * cell}
                width={cell}
                height={cell}
                fill={isCenter ? '#EFF6FF' : '#FFFFFF'}
                stroke={isCenter ? '#93C5FD' : '#D3C9B8'}
                strokeWidth={1}
              />
            );
          })
        )}

        {/* Highlighted 3x3 Center Box Border */}
        <rect
          x={margin + 2 * cell}
          y={margin + 2 * cell}
          width={3 * cell}
          height={3 * cell}
          fill="none"
          stroke="#1D4ED8"
          strokeWidth={2.5}
          strokeDasharray="5 3"
        />
        <text
          x={margin + 3.5 * cell}
          y={margin + 3.5 * cell + 4}
          textAnchor="middle"
          fontSize="10"
          fontWeight="800"
          fill="#1E40AF"
        >
          3×3 CENTER
        </text>

        {/* Outer Grid Frame */}
        <rect
          x={margin}
          y={margin}
          width={n * cell}
          height={n * cell}
          fill="none"
          stroke="#1F2430"
          strokeWidth={2.5}
        />

        {/* 12 Perimeter Exits */}
        {BOARD_7X7_EXITS.map((ex, idx) => {
          const isHwy = ex.kind === 'highway';
          let x1 = 0;
          let y1 = 0;
          let x2 = 0;
          let y2 = 0;
          let lblX = 0;
          let lblY = 0;

          if (ex.edge === 'N') {
            x1 = x2 = margin + ex.index * cell + cell / 2;
            y1 = margin - 20;
            y2 = margin;
            lblX = x1;
            lblY = margin - 24;
          } else if (ex.edge === 'S') {
            x1 = x2 = margin + ex.index * cell + cell / 2;
            y1 = margin + n * cell;
            y2 = margin + n * cell + 20;
            lblX = x1;
            lblY = margin + n * cell + 31;
          } else if (ex.edge === 'W') {
            x1 = margin - 20;
            x2 = margin;
            y1 = y2 = margin + ex.index * cell + cell / 2;
            lblX = margin - 27;
            lblY = y1 + 3.5;
          } else {
            x1 = margin + n * cell;
            x2 = margin + n * cell + 20;
            y1 = y2 = margin + ex.index * cell + cell / 2;
            lblX = margin + n * cell + 28;
            lblY = y1 + 3.5;
          }

          return (
            <g key={idx}>
              {isHwy ? (
                <>
                  <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#1D4ED8" strokeWidth={10} />
                  <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#DBEAFE" strokeWidth={6} />
                  <line
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke="#1D4ED8"
                    strokeWidth={1.8}
                    strokeDasharray="3 3"
                  />
                </>
              ) : (
                <>
                  <line
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke="#334155"
                    strokeWidth={10}
                    strokeDasharray="2.5 3.5"
                  />
                  <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#1F2430" strokeWidth={3.5} />
                </>
              )}
              <text
                x={lblX}
                y={lblY}
                textAnchor="middle"
                fontSize="9"
                fontWeight="800"
                fill={isHwy ? '#1D4ED8' : '#1F2430'}
              >
                {isHwy ? 'H' : 'R'}
              </text>
            </g>
          );
        })}
      </svg>

      <div className="space-y-2.5 text-xs text-[#525B6E]">
        <p className="font-display text-base font-bold text-[#1F2430]">
          20-Second Whiteboard Grid Blueprint
        </p>
        <p>
          Draw a <strong>7×7 grid</strong>, highlight the middle <strong>3×3 Center Box</strong>, and mark all <strong>12 Edge Exits</strong> on the 2nd, 4th, and 6th square of each side:
        </p>
        <ul className="space-y-1 list-disc list-inside text-[#1F2430]">
          <li>
            <strong>Top &amp; Bottom edges:</strong> Highway (col 2), Railway (col 4), Highway (col 6)
          </li>
          <li>
            <strong>Left &amp; Right edges:</strong> Railway (row 2), Highway (row 4), Railway (row 6)
          </li>
        </ul>
        <div className="flex flex-wrap gap-2 pt-1">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#EFF6FF] text-[#1E40AF] border border-[#BFDBFE] font-bold">
            H = Highway (Blue Dashed)
          </span>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#F8FAFC] text-[#1F2430] border border-[#CBD5E1] font-bold">
            R = Railway (Black Cross-Hatch)
          </span>
        </div>
      </div>
    </div>
  );
}

const RailroadInkCompanion: React.FC<GameCompanionProps> = ({
  game,
  players,
  awardPoints,
  openScorekeeper,
  soundEnabled,
}) => {
  const sync = useGameSync<RailroadInkPublicState>(game.id);
  const soundRef = useRef(soundEnabled);
  soundRef.current = soundEnabled;

  // Host-authoritative state
  const [roundNumber, setRoundNumber] = useState(1);
  const [dice, setDice] = useState<RolledRouteDie[]>(() => rollFourRouteDice());
  const [rolling, setRolling] = useState(false);
  const [roundHistory, setRoundHistory] = useState<{ round: number; dice: RolledRouteDie[] }[]>([]);
  const [gameScores, setGameScores] = useState<Record<string, number>>({});
  const [goalsEnabled, setGoalsEnabled] = useState(false);
  const [activeGoals, setActiveGoals] = useState<RailroadInkGoalCard[]>(() =>
    dealRailroadInkGoals(3)
  );
  const rollTimerRef = useRef<number | null>(null);

  // Local per-phone Special Route usage (specialId -> roundUsed)
  // Official rules: max 3 per game, max 1 per round, each unique route used once!
  const [usedSpecials, setUsedSpecials] = useState<Record<string, number>>({});
  const [specialHint, setSpecialHint] = useState<string | null>(null);

  // Collapsible Calculator state (local per phone — auto-opens on Round 7!)
  const [scoreOpen, setScoreOpen] = useState(false);
  const scoreSectionRef = useRef<HTMLDivElement | null>(null);
  const [networks, setNetworks] = useState<number[]>([]);
  const [longestHighway, setLongestHighway] = useState<number>(0);
  const [longestRailway, setLongestRailway] = useState<number>(0);
  const [centerSquares, setCenterSquares] = useState<number>(0);
  const [openEnds, setOpenEnds] = useState<number>(0);
  const [completedGoalIds, setCompletedGoalIds] = useState<string[]>([]);
  const [selectedPlayerId, setSelectedPlayerId] = useState<string>(() => players[0]?.id ?? '');
  const [awardNotice, setAwardNotice] = useState<string | null>(null);
  const [guestScoreSent, setGuestScoreSent] = useState(false);
  const [matchFinished, setMatchFinished] = useState(false);

  useEffect(() => {
    if (players.length > 0 && !players.some((p) => p.id === selectedPlayerId)) {
      setSelectedPlayerId(players[0].id);
    }
  }, [players, selectedPlayerId]);

  useEffect(() => {
    return () => {
      if (rollTimerRef.current !== null) window.clearInterval(rollTimerRef.current);
    };
  }, []);

  // Host receives guest calculated scores
  useEffect(() => {
    if (!sync.isLiveRoom || !sync.isHost) return;
    sync.onAction((from, type, payload) => {
      if (type === 'submit-score') {
        const total = Math.round(Number((payload as { total?: number })?.total ?? 0));
        const matched = players.find(
          (p) => p.id === from.id || p.name.toLowerCase() === from.name.toLowerCase()
        );
        if (matched) {
          awardPoints(matched.id, total, 'Railroad Ink Final Network Score');
          setGameScores((prev) => ({ ...prev, [matched.id]: total }));
          setAwardNotice(`${from.name} submitted a Railroad Ink score of ${total} pts!`);
          playChime(soundRef.current);
        }
      }
    });
  }, [sync, players, awardPoints]);

  // Host publishes live public state
  useEffect(() => {
    if (!sync.isLiveRoom || !sync.isHost) return;
    sync.publishState({
      roundNumber,
      dice,
      rolling,
      roundHistory,
      gameScores,
      goalsEnabled,
      activeGoals,
    });
  }, [
    sync.isLiveRoom,
    sync.isHost,
    sync.publishState,
    roundNumber,
    dice,
    rolling,
    roundHistory,
    gameScores,
    goalsEnabled,
    activeGoals,
  ]);

  const performDiceRoll = (targetRound: number, archivePrevious: boolean) => {
    if (rolling) return;
    if (archivePrevious) {
      setRoundHistory((prev) => {
        const filtered = prev.filter((h) => h.round !== roundNumber);
        return [...filtered, { round: roundNumber, dice }];
      });
    }

    setRolling(true);
    setSpecialHint(null);
    const finalDice = rollFourRouteDice();
    let steps = 0;

    rollTimerRef.current = window.setInterval(() => {
      steps += 1;
      setDice(rollFourRouteDice());
      playTick(steps >= 8, soundRef.current);

      if (steps >= 10) {
        if (rollTimerRef.current !== null) {
          window.clearInterval(rollTimerRef.current);
          rollTimerRef.current = null;
        }
        setDice(finalDice);
        setRoundNumber(targetRound);
        setRolling(false);
        playChime(soundRef.current);
      }
    }, 65);
  };

  const handleNextRoundRoll = () => {
    if (roundNumber >= 7) return;
    performDiceRoll(roundNumber + 1, true);
  };

  const handleNewGame = () => {
    setRoundNumber(1);
    setRoundHistory([]);
    setUsedSpecials({});
    setSpecialHint(null);
    setNetworks([]);
    setLongestHighway(0);
    setLongestRailway(0);
    setCenterSquares(0);
    setOpenEnds(0);
    setCompletedGoalIds([]);
    if (goalsEnabled) {
      setActiveGoals(dealRailroadInkGoals(3));
    }
    setAwardNotice(null);
    setGameScores({});
    setGuestScoreSent(false);
    setMatchFinished(false);
    performDiceRoll(1, false);
  };

  // Unified View Model
  const ps = sync.isGuest ? sync.publicState : null;
  const viewRound = sync.isGuest ? (ps?.roundNumber ?? 1) : roundNumber;
  const viewDice = sync.isGuest ? (ps?.dice ?? dice) : dice;
  const viewRolling = sync.isGuest ? (ps?.rolling ?? false) : rolling;
  const viewHistory = sync.isGuest ? (ps?.roundHistory ?? []) : roundHistory;
  const viewGoalsEnabled = sync.isGuest ? (ps?.goalsEnabled ?? false) : goalsEnabled;
  const viewActiveGoals = sync.isGuest ? (ps?.activeGoals ?? []) : activeGoals;

  // Auto-open Score Game drawer on Round 7!
  useEffect(() => {
    if (viewRound === 7) {
      setScoreOpen(true);
    }
  }, [viewRound]);

  // Special Route toggle (enforces max 3 per game & max 1 per round)
  const usedSpecialCount = Object.keys(usedSpecials).length;
  const specialUsedThisRound = Object.entries(usedSpecials).find(
    ([, r]) => r === viewRound
  )?.[0];

  const toggleSpecialRoute = (tileId: string) => {
    if (usedSpecials[tileId] !== undefined) {
      // Unmark (undo)
      setUsedSpecials((prev) => {
        const next = { ...prev };
        delete next[tileId];
        return next;
      });
      setSpecialHint(null);
      playClick(soundEnabled);
      return;
    }

    if (usedSpecialCount >= 3) {
      setSpecialHint('Max 3 Special Routes per game reached! Tap a used route to undo.');
      playClick(soundEnabled);
      return;
    }

    if (specialUsedThisRound) {
      setSpecialHint(
        `You already marked a Special Route for Round ${viewRound} (max 1 per round).`
      );
      playClick(soundEnabled);
      return;
    }

    setUsedSpecials((prev) => ({ ...prev, [tileId]: viewRound }));
    setSpecialHint(null);
    playChime(soundEnabled);
  };

  // Score Calculator Math
  const totalExitsUsed = useMemo(
    () => networks.reduce((sum, exits) => sum + exits, 0),
    [networks]
  );
  const exitNetworkTotal = useMemo(
    () => networks.reduce((sum, exits) => sum + getExitNetworkPoints(exits), 0),
    [networks]
  );
  const goalBonusPoints = useMemo(() => {
    if (!viewGoalsEnabled) return 0;
    return viewActiveGoals
      .filter((g) => completedGoalIds.includes(g.id))
      .reduce((sum, g) => sum + g.points, 0);
  }, [viewGoalsEnabled, viewActiveGoals, completedGoalIds]);
  const grandTotal =
    exitNetworkTotal + longestHighway + longestRailway + centerSquares + goalBonusPoints - openEnds;

  const handleBankScore = () => {
    if (sync.isGuest) {
      sync.sendAction('submit-score', { total: grandTotal });
      setGuestScoreSent(true);
      if (viewRound >= 7) setMatchFinished(true);
      playChime(soundEnabled);
      return;
    }
    if (!selectedPlayerId) return;
    const player = players.find((p) => p.id === selectedPlayerId);
    awardPoints(selectedPlayerId, grandTotal, `Railroad Ink (${grandTotal} pts)`);
    setGameScores((prev) => ({ ...prev, [selectedPlayerId]: grandTotal }));
    setAwardNotice(`Awarded ${grandTotal} pts to ${player?.name ?? 'Player'} in Scoreboard!`);
    if (viewRound >= 7) setMatchFinished(true);
    playChime(soundEnabled);
  };

  const viewGameScores = sync.isGuest ? (ps?.gameScores ?? {}) : gameScores;
  const topScoredEntry = useMemo(() => {
    const entries = players
      .filter((p) => viewGameScores[p.id] !== undefined)
      .map((p) => ({ name: p.name, score: viewGameScores[p.id] ?? 0 }))
      .sort((a, b) => b.score - a.score);
    return entries[0] ?? null;
  }, [players, viewGameScores]);
  const showRoundEndSummary =
    matchFinished || (viewRound === 7 && (Object.keys(viewGameScores).length > 0 || guestScoreSent));

  return (
    <div className="space-y-3">
      {/* 7-Round Progress Bar */}
      <GameStepBar
        steps={['R1', 'R2', 'R3', 'R4', 'R5', 'R6', 'R7']}
        currentStep={viewRound - 1}
        accentColor={game.accentColor}
        rightSlot={
          sync.isLiveRoom ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
              <Radio className="w-3 h-3" />
              Live
            </span>
          ) : viewRound === 7 ? (
            <span className="px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-[#BE123C] text-white">
              Final Rd
            </span>
          ) : undefined
        }
      />

      {showRoundEndSummary && (
        <RoundEndCard
          eyebrow={`${viewRound}-Round Network Complete`}
          title={
            topScoredEntry
              ? `${topScoredEntry.name} Leads with ${topScoredEntry.score} pts!`
              : `Final Network Score: ${grandTotal} pts`
          }
          detail={`Exits +${exitNetworkTotal} · Hwy +${longestHighway} · Rail +${longestRailway} · Center +${centerSquares} · Open Ends −${openEnds}`}
          tone="emerald"
          icon={<Trophy className="w-5 h-5" />}
          primaryAction={
            !sync.isGuest
              ? {
                  label: 'New 7-Round Game',
                  onClick: () => {
                    setScoreOpen(false);
                    handleNewGame();
                  },
                  icon: <RotateCcw className="w-4 h-4" />,
                }
              : undefined
          }
          waitingMessage={
            sync.isGuest ? 'Waiting for Host to start a new 7-round game…' : undefined
          }
        />
      )}

      {/* 4 Rolled Route Dice Stage */}
      <StageCard
        title={`Round ${viewRound} Route Dice`}
        accentColor={game.accentColor}
        headerAction={
          <ShowTableButton
            title={`Railroad Ink · Round ${viewRound} of 7`}
            subtitle="Draw all 4 Route Dice onto your 7×7 grid"
            accentColor={game.accentColor}
          >
            <div className="bg-white rounded-3xl border border-[#E5DFD3] shadow-md p-4 sm:p-8 space-y-5">
              <div className="text-center pb-3 border-b border-[#EDE7DC]">
                <p className="text-xs sm:text-sm font-extrabold uppercase tracking-wider text-[#1D4ED8]">
                  Round {viewRound} of 7
                </p>
                <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1F2430]">
                  Rolled Route Dice
                </h3>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-5">
                {viewDice.map((d) => {
                  const isConnector = d.dieType === 'connector';
                  return (
                    <div
                      key={d.dieIndex}
                      className={`rounded-2xl p-4 border-2 flex flex-col items-center text-center gap-3 ${
                        isConnector
                          ? 'bg-[#FFFBEB] border-[#FDE68A]'
                          : 'bg-[#FAF7F2] border-[#E5DFD3]'
                      }`}
                    >
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold uppercase tracking-wider ${
                          isConnector
                            ? 'bg-[#B45309] text-white'
                            : 'bg-[#1F2430] text-white'
                        }`}
                      >
                        {isConnector ? 'Overpass / Stn' : `Die ${d.dieIndex + 1}`}
                      </span>
                      <RouteTileSvg tile={d.face} size={112} />
                      <p className="text-sm sm:text-base font-extrabold text-[#1F2430] leading-tight">
                        {d.face.name}
                      </p>
                      {isConnector && (
                        <p className="text-[11px] font-semibold text-[#92400E] leading-snug">
                          {d.face.isOverpass ? 'Crosses without connecting' : 'Transfers Hwy ↔ Rail'}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </ShowTableButton>
        }
        footer={
          !sync.isGuest ? (
            roundNumber < 7 ? (
              <PrimaryButton
                tone="cobalt"
                size="lg"
                fullWidth
                disabled={rolling}
                icon={<Dices className="w-5 h-5" />}
                onClick={handleNextRoundRoll}
              >
                {rolling ? 'Rolling Route Dice…' : `Roll Round ${roundNumber + 1} Dice`}
              </PrimaryButton>
            ) : (
              <div className="w-full flex flex-wrap items-center gap-2">
                <PrimaryButton
                  tone="emerald"
                  size="lg"
                  className="flex-1"
                  icon={<Trophy className="w-5 h-5" />}
                  onClick={() => {
                    setScoreOpen(true);
                    scoreSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }}
                >
                  Score Final Network
                </PrimaryButton>
                {!matchFinished && (
                  <SecondaryButton
                    size="lg"
                    variant="warm"
                    icon={<Check className="w-4 h-4 text-[#047857]" />}
                    onClick={() => {
                      setMatchFinished(true);
                      setScoreOpen(true);
                      playChime(soundEnabled);
                    }}
                  >
                    Finish Game
                  </SecondaryButton>
                )}
              </div>
            )
          ) : undefined
        }
      >
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
          {viewDice.map((d) => {
            const isConnector = d.dieType === 'connector';
            return (
              <div
                key={d.dieIndex}
                className={`rounded-xl p-3 border-2 flex flex-col items-center text-center gap-2 transition ${
                  isConnector
                    ? 'bg-[#FFFBEB] border-[#FDE68A]'
                    : 'bg-[#FAF7F2] border-[#E5DFD3]'
                } ${viewRolling ? 'animate-wobble' : ''}`}
              >
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider ${
                    isConnector
                      ? 'bg-[#B45309] text-white'
                      : 'bg-[#1F2430] text-white'
                  }`}
                >
                  {isConnector ? 'Overpass / Stn' : `Die ${d.dieIndex + 1}`}
                </span>
                <RouteTileSvg tile={d.face} size={84} />
                <p className="text-xs font-extrabold text-[#1F2430] leading-tight">
                  {d.face.name}
                </p>
                {isConnector && (
                  <p className="text-[10px] font-semibold text-[#92400E] leading-tight">
                    {d.face.isOverpass ? 'No connection' : 'Hwy ↔ Rail'}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </StageCard>

      {/* OPTIONAL CHALLENGE GOAL CARDS (Visible only when toggled ON) */}
      {viewGoalsEnabled && viewActiveGoals.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {viewActiveGoals.map((goal) => {
            const done = completedGoalIds.includes(goal.id);
            return (
              <button
                key={goal.id}
                type="button"
                onClick={() => {
                  setCompletedGoalIds((prev) =>
                    prev.includes(goal.id)
                      ? prev.filter((id) => id !== goal.id)
                      : [...prev, goal.id]
                  );
                  playClick(soundEnabled);
                }}
                className={`rounded-xl p-3 border-2 text-left transition ${
                  done
                    ? 'bg-[#ECFDF5] border-[#047857]'
                    : 'bg-white border-[#E5DFD3] hover:border-[#1D4ED8]'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span className="text-xs font-extrabold text-[#1F2430] leading-tight">
                    {goal.title}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold shrink-0 ${
                      done ? 'bg-[#047857] text-white' : 'bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]'
                    }`}
                  >
                    {done ? `✓ +${goal.points}` : `+${goal.points} pts`}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-[#525B6E] leading-snug">{goal.rule}</p>
              </button>
            );
          })}
        </div>
      )}

      {/* SPECIAL ROUTES DISCLOSURE (Collapsed by Default) */}
      <OptionsDisclosure
        label="Special Routes"
        summary={`${usedSpecialCount}/3 used`}
        icon={<Sparkles className="w-4 h-4 text-[#B45309]" />}
      >
        {specialHint && (
          <p className="text-xs font-bold text-[#9F1239] bg-[#FFF1F2] border border-[#FECDD3] rounded-xl px-3 py-2">
            {specialHint}
          </p>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
          {SPECIAL_ROUTE_TILES.map((sp) => {
            const roundUsed = usedSpecials[sp.id];
            const isUsed = roundUsed !== undefined;
            return (
              <button
                key={sp.id}
                type="button"
                onClick={() => toggleSpecialRoute(sp.id)}
                className={`relative rounded-xl p-2 border-2 flex flex-col items-center text-center gap-1.5 transition ${
                  isUsed
                    ? 'bg-[#ECFDF5] border-[#047857]'
                    : 'bg-white border-[#E5DFD3] hover:border-[#1D4ED8] hover:bg-[#FAF7F2]'
                }`}
              >
                {isUsed && (
                  <span className="absolute top-1.5 right-1.5 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-extrabold bg-[#047857] text-white">
                    <Check className="w-2.5 h-2.5" /> R{roundUsed}
                  </span>
                )}
                <div className={isUsed ? 'opacity-65' : ''}>
                  <RouteTileSvg tile={sp} size={64} />
                </div>
                <span className="text-[11px] font-extrabold text-[#1F2430] leading-tight">
                  {sp.shortLabel}
                </span>
              </button>
            );
          })}
        </div>
      </OptionsDisclosure>

      {/* COLLAPSIBLE SCORE CALCULATOR (Auto-Opens on Round 7) */}
      <div ref={scoreSectionRef}>
        <CollapsiblePanel
          title="Score Game"
          badge={`${grandTotal} pts`}
          icon={<Trophy className="w-4 h-4 text-[#1D4ED8]" />}
          open={scoreOpen}
          onOpenChange={setScoreOpen}
        >
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#525B6E]">
                Exits + Longest Routes + Center − Open Ends
              </span>
              <button
                type="button"
                onClick={() => {
                  setNetworks([]);
                  setLongestHighway(0);
                  setLongestRailway(0);
                  setCenterSquares(0);
                  setOpenEnds(0);
                  setCompletedGoalIds([]);
                  setGuestScoreSent(false);
                  playClick(soundEnabled);
                }}
                className="text-xs font-bold text-[#9F1239] hover:underline"
              >
                Reset
              </button>
            </div>

            {/* Step 1: Connected Exit Networks */}
            <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#1F2430]">
                  Exit Networks ({totalExitsUsed}/12 exits)
                </span>
                <span className="font-display text-sm font-extrabold text-[#1D4ED8] tabular-nums">
                  +{exitNetworkTotal} pts
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {[2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((count) => {
                  const wouldExceed = totalExitsUsed + count > 12;
                  return (
                    <button
                      key={count}
                      type="button"
                      disabled={wouldExceed}
                      onClick={() => {
                        setNetworks((prev) => [...prev, count]);
                        playClick(soundEnabled);
                      }}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-bold bg-white text-[#1F2430] border border-[#D3C9B8] hover:border-[#1D4ED8] hover:bg-[#EFF6FF] disabled:opacity-35 disabled:cursor-not-allowed transition"
                    >
                      <Plus className="w-3 h-3 text-[#1D4ED8]" />
                      {count} ({getExitNetworkPoints(count)})
                    </button>
                  );
                })}
              </div>

              {networks.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {networks.map((exits, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-extrabold bg-[#1D4ED8] text-white"
                    >
                      {exits} Exits (+{getExitNetworkPoints(exits)})
                      <button
                        type="button"
                        onClick={() => {
                          setNetworks((prev) => prev.filter((_, i) => i !== idx));
                          playClick(soundEnabled);
                        }}
                        aria-label="Remove exit network"
                        className="hover:opacity-75"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Step 2: Longest Routes, Center 3x3 & Open Ends */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {[
                {
                  label: 'Longest Hwy',
                  sub: '+1 / tile',
                  val: longestHighway,
                  set: setLongestHighway,
                  max: 49,
                  accent: '#1D4ED8',
                },
                {
                  label: 'Longest Rail',
                  sub: '+1 / tile',
                  val: longestRailway,
                  set: setLongestRailway,
                  max: 49,
                  accent: '#1F2430',
                },
                {
                  label: 'Center 3×3',
                  sub: '0–9 (+1)',
                  val: centerSquares,
                  set: setCenterSquares,
                  max: 9,
                  accent: '#047857',
                },
                {
                  label: 'Open Ends',
                  sub: '−1 each',
                  val: openEnds,
                  set: setOpenEnds,
                  max: 30,
                  accent: '#BE123C',
                },
              ].map((item) => (
                <div
                  key={item.label}
                  className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] p-3 flex flex-col justify-between gap-2"
                >
                  <div>
                    <p className="text-xs font-extrabold text-[#1F2430]">{item.label}</p>
                    <p className="text-[10px] text-[#525B6E]">{item.sub}</p>
                  </div>
                  <div className="flex items-center justify-between gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        item.set(Math.max(0, item.val - 1));
                        playClick(soundEnabled);
                      }}
                      className="w-7 h-7 rounded-lg bg-white border border-[#D3C9B8] text-[#1F2430] hover:bg-[#F5EFE6] flex items-center justify-center"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <input
                      type="number"
                      min={0}
                      max={item.max}
                      value={item.val}
                      onChange={(e) => {
                        const n = Math.max(0, Math.min(item.max, parseInt(e.target.value || '0', 10) || 0));
                        item.set(n);
                      }}
                      aria-label={item.label}
                      className="w-12 py-1 text-center rounded-lg border border-[#D3C9B8] bg-white text-[#1F2430] font-display text-sm font-extrabold tabular-nums"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        item.set(Math.min(item.max, item.val + 1));
                        playClick(soundEnabled);
                      }}
                      className="w-7 h-7 rounded-lg text-white flex items-center justify-center"
                      style={{ backgroundColor: item.accent }}
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Grand Total & Scorekeeper Push */}
            <div className="rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#1E40AF]">
                  Final Score
                </p>
                <div className="flex items-baseline gap-2 flex-wrap">
                  <span className="font-display text-3xl font-extrabold text-[#1F2430] tabular-nums">
                    {grandTotal} pts
                  </span>
                  <span className="text-xs font-semibold text-[#525B6E]">
                    ({exitNetworkTotal}+{longestHighway}+{longestRailway}+{centerSquares}
                    {viewGoalsEnabled ? `+${goalBonusPoints}` : ''}−{openEnds})
                  </span>
                </div>
              </div>

              {sync.isGuest ? (
                <PrimaryButton
                  tone="cobalt"
                  icon={<Send className="w-4 h-4" />}
                  onClick={handleBankScore}
                >
                  {guestScoreSent ? 'Resend to Host' : `Send ${grandTotal} pts`}
                </PrimaryButton>
              ) : players.length > 0 ? (
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={selectedPlayerId}
                    onChange={(e) => setSelectedPlayerId(e.target.value)}
                    aria-label="Select player to award Railroad Ink score"
                    className="px-3 py-2 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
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
                <div className="flex flex-wrap items-center gap-2">
                  <SecondaryButton size="sm" variant="outline" onClick={openScorekeeper}>
                    Add Players
                  </SecondaryButton>
                  {!matchFinished && (
                    <PrimaryButton
                      size="sm"
                      tone="emerald"
                      icon={<Trophy className="w-4 h-4" />}
                      onClick={() => {
                        setMatchFinished(true);
                        playChime(soundEnabled);
                      }}
                    >
                      Finish &amp; Log
                    </PrimaryButton>
                  )}
                </div>
              )}
            </div>

            {awardNotice && !sync.isGuest && (
              <p className="text-xs font-bold text-[#065F46] bg-[#ECFDF5] border border-[#A7F3D0] rounded-xl px-3 py-2">
                {awardNotice}
              </p>
            )}

            {Object.keys(sync.isGuest ? (ps?.gameScores ?? {}) : gameScores).length > 0 && (
              <div className="pt-1 flex flex-wrap gap-2">
                {players
                  .filter((p) => (sync.isGuest ? ps?.gameScores : gameScores)?.[p.id] !== undefined)
                  .map((p) => {
                    const col = getMarkerColor(p.colorId);
                    const val = (sync.isGuest ? ps?.gameScores : gameScores)?.[p.id] ?? 0;
                    return (
                      <span
                        key={p.id}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] text-xs font-bold text-[#1F2430]"
                      >
                        <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: col.hex }} />
                        {p.name}: <strong className="text-[#1D4ED8]">{val} pts</strong>
                      </span>
                    );
                  })}
              </div>
            )}
          </div>
        </CollapsiblePanel>
      </div>

      {/* OPTIONS & 7×7 BLUEPRINT DISCLOSURE */}
      <OptionsDisclosure
        label="Options & 7×7 Blueprint"
        summary={viewHistory.length > 0 ? `${viewHistory.length} past rds` : 'Blueprint & Re-Roll'}
        icon={<MapIcon className="w-4 h-4 text-[#1D4ED8]" />}
      >
        {!sync.isGuest && (
          <div className="flex flex-wrap gap-2">
            <SecondaryButton
              size="sm"
              variant={goalsEnabled ? 'warm' : 'outline'}
              icon={<Sparkles className="w-3.5 h-3.5 text-[#B45309]" />}
              onClick={() => {
                setGoalsEnabled((v) => !v);
                setCompletedGoalIds([]);
                playClick(soundEnabled);
              }}
            >
              Bonus Goals: {goalsEnabled ? 'On' : 'Off'}
            </SecondaryButton>
            {goalsEnabled && (
              <SecondaryButton
                size="sm"
                variant="outline"
                icon={<RotateCcw className="w-3.5 h-3.5" />}
                onClick={() => {
                  setActiveGoals(dealRailroadInkGoals(3));
                  setCompletedGoalIds([]);
                  playClick(soundEnabled);
                }}
              >
                New 3 Goals
              </SecondaryButton>
            )}
            <SecondaryButton
              size="sm"
              variant="outline"
              disabled={rolling}
              icon={<RotateCcw className="w-3.5 h-3.5" />}
              onClick={() => performDiceRoll(roundNumber, false)}
            >
              Re-Roll Round {roundNumber}
            </SecondaryButton>
            <ConfirmButton
              label="New 7-Rd Game"
              confirmLabel="Confirm New Game?"
              disabled={rolling}
              icon={<RotateCcw className="w-3.5 h-3.5" />}
              onConfirm={() => {
                setScoreOpen(false);
                handleNewGame();
              }}
            />
          </div>
        )}

        {viewHistory.length > 0 && (
          <div className="pt-2 border-t border-[#EDE7DC]">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E] mb-1.5">
              Previous Rounds
            </p>
            <div className="flex flex-wrap gap-1.5">
              {viewHistory.map((h) => (
                <div
                  key={h.round}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FAF7F2] border border-[#E5DFD3] text-[11px] font-semibold text-[#525B6E]"
                >
                  <strong className="text-[#1F2430]">R{h.round}:</strong>
                  <span>{h.dice.map((x) => x.face.shortLabel).join(' · ')}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="pt-2 border-t border-[#EDE7DC]">
          <ExitBlueprintSvg />
        </div>
      </OptionsDisclosure>
    </div>
  );
};

export default RailroadInkCompanion;
