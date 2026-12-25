import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BellRing,
  Check,
  Dices,
  Minus,
  Pause,
  Play,
  Plus,
  Radio,
  RotateCcw,
  RotateCw,
  Send,
  Sparkles,
  Timer as TimerIcon,
  Trophy,
  Info,
} from 'lucide-react';
import type { GameCompanionProps } from '../../types/game';
import { formatTimerClock } from '../../components/TimerWidget';
import { useGameSync } from '../../hooks/useGameSync';
import { getMarkerColor } from '../../utils/colors';
import { playBuzzer, playChime, playClick, playTick } from '../../utils/audio';
import {
  BOGGLE_ORIENTATION_UNDERLINE_LETTERS,
  BOGGLE_SCORE_TIERS,
  BOGGLE_TIMER_PRESETS,
  rotateBoggleGrid,
  shakeBoggleBoard,
  type BoggleBoardSize,
  type BoggleTile,
} from '../data/boggle';

interface SyncedBoggleClock {
  running: boolean;
  endAtMs: number | null;
  remainingSeconds: number;
  totalSeconds: number;
  finished: boolean;
  syncedAtMs: number;
}

interface BogglePublicState {
  boardSize: BoggleBoardSize;
  tiles: BoggleTile[];
  shaking: boolean;
  roundNumber: number;
  randomCubeTilt: boolean;
  timer: SyncedBoggleClock;
  sessionScores: Record<string, Record<number, number>>;
}

function createEmptyTierCounts(): Record<string, number> {
  const rec: Record<string, number> = {};
  BOGGLE_SCORE_TIERS.forEach((t) => {
    rec[t.id] = 0;
  });
  return rec;
}

