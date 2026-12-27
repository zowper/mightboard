import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BellRing,
  Check,
  Dices,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  RotateCw,
  Send,
  Sparkles,
  Trophy,
} from 'lucide-react';
import type { GameCompanionProps } from '../../types/game';
import {
  ChoicePills,
  CollapsiblePanel,
  CompactScoreStrip,
  ConfirmButton,
  GameStepBar,
  OptionsDisclosure,
  PrimaryButton,
  SecondaryButton,
  ShowTableButton,
  StageCard,
} from '../../components/GameFlow';
import { formatTimerClock } from '../../components/TimerWidget';
import { useGameSync } from '../../hooks/useGameSync';
import { getMarkerColor } from '../../utils/colors';
import { playBuzzer, playChime, playClick, playTick } from '../../utils/audio';
import {
  BOGGLE_ORIENTATION_UNDERLINE_LETTERS,
  BOGGLE_SCORE_TIERS,
  BOGGLE_TIMER_PRESETS,
  pickRandomBoggleChallenge,
  rotateBoggleGrid,
  shakeBoggleBoard,
  type BoggleBoardSize,
  type BoggleBonusChallenge,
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
  activeChallenge: BoggleBonusChallenge | null;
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

  const [boardSize, setBoardSize] = useState<BoggleBoardSize>(4);
  const [tiles, setTiles] = useState<BoggleTile[]>(() => shakeBoggleBoard(4));
  const [shaking, setShaking] = useState(false);
  const [roundNumber, setRoundNumber] = useState(1);
  const [randomCubeTilt, setRandomCubeTilt] = useState(false);
  const [challengeEnabled, setChallengeEnabled] = useState(false);
  const [activeChallenge, setActiveChallenge] = useState<BoggleBonusChallenge>(() =>
    pickRandomBoggleChallenge()
  );
  const [challengeClaimed, setChallengeClaimed] = useState(false);
  const shakeIntervalRef = useRef<number | null>(null);

  const [localQuarterTurns, setLocalQuarterTurns] = useState<0 | 1 | 2 | 3>(0);
  const [viewStep, setViewStep] = useState<'play' | 'score'>('play');

  const [timerTotal, setTimerTotal] = useState(180);
  const [timerRemaining, setTimerRemaining] = useState(180);
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerFinished, setTimerFinished] = useState(false);
  const [timerEndAtMs, setTimerEndAtMs] = useState<number | null>(null);

  const [guestRemaining, setGuestRemaining] = useState(180);
  const [guestFinished, setGuestFinished] = useState(false);
  const guestLocalEndRef = useRef<number | null>(null);

  const [tierCounts, setTierCounts] = useState<Record<string, number>>(createEmptyTierCounts);
  const [selectedPlayerId, setSelectedPlayerId] = useState<string>(() => players[0]?.id ?? '');
  const [sessionScores, setSessionScores] = useState<Record<string, Record<number, number>>>({});
  const [awardBanner, setAwardBanner] = useState<string | null>(null);
  const [guestSentRound, setGuestSentRound] = useState<number | null>(null);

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
        setViewStep('score');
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
      if (t.finished) setViewStep('score');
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
        setViewStep('score');
      }
    }, 250);
    return () => window.clearInterval(id);
  }, [sync.isGuest, sync.publicState?.timer?.running]);

  const syncedRound = sync.isGuest ? (sync.publicState?.roundNumber ?? 1) : roundNumber;
  const lastRoundRef = useRef<number>(syncedRound);
  useEffect(() => {
    if (sync.isGuest && lastRoundRef.current !== syncedRound) {
      setTierCounts(createEmptyTierCounts());
      setChallengeClaimed(false);
      setGuestSentRound(null);
      setViewStep('play');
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
          setAwardBanner(`${from.name} submitted +${pts} pts (${words} words)!`);
          playChime(soundRef.current);
        } else {
          setAwardBanner(`${from.name} scored ${pts} pts — add them in Scoreboard.`);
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
      activeChallenge: challengeEnabled ? activeChallenge : null,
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
    challengeEnabled,
    activeChallenge,
  ]);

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
    setChallengeClaimed(false);
    if (challengeEnabled) {
      setActiveChallenge((prev) => pickRandomBoggleChallenge(prev.id));
    }
    setAwardBanner(null);
    setViewStep('play');
    resetTimer();
    triggerShake(boardSize);
  };

  const handleResetMatch = () => {
    setRoundNumber(1);
    setSessionScores({});
    setTierCounts(createEmptyTierCounts());
    setChallengeClaimed(false);
    setAwardBanner(null);
    setViewStep('play');
    resetTimer(180);
    triggerShake(boardSize);
  };

  const adjustTier = (tierId: string, delta: number) => {
    setTierCounts((prev) => ({
      ...prev,
      [tierId]: Math.max(0, (prev[tierId] ?? 0) + delta),
    }));
    playClick(soundEnabled);
  };

  const clearTally = () => {
    setTierCounts(createEmptyTierCounts());
    setChallengeClaimed(false);
    playClick(soundEnabled);
  };

  const ps = sync.isGuest ? sync.publicState : null;
  const viewChallenge: BoggleBonusChallenge | null = sync.isGuest
    ? (ps?.activeChallenge ?? null)
    : challengeEnabled
      ? activeChallenge
      : null;

  const totalTallyWords = useMemo(
    () => BOGGLE_SCORE_TIERS.reduce((sum, t) => sum + (tierCounts[t.id] ?? 0), 0),
    [tierCounts]
  );

  const totalTallyPoints = useMemo(() => {
    const base = BOGGLE_SCORE_TIERS.reduce((sum, t) => sum + (tierCounts[t.id] ?? 0) * t.points, 0);
    return base + (viewChallenge && challengeClaimed ? viewChallenge.bonusPoints : 0);
  }, [tierCounts, viewChallenge, challengeClaimed]);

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
      `Awarded +${totalTallyPoints} pts (${totalTallyWords} words) to ${player?.name ?? 'Player'}!`
    );
    setTierCounts(createEmptyTierCounts());
    setChallengeClaimed(false);
    playChime(soundEnabled);
  };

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

  const progressPct =
    viewTimerTotal > 0 ? Math.max(0, Math.min(100, (viewTimerRemaining / viewTimerTotal) * 100)) : 0;
  const isUrgent = viewTimerRemaining > 0 && viewTimerRemaining <= 10;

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
    <div className="space-y-3">
      {/* Compact Score Strip with Live Countdown */}
      <CompactScoreStrip
        left={`Rd ${viewRoundNumber}${viewRoundNumber <= 3 ? '/3' : ''}`}
        items={[
          { label: viewBoardSize === 4 ? '4×4' : '5×5', value: viewBoardSize === 4 ? '3+ ltrs' : '4+ ltrs', tone: 'amber' },
          {
            label: viewTimerFinished ? 'Done' : viewTimerRunning ? 'Live' : 'Timer',
            value: formatTimerClock(viewTimerRemaining),
            tone: viewTimerFinished || isUrgent ? 'coral' : viewTimerRunning ? 'emerald' : 'neutral',
          },
        ]}
      />

      {/* Host Options Disclosure */}
      {!sync.isGuest && (
        <OptionsDisclosure
          summary={[
            viewBoardSize === 4 ? '4×4' : '5×5',
            formatTimerClock(timerTotal),
            randomCubeTilt ? 'Tilt On' : '',
            challengeEnabled ? 'Twist On' : '',
          ]}
        >
          <ChoicePills
            label="Board Size"
            value={boardSize}
            onChange={handleSizeChange}
            accentColor={game.accentColor}
            size="sm"
            options={[
              { value: 4, label: '4×4 Classic' },
              { value: 5, label: '5×5 Big Boggle' },
            ]}
          />

          <ChoicePills
            label="Timer Duration"
            value={timerTotal}
            onChange={(secs) => resetTimer(secs)}
            accentColor={game.accentColor}
            size="sm"
            options={BOGGLE_TIMER_PRESETS.map((p) => ({
              value: p.seconds,
              label: `${p.label} (${p.subtitle})`,
            }))}
          />

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <SecondaryButton
                size="sm"
                variant={randomCubeTilt ? 'warm' : 'outline'}
                icon={<Sparkles className="w-3.5 h-3.5" />}
                onClick={() => {
                  setRandomCubeTilt((v) => !v);
                  playClick(soundEnabled);
                }}
              >
                Cube Tilt: {randomCubeTilt ? 'On' : 'Off'}
              </SecondaryButton>

              <SecondaryButton
                size="sm"
                variant={challengeEnabled ? 'warm' : 'outline'}
                icon={<Trophy className="w-3.5 h-3.5" />}
                onClick={() => {
                  setChallengeEnabled((v) => !v);
                  setChallengeClaimed(false);
                  playClick(soundEnabled);
                }}
              >
                Bonus Twist: {challengeEnabled ? 'On' : 'Off'}
              </SecondaryButton>

              {challengeEnabled && (
                <SecondaryButton
                  size="sm"
                  variant="outline"
                  icon={<RotateCcw className="w-3.5 h-3.5" />}
                  onClick={() => {
                    setActiveChallenge((prev) => pickRandomBoggleChallenge(prev.id));
                    setChallengeClaimed(false);
                    playClick(soundEnabled);
                  }}
                >
                  Swap Twist
                </SecondaryButton>
              )}
            </div>

            <ConfirmButton
              label="New 3-Rd Match"
              confirmLabel="Confirm Reset?"
              icon={<RotateCcw className="w-3.5 h-3.5" />}
              onConfirm={handleResetMatch}
            />
          </div>
        </OptionsDisclosure>
      )}

      {/* Step 1: Play Board */}
      {viewStep === 'play' ? (
        <StageCard
          eyebrow={`Round ${viewRoundNumber} · ${viewBoardSize}×${viewBoardSize} Tray`}
          accentColor={game.accentColor}
          padding="compact"
          headerAction={
            rotatedTiles.length > 0 ? (
              <ShowTableButton
                title={`Boggle ${viewBoardSize}×${viewBoardSize}`}
                subtitle={`Round ${viewRoundNumber} · ${formatTimerClock(viewTimerRemaining)}`}
                accentColor={game.accentColor}
              >
                <div className="flex flex-col items-center space-y-4">
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white border border-[#E5DFD3] shadow-2xs text-sm font-extrabold">
                      <span className="text-[#525B6E]">
                        {viewBoardSize === 4 ? '4×4 Classic (3+ letters)' : '5×5 Big Boggle (4+ letters)'}
                      </span>
                      <span className="text-[#B5A894]">·</span>
                      <span
                        className={`font-display text-lg tabular-nums ${
                          viewTimerFinished || isUrgent ? 'text-[#BE123C]' : 'text-[#B45309]'
                        }`}
                      >
                        {formatTimerClock(viewTimerRemaining)}
                      </span>
                    </div>
                    <SecondaryButton
                      size="sm"
                      variant="outline"
                      icon={<RotateCw className="w-3.5 h-3.5 text-[#B45309]" />}
                      onClick={rotateBoardLocally}
                    >
                      Rotate 90°
                    </SecondaryButton>
                  </div>

                  <div
                    className={`w-full ${
                      viewBoardSize === 5 ? 'max-w-[min(78vh,560px)]' : 'max-w-[min(78vh,520px)]'
                    } rounded-3xl p-3 sm:p-5 bg-[#EAE1D3] border-4 border-[#C7BCA9] shadow-inner`}
                  >
                    <div
                      className={`grid ${
                        viewBoardSize === 5
                          ? 'grid-cols-5 gap-2 sm:gap-3'
                          : 'grid-cols-4 gap-2.5 sm:gap-3.5'
                      }`}
                    >
                      {rotatedTiles.map((tile, idx) => {
                        const isQu = tile.letter === 'Qu';
                        const needsUnderline =
                          viewRandomTilt && BOGGLE_ORIENTATION_UNDERLINE_LETTERS.has(tile.letter);
                        const cubeDeg = viewRandomTilt ? tile.rotation : 0;

                        return (
                          <div
                            key={`fs-${tile.id}-${idx}`}
                            className="aspect-square rounded-2xl bg-white border-2 border-[#D8D0C2] shadow-[0_4px_0_#C7BCA9] flex items-center justify-center select-none"
                          >
                            <div
                              className="flex flex-col items-center justify-center leading-none"
                              style={{ transform: `rotate(${cubeDeg}deg)` }}
                            >
                              <span
                                className={`font-display font-extrabold tracking-tight ${
                                  viewBoardSize === 5
                                    ? isQu
                                      ? 'text-2xl sm:text-4xl'
                                      : 'text-3xl sm:text-5xl'
                                    : isQu
                                      ? 'text-3xl sm:text-5xl'
                                      : 'text-4xl sm:text-6xl'
                                } ${isQu ? 'text-[#B45309]' : 'text-[#1F2430]'}`}
                              >
                                {tile.letter}
                              </span>
                              {needsUnderline && (
                                <span
                                  className="mt-1 block w-6 h-1 rounded-full bg-[#B45309]"
                                  aria-hidden="true"
                                />
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </ShowTableButton>
            ) : undefined
          }
        >
          <div className="flex flex-col items-center space-y-3">
            {/* Sleek Inline Timer Progress Bar */}
            <div className="w-full space-y-1">
              <div className="flex items-center justify-between text-xs font-extrabold">
                <span className={viewTimerFinished || isUrgent ? 'text-[#BE123C]' : 'text-[#525B6E]'}>
                  {viewTimerFinished ? (
                    <span className="inline-flex items-center gap-1">
                      <BellRing className="w-3.5 h-3.5" /> Markers Down!
                    </span>
                  ) : viewTimerRunning ? (
                    'Find Words!'
                  ) : (
                    'Ready'
                  )}
                </span>
                <span
                  className={`font-display text-base tabular-nums ${
                    viewTimerFinished || isUrgent ? 'text-[#BE123C]' : 'text-[#1F2430]'
                  }`}
                >
                  {formatTimerClock(viewTimerRemaining)}
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-[#EDE7DC] overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-300 ease-linear"
                  style={{
                    width: `${progressPct}%`,
                    backgroundColor:
                      viewTimerFinished || isUrgent
                        ? '#E11D48'
                        : viewTimerRemaining <= 30
                          ? '#D97706'
                          : '#B45309',
                  }}
                />
              </div>
            </div>

            {/* Optional Active Round Bonus Twist */}
            {viewChallenge && (
              <div className="w-full rounded-xl bg-[#FFFBEB] border border-[#FDE68A] px-3 py-2 flex items-start gap-2 text-left">
                <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-[#B45309] text-white shrink-0 mt-0.5">
                  +{viewChallenge.bonusPoints} Twist
                </span>
                <p className="text-xs text-[#78350F] leading-snug">
                  <strong>{viewChallenge.title}:</strong> {viewChallenge.rule}
                </p>
              </div>
            )}

            {/* Tactile Letter Cube Tray */}
            {rotatedTiles.length === 0 ? (
              <div className="w-full max-w-sm aspect-square rounded-2xl bg-[#F5EFE6] border-2 border-dashed border-[#D3C9B8] flex items-center justify-center text-sm font-semibold text-[#525B6E]">
                Waiting for Host to shake tray…
              </div>
            ) : (
              <div
                className={`w-full ${
                  viewBoardSize === 5 ? 'max-w-[380px]' : 'max-w-[350px]'
                } rounded-2xl p-2.5 sm:p-3.5 bg-[#EAE1D3] border-2 border-[#C7BCA9] shadow-inner`}
              >
                <div
                  className={`grid ${
                    viewBoardSize === 5 ? 'grid-cols-5 gap-1.5 sm:gap-2' : 'grid-cols-4 gap-2 sm:gap-2.5'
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
                        className={`aspect-square rounded-xl bg-white border-2 border-[#D8D0C2] shadow-[0_3px_0_#C7BCA9] flex items-center justify-center select-none transition-transform duration-200 ${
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
                                  ? 'text-lg sm:text-2xl'
                                  : 'text-xl sm:text-3xl'
                                : isQu
                                  ? 'text-2xl sm:text-3xl'
                                  : 'text-3xl sm:text-4xl'
                            } ${isQu ? 'text-[#B45309]' : 'text-[#1F2430]'}`}
                          >
                            {tile.letter}
                          </span>
                          {needsUnderline && (
                            <span
                              className="mt-0.5 block w-4 h-[3px] rounded-full bg-[#B45309]"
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

            {/* Full-Width Primary Timer CTA Above Crisp 2-Column Shake / 90° Row */}
            <div className="w-full space-y-2 pt-1">
              {!sync.isGuest ? (
                viewTimerFinished ? (
                  <PrimaryButton
                    fullWidth
                    tone="emerald"
                    size="lg"
                    icon={<Check className="w-5 h-5" />}
                    onClick={() => setViewStep('score')}
                  >
                    Tally Scores
                  </PrimaryButton>
                ) : !timerRunning ? (
                  <PrimaryButton
                    fullWidth
                    tone="emerald"
                    size="lg"
                    icon={<Play className="w-4 h-4 fill-current" />}
                    onClick={startTimer}
                  >
                    {timerRemaining < timerTotal
                      ? 'Resume Timer'
                      : `Start ${formatTimerClock(timerTotal)} Timer`}
                  </PrimaryButton>
                ) : (
                  <PrimaryButton
                    fullWidth
                    tone="amber"
                    size="lg"
                    icon={<Pause className="w-4 h-4 fill-current" />}
                    onClick={pauseTimer}
                  >
                    Pause Timer
                  </PrimaryButton>
                )
              ) : (
                <PrimaryButton
                  fullWidth
                  tone="emerald"
                  size="md"
                  icon={<Check className="w-4 h-4" />}
                  onClick={() => setViewStep('score')}
                >
                  Tally My Words
                </PrimaryButton>
              )}

              <div
                className={`grid gap-2 ${
                  !sync.isGuest && !timerRunning ? 'grid-cols-2' : 'grid-cols-1'
                }`}
              >
                {!sync.isGuest && !timerRunning && (
                  <SecondaryButton
                    fullWidth
                    size="md"
                    disabled={shaking}
                    onClick={() => triggerShake(boardSize)}
                    aria-label="Shake Dice"
                    title="Shake Dice"
                    icon={<Dices className="w-4 h-4 text-[#B45309]" />}
                  >
                    Shake
                  </SecondaryButton>
                )}

                <SecondaryButton
                  fullWidth
                  size="md"
                  onClick={rotateBoardLocally}
                  aria-label="Rotate Board 90 Degrees"
                  title="Rotate 90°"
                  icon={<RotateCw className="w-4 h-4 text-[#B45309]" />}
                >
                  Rotate 90°
                </SecondaryButton>
              </div>
            </div>

            {!sync.isGuest && !viewTimerFinished && (
              <div className="w-full flex items-center justify-between pt-1">
                {timerRemaining < timerTotal ? (
                  <button
                    type="button"
                    onClick={() => resetTimer()}
                    className="text-xs font-bold text-[#525B6E] hover:text-[#1F2430] underline"
                  >
                    Reset Clock
                  </button>
                ) : (
                  <span />
                )}
                <button
                  type="button"
                  onClick={() => setViewStep('score')}
                  className="text-xs font-bold text-[#B45309] hover:underline"
                >
                  Score Round →
                </button>
              </div>
            )}
          </div>
        </StageCard>
      ) : (
        /* Step 2: Tally Scores */
        <>
          <GameStepBar
            steps={['Play Board', 'Tally Scores']}
            currentStep={1}
            accentColor={game.accentColor}
            onBack={() => setViewStep('play')}
            backLabel="Board"
            onStepClick={(idx) => setViewStep(idx === 0 ? 'play' : 'score')}
          />

          <StageCard
            title={`Round ${viewRoundNumber} Word Tally`}
            accentColor={game.accentColor}
            headerAction={
              totalTallyWords > 0 ? (
                <button
                  type="button"
                  onClick={clearTally}
                  className="text-xs font-bold text-[#9F1239] hover:underline"
                >
                  Clear
                </button>
              ) : undefined
            }
            footer={
              !sync.isGuest ? (
                <PrimaryButton
                  fullWidth
                  tone="amber"
                  size="lg"
                  icon={<Dices className="w-4 h-4" />}
                  onClick={handleNextRound}
                >
                  Next Round ({roundNumber + 1}) &amp; Shake
                </PrimaryButton>
              ) : undefined
            }
          >
            <div className="space-y-2">
              <p className="text-xs text-[#525B6E]">
                Cross out words shared by 2+ players. <strong>Qu</strong> counts as 2 letters!
              </p>
              {BOGGLE_SCORE_TIERS.map((tier) => {
                const count = tierCounts[tier.id] ?? 0;
                const label = viewBoardSize === 5 ? tier.label5 : tier.label4;
                return (
                  <div
                    key={tier.id}
                    className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border ${
                      count > 0
                        ? 'bg-[#FFFBEB] border-[#FDE68A]'
                        : 'bg-[#FAF7F2] border-[#E5DFD3]'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="inline-flex items-center justify-center min-w-[40px] px-2 py-0.5 rounded-lg text-xs font-extrabold bg-[#B45309] text-white">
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
                        className="w-8 h-8 rounded-lg bg-white border border-[#D3C9B8] text-[#1F2430] hover:bg-[#F5EFE6] disabled:opacity-40 flex items-center justify-center"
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
                        className="w-8 h-8 rounded-lg bg-[#B45309] text-white hover:bg-[#92400E] flex items-center justify-center"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}

              {viewChallenge && (
                <button
                  type="button"
                  onClick={() => {
                    setChallengeClaimed((v) => !v);
                    playClick(soundEnabled);
                  }}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border-2 text-left transition ${
                    challengeClaimed
                      ? 'bg-[#ECFDF5] border-[#047857]'
                      : 'bg-[#FFFBEB] border-[#FDE68A] hover:border-[#B45309]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-[#1F2430]">
                      Bonus Twist: {viewChallenge.title}
                    </div>
                    <p className="text-[11px] text-[#525B6E] leading-snug">{viewChallenge.rule}</p>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-lg text-xs font-extrabold shrink-0 ${
                      challengeClaimed
                        ? 'bg-[#047857] text-white'
                        : 'bg-white text-[#92400E] border border-[#FDE68A]'
                    }`}
                  >
                    {challengeClaimed ? `✓ +${viewChallenge.bonusPoints}` : `+${viewChallenge.bonusPoints}`}
                  </span>
                </button>
              )}

              <div className="pt-3 border-t border-[#EDE7DC] space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#525B6E]">
                    Tally ({totalTallyWords} words)
                  </span>
                  <span className="font-display text-2xl font-extrabold text-[#B45309] tabular-nums">
                    +{totalTallyPoints} pts
                  </span>
                </div>

                {sync.isGuest ? (
                  <PrimaryButton
                    fullWidth
                    tone="emerald"
                    disabled={totalTallyPoints <= 0}
                    icon={<Send className="w-4 h-4" />}
                    onClick={handleAwardHelperPoints}
                  >
                    Send +{totalTallyPoints} pts to Host
                  </PrimaryButton>
                ) : players.length > 0 ? (
                  <div className="flex gap-2">
                    <select
                      value={selectedPlayerId}
                      onChange={(e) => setSelectedPlayerId(e.target.value)}
                      aria-label="Select player to award Boggle points"
                      className="flex-1 min-w-0 px-3 py-2.5 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#B45309]"
                    >
                      {players.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.score})
                        </option>
                      ))}
                    </select>
                    <PrimaryButton
                      tone="emerald"
                      disabled={totalTallyPoints <= 0}
                      icon={<Check className="w-4 h-4" />}
                      onClick={handleAwardHelperPoints}
                    >
                      Bank +{totalTallyPoints}
                    </PrimaryButton>
                  </div>
                ) : (
                  <SecondaryButton fullWidth onClick={openScorekeeper}>
                    Add Players to Track Scores
                  </SecondaryButton>
                )}

                {guestSentRound === viewRoundNumber && sync.isGuest && (
                  <p className="text-xs font-bold text-[#065F46] bg-[#ECFDF5] border border-[#A7F3D0] rounded-xl px-3 py-2">
                    Sent Round {viewRoundNumber} tally to Host!
                  </p>
                )}

                {awardBanner && !sync.isGuest && (
                  <p className="text-xs font-bold text-[#065F46] bg-[#ECFDF5] border border-[#A7F3D0] rounded-xl px-3 py-2">
                    {awardBanner}
                  </p>
                )}
              </div>
            </div>
          </StageCard>
        </>
      )}

      {/* Collapsible 3-Round Match Scoreboard */}
      {players.length > 0 && (
        <CollapsiblePanel
          title="3-Round Scoreboard"
          badge={`Rd ${viewRoundNumber}`}
          icon={<Trophy className="w-4 h-4" />}
        >
          <div className="overflow-x-auto">
            {(() => {
              const hasExtraRounds = viewRoundNumber > 3 || standings.some((s) => s.extra > 0);
              return (
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-[#E5DFD3] text-xs font-bold uppercase tracking-wider text-[#525B6E]">
                      <th className="text-left py-2 pr-2">Player</th>
                      <th className="text-center py-2 px-1.5">R1</th>
                      <th className="text-center py-2 px-1.5">R2</th>
                      <th className="text-center py-2 px-1.5">R3</th>
                      {hasExtraRounds && <th className="text-center py-2 px-1.5">R4+</th>}
                      <th className="text-right py-2 pl-2">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0EAE0]">
                    {standings.map(({ player, r1, r2, r3, extra, total }, idx) => {
                      const col = getMarkerColor(player.colorId);
                      return (
                        <tr key={player.id} className={idx === 0 && total > 0 ? 'bg-[#FFFBEB]/60' : ''}>
                          <td className="py-2 pr-2">
                            <div className="flex items-center gap-1.5">
                              <span
                                className="w-2.5 h-2.5 rounded-full shrink-0"
                                style={{ backgroundColor: col.hex }}
                              />
                              <span className="font-bold text-[#1F2430] truncate max-w-[120px]">
                                {player.name}
                              </span>
                            </div>
                          </td>
                          <td className="text-center py-2 px-1.5 tabular-nums text-[#525B6E]">
                            {r1 || '—'}
                          </td>
                          <td className="text-center py-2 px-1.5 tabular-nums text-[#525B6E]">
                            {r2 || '—'}
                          </td>
                          <td className="text-center py-2 px-1.5 tabular-nums text-[#525B6E]">
                            {r3 || '—'}
                          </td>
                          {hasExtraRounds && (
                            <td className="text-center py-2 px-1.5 tabular-nums text-[#525B6E]">
                              {extra || '—'}
                            </td>
                          )}
                          <td className="text-right py-2 pl-2 font-display font-extrabold text-[#1F2430] tabular-nums">
                            {total}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              );
            })()}
          </div>
        </CollapsiblePanel>
      )}
    </div>
  );
};

export default BoggleCompanion;