const BoggleCompanion: React.FC<GameCompanionProps> = ({
  game,
  players,
  awardPoints,
  openScorekeeper,
  soundEnabled,
}) => {
  const sync = useGameSync<BogglePublicState>(game.id);
  const soundRef = useRef(soundEnabled);
  soundRef.current = soundEnabled;

  // Host-authoritative board state
  const [boardSize, setBoardSize] = useState<BoggleBoardSize>(4);
  const [tiles, setTiles] = useState<BoggleTile[]>(() => shakeBoggleBoard(4));
  const [shaking, setShaking] = useState(false);
  const [roundNumber, setRoundNumber] = useState(1);
  const [randomCubeTilt, setRandomCubeTilt] = useState(false);
  const shakeIntervalRef = useRef<number | null>(null);

  // Local-only tabletop rotation (independent on every phone in Live Sync!)
  const [localQuarterTurns, setLocalQuarterTurns] = useState<0 | 1 | 2 | 3>(0);

  // Host-authoritative synced timer
  const [timerTotal, setTimerTotal] = useState(180);
  const [timerRemaining, setTimerRemaining] = useState(180);
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerFinished, setTimerFinished] = useState(false);
  const [timerEndAtMs, setTimerEndAtMs] = useState<number | null>(null);

  // Guest lockstep clock
  const [guestRemaining, setGuestRemaining] = useState(180);
  const [guestFinished, setGuestFinished] = useState(false);
  const guestLocalEndRef = useRef<number | null>(null);

  // Interactive Word-Length Score Helper (local per device)
  const [tierCounts, setTierCounts] = useState<Record<string, number>>(createEmptyTierCounts);
  const [selectedPlayerId, setSelectedPlayerId] = useState<string>(() => players[0]?.id ?? '');
  const [sessionScores, setSessionScores] = useState<Record<string, Record<number, number>>>({});
  const [awardBanner, setAwardBanner] = useState<string | null>(null);
  const [guestSentRound, setGuestSentRound] = useState<number | null>(null);
  const [showScoringGuide, setShowScoringGuide] = useState(false);

  useEffect(() => {
    if (players.length > 0 && !players.some((p) => p.id === selectedPlayerId)) {
      setSelectedPlayerId(players[0].id);
    }
  }, [players, selectedPlayerId]);

  useEffect(() => {
    return () => {
      if (shakeIntervalRef.current !== null) {
        window.clearInterval(shakeIntervalRef.current);
      }
    };
  }, []);

  // Host timer tick
  useEffect(() => {
    if (!timerRunning || !timerEndAtMs) return;
    const id = window.setInterval(() => {
      const secs = Math.max(0, Math.ceil((timerEndAtMs - Date.now()) / 1000));
      setTimerRemaining((prev) => {
        if (secs !== prev) {
          if (secs === 0) playBuzzer(soundRef.current);
          else if (secs <= 5) playTick(true, soundRef.current);
          else if (secs <= 10) playTick(false, soundRef.current);
        }
        return secs;
      });
      if (secs <= 0) {
        setTimerRunning(false);
        setTimerFinished(true);
        setTimerEndAtMs(null);
      }
    }, 250);
    return () => window.clearInterval(id);
  }, [timerRunning, timerEndAtMs]);

  // Guest lockstep timer sync
  useEffect(() => {
    if (!sync.isGuest) return;
    const t = sync.publicState?.timer;
    if (!t) return;
    if (t.running && t.endAtMs !== null) {
      const remMs = Math.max(0, t.endAtMs - t.syncedAtMs);
      guestLocalEndRef.current = Date.now() + remMs;
      setGuestRemaining(Math.ceil(remMs / 1000));
      setGuestFinished(false);
    } else {
      guestLocalEndRef.current = null;
      setGuestRemaining(t.remainingSeconds);
      setGuestFinished(t.finished);
    }
  }, [
    sync.isGuest,
    sync.publicState?.timer?.running,
    sync.publicState?.timer?.endAtMs,
    sync.publicState?.timer?.syncedAtMs,
    sync.publicState?.timer?.remainingSeconds,
    sync.publicState?.timer?.finished,
  ]);

  useEffect(() => {
    if (!sync.isGuest || !sync.publicState?.timer?.running) return;
    const id = window.setInterval(() => {
      const endAt = guestLocalEndRef.current;
      if (!endAt) return;
      const secs = Math.max(0, Math.ceil((endAt - Date.now()) / 1000));
      setGuestRemaining((prev) => {
        if (secs !== prev) {
          if (secs === 0) playBuzzer(soundRef.current);
          else if (secs <= 5) playTick(true, soundRef.current);
          else if (secs <= 10) playTick(false, soundRef.current);
        }
        return secs;
      });
      if (secs <= 0) {
        setGuestFinished(true);
        guestLocalEndRef.current = null;
      }
    }, 250);
    return () => window.clearInterval(id);
  }, [sync.isGuest, sync.publicState?.timer?.running]);

  // Reset guest helper when host starts a new round
  const syncedRound = sync.isGuest ? (sync.publicState?.roundNumber ?? 1) : roundNumber;
  const lastRoundRef = useRef<number>(syncedRound);
  useEffect(() => {
    if (sync.isGuest && lastRoundRef.current !== syncedRound) {
      setTierCounts(createEmptyTierCounts());
      setGuestSentRound(null);
      lastRoundRef.current = syncedRound;
    }
  }, [sync.isGuest, syncedRound]);

  // Host receives guest submitted scores
  useEffect(() => {
    if (!sync.isLiveRoom || !sync.isHost) return;
    sync.onAction((from, type, payload) => {
      if (type === 'submit-score') {
        const data = (payload ?? {}) as { score?: number; wordsCount?: number };
        const pts = Math.max(0, Math.floor(Number(data.score) || 0));
        const words = Math.max(0, Math.floor(Number(data.wordsCount) || 0));
        if (pts <= 0) return;

        const matched = players.find(
          (p) => p.id === from.id || p.name.toLowerCase() === from.name.toLowerCase()
        );
        if (matched) {
          awardPoints(matched.id, pts, `Boggle Rd ${roundNumber} (${words} unique words)`);
          setSessionScores((prev) => ({
            ...prev,
            [matched.id]: {
              ...(prev[matched.id] ?? {}),
              [roundNumber]: (prev[matched.id]?.[roundNumber] ?? 0) + pts,
            },
          }));
          setAwardBanner(
            `${from.name} submitted +${pts} pts (${words} words) for Round ${roundNumber}!`
          );
          playChime(soundRef.current);
        } else {
          setAwardBanner(
            `${from.name} scored ${pts} pts (${words} words) — add them in Scorekeeper to bank.`
          );
          playClick(soundRef.current);
        }
      }
    });
  }, [sync, players, awardPoints, roundNumber]);

  // Host publishes live public state
  useEffect(() => {
    if (!sync.isLiveRoom || !sync.isHost) return;
    sync.publishState({
      boardSize,
      tiles,
      shaking,
      roundNumber,
      randomCubeTilt,
      timer: {
        running: timerRunning,
        endAtMs: timerEndAtMs,
        remainingSeconds: timerRemaining,
        totalSeconds: timerTotal,
        finished: timerFinished,
        syncedAtMs: Date.now(),
      },
      sessionScores,
    });
  }, [
    sync.isLiveRoom,
    sync.isHost,
    sync.publishState,
    boardSize,
    tiles,
    shaking,
    roundNumber,
    randomCubeTilt,
    timerRunning,
    timerEndAtMs,
    timerRemaining,
    timerTotal,
    timerFinished,
    sessionScores,
  ]);

  // Host actions
  const triggerShake = (targetSize: BoggleBoardSize = boardSize) => {
    if (shaking) return;
    setShaking(true);
    setAwardBanner(null);

    const finalTiles = shakeBoggleBoard(targetSize);
    let steps = 0;
    shakeIntervalRef.current = window.setInterval(() => {
      steps += 1;
      setTiles(shakeBoggleBoard(targetSize));
      playTick(steps >= 8, soundRef.current);
      if (steps >= 10) {
        if (shakeIntervalRef.current !== null) {
          window.clearInterval(shakeIntervalRef.current);
          shakeIntervalRef.current = null;
        }
        setTiles(finalTiles);
        setShaking(false);
        playChime(soundRef.current);
      }
    }, 65);
  };

  const handleSizeChange = (nextSize: BoggleBoardSize) => {
    if (nextSize === boardSize || shaking) return;
    setBoardSize(nextSize);
    setLocalQuarterTurns(0);
    triggerShake(nextSize);
  };

  const startTimer = () => {
    const startFrom = timerRemaining <= 0 ? timerTotal : timerRemaining;
    setTimerFinished(false);
    setTimerRemaining(startFrom);
    setTimerEndAtMs(Date.now() + startFrom * 1000);
    setTimerRunning(true);
    playChime(soundEnabled);
  };

  const pauseTimer = () => {
    if (timerEndAtMs) {
      setTimerRemaining(Math.max(0, Math.ceil((timerEndAtMs - Date.now()) / 1000)));
    }
    setTimerRunning(false);
    setTimerEndAtMs(null);
    playClick(soundEnabled);
  };

  const resetTimer = (nextSeconds?: number) => {
    const dur = nextSeconds ?? timerTotal;
    setTimerRunning(false);
    setTimerFinished(false);
    setTimerEndAtMs(null);
    setTimerTotal(dur);
    setTimerRemaining(dur);
    playClick(soundEnabled);
  };

  const handleNextRound = () => {
    setRoundNumber((r) => r + 1);
    setTierCounts(createEmptyTierCounts());
    setAwardBanner(null);
    resetTimer();
    triggerShake(boardSize);
  };

  const handleResetMatch = () => {
    setRoundNumber(1);
    setSessionScores({});
    setTierCounts(createEmptyTierCounts());
    setAwardBanner(null);
    resetTimer(180);
    triggerShake(boardSize);
  };

  // Word-length tally helpers
  const adjustTier = (tierId: string, delta: number) => {
    setTierCounts((prev) => ({
      ...prev,
      [tierId]: Math.max(0, (prev[tierId] ?? 0) + delta),
    }));
    playClick(soundEnabled);
  };

  const clearTally = () => {
    setTierCounts(createEmptyTierCounts());
    playClick(soundEnabled);
  };

  const totalTallyWords = useMemo(
    () => BOGGLE_SCORE_TIERS.reduce((sum, t) => sum + (tierCounts[t.id] ?? 0), 0),
    [tierCounts]
  );

  const totalTallyPoints = useMemo(
    () => BOGGLE_SCORE_TIERS.reduce((sum, t) => sum + (tierCounts[t.id] ?? 0) * t.points, 0),
    [tierCounts]
  );

  const handleAwardHelperPoints = () => {
    if (totalTallyPoints <= 0) return;

    if (sync.isGuest) {
      sync.sendAction('submit-score', {
        score: totalTallyPoints,
        wordsCount: totalTallyWords,
      });
      setGuestSentRound(viewRoundNumber);
      playChime(soundEnabled);
      return;
    }

    if (!selectedPlayerId) return;
    const player = players.find((p) => p.id === selectedPlayerId);
    awardPoints(
      selectedPlayerId,
      totalTallyPoints,
      `Boggle Rd ${roundNumber} (${totalTallyWords} unique words)`
    );
    setSessionScores((prev) => ({
      ...prev,
      [selectedPlayerId]: {
        ...(prev[selectedPlayerId] ?? {}),
        [roundNumber]: (prev[selectedPlayerId]?.[roundNumber] ?? 0) + totalTallyPoints,
      },
    }));
    setAwardBanner(
      `Awarded +${totalTallyPoints} pts (${totalTallyWords} words) to ${player?.name ?? 'Player'} for Round ${roundNumber}!`
    );
    setTierCounts(createEmptyTierCounts());
    playChime(soundEnabled);
  };

  // Unified View State (Host vs Guest)
  const ps = sync.isGuest ? sync.publicState : null;
  const viewBoardSize: BoggleBoardSize = sync.isGuest ? (ps?.boardSize ?? 4) : boardSize;
  const viewTilesRaw: BoggleTile[] = sync.isGuest ? (ps?.tiles ?? []) : tiles;
  const viewShaking = sync.isGuest ? (ps?.shaking ?? false) : shaking;
  const viewRoundNumber = sync.isGuest ? (ps?.roundNumber ?? 1) : roundNumber;
  const viewRandomTilt = sync.isGuest ? (ps?.randomCubeTilt ?? false) : randomCubeTilt;
  const viewSessionScores = sync.isGuest ? (ps?.sessionScores ?? {}) : sessionScores;

  const viewTimerTotal = sync.isGuest ? (ps?.timer?.totalSeconds ?? 180) : timerTotal;
  const viewTimerRunning = sync.isGuest ? (ps?.timer?.running ?? false) : timerRunning;
  const viewTimerRemaining = sync.isGuest ? guestRemaining : timerRemaining;
  const viewTimerFinished = sync.isGuest ? guestFinished : timerFinished;

  const rotatedTiles = useMemo(() => {
    if (viewTilesRaw.length !== viewBoardSize * viewBoardSize) return viewTilesRaw;
    return rotateBoggleGrid(viewTilesRaw, viewBoardSize, localQuarterTurns);
  }, [viewTilesRaw, viewBoardSize, localQuarterTurns]);

  // Timer ring geometry
  const progress = viewTimerTotal > 0 ? viewTimerRemaining / viewTimerTotal : 0;
  const isUrgent = viewTimerRemaining > 0 && viewTimerRemaining <= 10;
  const ringRadius = 64;
  const circumference = 2 * Math.PI * ringRadius;
  const dashOffset = circumference * (1 - Math.max(0, Math.min(1, progress)));
  const ringColor =
    viewTimerFinished || isUrgent
      ? '#E11D48'
      : viewTimerRemaining <= 30
        ? '#D97706'
        : '#B45309';

  const rotateBoardLocally = () => {
    setLocalQuarterTurns((prev) => ((prev + 1) % 4) as 0 | 1 | 2 | 3);
    playClick(soundEnabled);
  };

  const standings = useMemo(() => {
    return players
      .map((p) => {
        const rec = viewSessionScores[p.id] ?? {};
        const r1 = rec[1] ?? 0;
        const r2 = rec[2] ?? 0;
        const r3 = rec[3] ?? 0;
        const extra = Object.entries(rec)
          .filter(([k]) => Number(k) > 3)
          .reduce((sum, [, v]) => sum + v, 0);
        const total = r1 + r2 + r3 + extra;
        return { player: p, r1, r2, r3, extra, total };
      })
      .sort((a, b) => b.total - a.total);
  }, [players, viewSessionScores]);

  return (
    <div className="space-y-5">
      {/* Top Control Ribbon */}
      <div className="cardstock-card rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold bg-[#B45309] text-white">
            <Dices className="w-3.5 h-3.5" />
            Round {viewRoundNumber} {viewRoundNumber <= 3 ? 'of 3' : '(Overtime)'}
          </span>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]">
            {viewBoardSize === 4 ? '4×4 Classic (3+ letters)' : '5×5 Big Boggle (4+ letters)'}
          </span>
          {sync.isLiveRoom && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
              <Radio className="w-3 h-3" />
              {sync.isHost ? 'Hosting Live Grid' : 'Synced to Host'}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!sync.isGuest && (
            <div className="inline-flex rounded-xl border border-[#D3C9B8] bg-[#FAF7F2] p-0.5">
              <button
                type="button"
                onClick={() => handleSizeChange(4)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                  boardSize === 4
                    ? 'bg-[#B45309] text-white shadow-sm'
                    : 'text-[#1F2430] hover:bg-white'
                }`}
              >
                4×4 Classic
              </button>
              <button
                type="button"
                onClick={() => handleSizeChange(5)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                  boardSize === 5
                    ? 'bg-[#B45309] text-white shadow-sm'
                    : 'text-[#1F2430] hover:bg-white'
                }`}
              >
                5×5 Big Boggle
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setShowScoringGuide((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
          >
            <Info className="w-3.5 h-3.5 text-[#B45309]" />
            {showScoringGuide ? 'Hide Rules' : 'Quick Rules'}
          </button>
        </div>
      </div>

      {showScoringGuide && (
        <div className="rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] p-4 text-xs sm:text-sm text-[#78350F] space-y-1.5">
          <p className="font-bold text-[#92400E]">
            Boggle Whiteboard Rules ({viewBoardSize === 4 ? '4×4 Classic' : '5×5 Big Boggle'})
          </p>
          <p>
            Chain touching cubes horizontally, vertically, or diagonally without reusing the same cube in a single word. The{' '}
            <strong className="text-[#92400E]">Qu</strong> cube counts as 2 letters!
          </p>
          <p>
            When the buzzer sounds, read lists aloud — any word written by 2 or more players cancels out. Score only surviving unique words!
          </p>
        </div>
      )}

      {/* Main 2-Column Layout: Letter Tray + Timer & Word Helper */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Tactile Boggle Letter Tray */}
        <div className="lg:col-span-7 cardstock-card rounded-2xl p-4 sm:p-6 flex flex-col items-center">
          <div className="w-full flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="font-display text-lg font-bold text-[#1F2430]">
                Letter Cube Tray
              </h3>
              <p className="text-xs text-[#525B6E]">
                Official {viewBoardSize === 4 ? '16-cube' : '25-cube'} distribution · View rotated{' '}
                {localQuarterTurns * 90}°
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={rotateBoardLocally}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition shadow-xs"
                title="Rotate board 90° on your screen only"
              >
                <RotateCw className="w-3.5 h-3.5 text-[#B45309]" />
                Rotate 90° (Local)
              </button>

              {!sync.isGuest && (
                <button
                  type="button"
                  onClick={() => {
                    setRandomCubeTilt((v) => !v);
                    playClick(soundEnabled);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition ${
                    randomCubeTilt
                      ? 'bg-[#1F2430] text-white border-[#1F2430]'
                      : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#F5EFE6]'
                  }`}
                  title="Toggle realistic physical 90°/180°/270° cube tumble"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Cube Tilt: {randomCubeTilt ? 'On' : 'Off'}
                </button>
              )}
            </div>
          </div>

          {/* Warm Wooden / Cardstock Tray */}
          {rotatedTiles.length === 0 ? (
            <div className="w-full max-w-md aspect-square rounded-2xl bg-[#F5EFE6] border-2 border-dashed border-[#D3C9B8] flex items-center justify-center text-sm font-semibold text-[#525B6E]">
              Waiting for Host to shake the Boggle tray…
            </div>
          ) : (
            <div
              className={`w-full ${
                viewBoardSize === 5 ? 'max-w-[460px]' : 'max-w-[420px]'
              } rounded-2xl p-3 sm:p-4 bg-[#EAE1D3] border-2 border-[#C7BCA9] shadow-inner`}
            >
              <div
                className={`grid ${
                  viewBoardSize === 5 ? 'grid-cols-5 gap-2 sm:gap-2.5' : 'grid-cols-4 gap-2.5 sm:gap-3'
                }`}
              >
                {rotatedTiles.map((tile, idx) => {
                  const isQu = tile.letter === 'Qu';
                  const needsUnderline =
                    viewRandomTilt && BOGGLE_ORIENTATION_UNDERLINE_LETTERS.has(tile.letter);
                  const cubeDeg = viewRandomTilt ? tile.rotation : 0;

                  return (
                    <div
                      key={`${tile.id}-${idx}`}
                      className={`aspect-square rounded-xl bg-white border-2 border-[#D8D0C2] shadow-[0_4px_0_#C7BCA9] flex items-center justify-center select-none transition-transform duration-200 ${
                        viewShaking ? 'animate-wobble' : ''
                      }`}
                    >
                      <div
                        className="flex flex-col items-center justify-center leading-none transition-transform duration-200"
                        style={{ transform: `rotate(${cubeDeg}deg)` }}
                      >
                        <span
                          className={`font-display font-extrabold tracking-tight ${
                            viewBoardSize === 5
                              ? isQu
                                ? 'text-xl sm:text-2xl'
                                : 'text-2xl sm:text-3xl'
                              : isQu
                                ? 'text-2xl sm:text-3xl'
                                : 'text-3xl sm:text-4xl'
                          } ${isQu ? 'text-[#B45309]' : 'text-[#1F2430]'}`}
                        >
                          {tile.letter}
                        </span>
                        {needsUnderline && (
                          <span
                            className="mt-0.5 block w-4 sm:w-5 h-[3px] rounded-full bg-[#B45309]"
                            aria-hidden="true"
                          />
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Host Action Bar */}
          {!sync.isGuest && (
            <div className="mt-5 w-full flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => triggerShake(boardSize)}
                disabled={shaking}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-bold text-sm text-white bg-[#B45309] hover:bg-[#92400E] disabled:opacity-60 shadow-sm transition"
              >
                <Dices className="w-4 h-4" />
                {shaking ? 'Shaking Cubes…' : 'Shake Dice'}
              </button>

              <button
                type="button"
                onClick={handleNextRound}
                disabled={shaking}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-bold text-sm text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
              >
                <Sparkles className="w-4 h-4 text-[#B45309]" />
                Next Round ({roundNumber + 1})
              </button>

              <button
                type="button"
                onClick={handleResetMatch}
                disabled={shaking}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-xl font-semibold text-xs text-[#525B6E] bg-[#FAF7F2] border border-[#E5DFD3] hover:bg-[#F5EFE6] hover:text-[#1F2430] transition"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                New 3-Rd Match
              </button>
            </div>
          )}
        </div>

        {/* Right: Synced Timer + Quick Word-Length Score Helper */}
        <div className="lg:col-span-5 space-y-5">
          {/* Synced Timer Card */}
          <div className="cardstock-card rounded-2xl p-5 flex flex-col items-center">
            <div className="w-full flex items-center justify-between mb-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#525B6E]">
                <TimerIcon className="w-4 h-4 text-[#B45309]" />
                Round Timer
              </span>
              {sync.isGuest && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
                  <Radio className="w-2.5 h-2.5" />
                  Live Synced
                </span>
              )}
            </div>

            <div className="relative w-40 h-40 flex items-center justify-center">
              <svg className="w-full h-full -rotate-90" viewBox="0 0 156 156">
                <circle cx={78} cy={78} r={ringRadius} fill="none" stroke="#EDE7DC" strokeWidth={10} />
                <circle
                  cx={78}
                  cy={78}
                  r={ringRadius}
                  fill="none"
                  stroke={ringColor}
                  strokeWidth={10}
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={dashOffset}
                  className="transition-all duration-300 ease-linear"
                />
              </svg>

              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span
                  className={`font-display text-4xl font-bold tabular-nums tracking-tight ${
                    viewTimerFinished || isUrgent ? 'text-[#BE123C]' : 'text-[#1F2430]'
                  }`}
                >
                  {formatTimerClock(viewTimerRemaining)}
                </span>
                <span className="mt-0.5 text-[11px] font-bold uppercase tracking-wider text-[#525B6E]">
                  {viewTimerFinished ? (
                    <span className="inline-flex items-center gap-1 text-[#BE123C]">
                      <BellRing className="w-3.5 h-3.5" /> Markers Down!
                    </span>
                  ) : viewTimerRunning ? (
                    'Find Words!'
                  ) : viewTimerRemaining === viewTimerTotal ? (
                    'Ready'
                  ) : (
                    'Paused'
                  )}
                </span>
              </div>
            </div>

            {!sync.isGuest && (
              <>
                <div className="mt-3 flex items-center gap-2 w-full justify-center">
                  {!timerRunning ? (
                    <button
                      type="button"
                      onClick={startTimer}
                      className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm text-white bg-[#047857] hover:bg-[#065F46] shadow-sm transition min-w-[132px]"
                    >
                      <Play className="w-4 h-4 fill-current" />
                      {timerFinished ? 'Restart' : timerRemaining < timerTotal ? 'Resume' : 'Start Timer'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={pauseTimer}
                      className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm text-white bg-[#B45309] hover:bg-[#92400E] shadow-sm transition min-w-[132px]"
                    >
                      <Pause className="w-4 h-4 fill-current" />
                      Pause
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => resetTimer()}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl font-semibold text-sm text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
                  >
                    <RotateCcw className="w-4 h-4" />
                    Reset
                  </button>
                </div>

                {/* 3:00 Classic / 2:00 Turbo / 1:30 Blitz */}
                <div className="mt-3.5 grid grid-cols-3 gap-2 w-full">
                  {BOGGLE_TIMER_PRESETS.map((preset) => {
                    const active = timerTotal === preset.seconds;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => resetTimer(preset.seconds)}
                        className={`py-2 px-2 rounded-xl border text-center transition ${
                          active
                            ? 'bg-[#1F2430] text-white border-[#1F2430]'
                            : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#F5EFE6]'
                        }`}
                      >
                        <div className="text-xs font-extrabold">{preset.label}</div>
                        <div
                          className={`text-[10px] font-semibold ${
                            active ? 'text-[#E5DFD3]' : 'text-[#525B6E]'
                          }`}
                        >
                          {preset.subtitle}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>

          {/* Quick Word-Length Score Helper */}
          <div className="cardstock-card rounded-2xl p-5">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="font-display text-base font-bold text-[#1F2430]">
                  Quick Word-Length Tally
                </h3>
                <p className="text-xs text-[#525B6E]">
                  Tap each surviving unique word on your whiteboard
                </p>
              </div>
              {totalTallyWords > 0 && (
                <button
                  type="button"
                  onClick={clearTally}
                  className="text-xs font-bold text-[#9F1239] hover:underline"
                >
                  Clear
                </button>
              )}
            </div>

            <div className="space-y-2">
              {BOGGLE_SCORE_TIERS.map((tier) => {
                const count = tierCounts[tier.id] ?? 0;
                const label = viewBoardSize === 5 ? tier.label5 : tier.label4;
                return (
                  <div
                    key={tier.id}
                    className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border transition ${
                      count > 0
                        ? 'bg-[#FFFBEB] border-[#FDE68A]'
                        : 'bg-[#FAF7F2] border-[#E5DFD3]'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="inline-flex items-center justify-center min-w-[44px] px-2 py-0.5 rounded-lg text-xs font-extrabold bg-[#B45309] text-white">
                        +{tier.points}
                      </span>
                      <span className="text-sm font-bold text-[#1F2430] truncate">{label}</span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => adjustTier(tier.id, -1)}
                        disabled={count === 0}
                        aria-label={`Decrease ${label} count`}
                        className="w-8 h-8 rounded-lg bg-white border border-[#D3C9B8] text-[#1F2430] hover:bg-[#F5EFE6] disabled:opacity-40 flex items-center justify-center transition"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-6 text-center font-display text-base font-bold tabular-nums text-[#1F2430]">
                        {count}
                      </span>
                      <button
                        type="button"
                        onClick={() => adjustTier(tier.id, 1)}
                        aria-label={`Add ${label} word`}
                        className="w-8 h-8 rounded-lg bg-[#B45309] text-white hover:bg-[#92400E] flex items-center justify-center transition"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Tally Total & Push to Scorekeeper */}
            <div className="mt-4 pt-4 border-t border-[#E5DFD3] space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-[#525B6E]">
                  Round {viewRoundNumber} Total ({totalTallyWords} words)
                </span>
                <span className="font-display text-2xl font-extrabold text-[#B45309] tabular-nums">
                  +{totalTallyPoints} pts
                </span>
              </div>

              {sync.isGuest ? (
                <button
                  type="button"
                  onClick={handleAwardHelperPoints}
                  disabled={totalTallyPoints <= 0}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl font-bold text-sm text-white bg-[#047857] hover:bg-[#065F46] disabled:opacity-40 transition"
                >
                  <Send className="w-4 h-4" />
                  Send +{totalTallyPoints} pts to Host Scoreboard
                </button>
              ) : players.length > 0 ? (
                <div className="flex flex-col sm:flex-row gap-2">
                  <select
                    value={selectedPlayerId}
                    onChange={(e) => setSelectedPlayerId(e.target.value)}
                    aria-label="Select player to award Boggle points"
                    className="flex-1 px-3 py-2.5 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#B45309]"
                  >
                    {players.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.score} pts)
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={handleAwardHelperPoints}
                    disabled={totalTallyPoints <= 0}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl font-bold text-sm text-white bg-[#047857] hover:bg-[#065F46] disabled:opacity-40 transition whitespace-nowrap"
                  >
                    <Check className="w-4 h-4" />
                    Bank +{totalTallyPoints}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={openScorekeeper}
                  className="w-full px-4 py-2.5 rounded-xl font-bold text-sm text-[#1F2430] bg-[#FAF7F2] border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
                >
                  Add Players in Scorekeeper to Track Scores
                </button>
              )}

              {guestSentRound === viewRoundNumber && sync.isGuest && (
                <p className="text-xs font-bold text-[#065F46] bg-[#ECFDF5] border border-[#A7F3D0] rounded-xl px-3 py-2">
                  Sent your Round {viewRoundNumber} tally to the Host!
                </p>
              )}

              {awardBanner && !sync.isGuest && (
                <p className="text-xs font-bold text-[#065F46] bg-[#ECFDF5] border border-[#A7F3D0] rounded-xl px-3 py-2">
                  {awardBanner}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 3-Round Match Scoreboard */}
      {players.length > 0 && (
        <div className="cardstock-card rounded-2xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <Trophy className="w-4 h-4 text-[#B45309]" />
              <h3 className="font-display text-base font-bold text-[#1F2430]">
                3-Round Boggle Scoreboard
              </h3>
            </div>
            <button
              type="button"
              onClick={openScorekeeper}
              className="text-xs font-bold text-[#1D4ED8] hover:underline"
            >
              Open Full Scorekeeper
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#E5DFD3] text-xs font-bold uppercase tracking-wider text-[#525B6E]">
                  <th className="text-left py-2 pr-3">Player</th>
                  <th className="text-center py-2 px-2">R1</th>
                  <th className="text-center py-2 px-2">R2</th>
                  <th className="text-center py-2 px-2">R3</th>
                  <th className="text-right py-2 pl-3">Match Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0EAE0]">
                {standings.map(({ player, r1, r2, r3, total }, idx) => {
                  const col = getMarkerColor(player.colorId);
                  return (
                    <tr key={player.id} className={idx === 0 && total > 0 ? 'bg-[#FFFBEB]/60' : ''}>
                      <td className="py-2.5 pr-3">
                        <div className="flex items-center gap-2">
                          <span
                            className="w-3 h-3 rounded-full shrink-0"
                            style={{ backgroundColor: col.hex }}
                          />
                          <span className="font-bold text-[#1F2430]">{player.name}</span>
                        </div>
                      </td>
                      <td className="text-center py-2.5 px-2 tabular-nums text-[#525B6E]">
                        {r1 || '—'}
                      </td>
                      <td className="text-center py-2.5 px-2 tabular-nums text-[#525B6E]">
                        {r2 || '—'}
                      </td>
                      <td className="text-center py-2.5 px-2 tabular-nums text-[#525B6E]">
                        {r3 || '—'}
                      </td>
                      <td className="text-right py-2.5 pl-3 font-display font-extrabold text-[#1F2430] tabular-nums">
                        {total} pts
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

export default BoggleCompanion;
