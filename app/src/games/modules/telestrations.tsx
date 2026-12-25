import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Dices,
  Eye,
  EyeOff,
  Pause,
  Pencil,
  Play,
  Plus,
  Radio,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Trash2,
  Trophy,
  Users,
  Signal,
  BookmarkCheck,
  Flag,
} from 'lucide-react';
import type { GameCompanionProps, MarkerColorId } from '../../types/game';
import { PrivacyCurtain } from '../../components/PrivacyCurtain';
import { useGameSync } from '../../hooks/useGameSync';
import { useLeaderboard } from '../../context/LeaderboardContext';
import { playBuzzer, playChime, playClick, playTick } from '../../utils/audio';
import { getMarkerColor, MARKER_COLORS } from '../../utils/colors';
import {
  TELESTRATIONS_DECK_META,
  TELESTRATIONS_PROMPTS,
  type TelestrationsDeckId,
  type TelestrationsPrompt,
} from '../data/telestrations';

type PlayStyle = 'die-card' | 'circle-dealer';
type CirclePhase = 'setup' | 'dealing' | 'relay' | 'reveal';
type TelestrationsScoringMode = 'casual' | 'friendly' | 'competitive';
type TelestrationsPlayMode = 'classic' | 'coop';
type SignalGrade = 'exact' | 'close' | 'lost';

const COOP_DEFAULT_ROUNDS = 3;

interface CoopRoundRecord {
  round: number;
  points: number;
  maxPoints: number;
  exactCount: number;
  closeCount: number;
  lostCount: number;
}

interface CoopQuickTally {
  exact: number;
  close: number;
  lost: number;
}

function gradePoints(grade: SignalGrade | null | undefined): number {
  if (grade === 'exact') return 2;
  if (grade === 'close') return 1;
  return 0;
}

function getTelestrationsCoopRank(integrityPct: number): {
  title: string;
  subtitle: string;
  tierBg: string;
  tierBorder: string;
  tierText: string;
} {
  if (integrityPct >= 80) {
    return {
      title: 'Crystal-Clear Telepathy',
      subtitle: 'Remarkable! Your drawings and guesses stayed razor-sharp all the way around the circle!',
      tierBg: '#ECFDF5',
      tierBorder: '#059669',
      tierText: '#065F46',
    };
  }
  if (integrityPct >= 55) {
    return {
      title: 'Strong Reception',
      subtitle: 'Loud and clear across most of the table with only a few hilarious detours!',
      tierBg: '#EFF6FF',
      tierBorder: '#2563EB',
      tierText: '#1E40AF',
    };
  }
  if (integrityPct >= 30) {
    return {
      title: 'Static Clarity',
      subtitle: 'Half-telepathy, half-chaos — some signals survived while others drifted into orbit!',
      tierBg: '#FFFBEB',
      tierBorder: '#D97706',
      tierText: '#92400E',
    };
  }
  return {
    title: 'Broken Telephone',
    subtitle: 'Pure comedy gold! Every whiteboard mutated into something wildly unrecognizable!',
    tierBg: '#FFF1F2',
    tierBorder: '#E11D48',
    tierText: '#9F1239',
  };
}

interface CirclePlayer {
  id: string;
  name: string;
  colorId: MarkerColorId;
  linkedPlayerId?: string;
  points: number;
  secretPrompt: string;
  finalGuess: string;
  revealed: boolean;
  signalGrade: SignalGrade | null;
}

interface RelayStep {
  stepNumber: number;
  kind: 'draw' | 'guess';
  title: string;
  instruction: string;
  passAfter: boolean;
}

interface TelestrationsPublicState {
  playMode: TelestrationsPlayMode;
  playStyle: PlayStyle;
  scoringMode: TelestrationsScoringMode;
  roundNumber: number;
  circlePhase: CirclePhase;
  playerCount: number;
  relayStepIdx: number;
  coopFinished: boolean;
  coopRoundHistory: CoopRoundRecord[];
  coopQuickTally: CoopQuickTally;
  coopUseQuickTally: boolean;
  timer: {
    running: boolean;
    endAtMs: number | null;
    remainingSeconds: number;
    finished: boolean;
  };
  /** For 1–6 Die Card mode */
  dieValue: number | null;
  cardWords: TelestrationsPrompt[];
  /** Populated ONLY in 'reveal' phase — and each entry's secretPrompt is null until revealed! */
  revealEntries:
    | {
        id: string;
        name: string;
        colorId: MarkerColorId;
        points: number;
        revealed: boolean;
        secretPrompt: string | null;
        finalGuess: string;
        signalGrade: SignalGrade | null;
      }[]
    | null;
}

interface TelestrationsPrivateState {
  secretPrompt: string;
  isEvenGroup: boolean;
}

function shufflePrompts(list: TelestrationsPrompt[]): TelestrationsPrompt[] {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function buildCircleSteps(playerCount: number): RelayStep[] {
  const safeCount = Math.max(2, playerCount);
  const isEven = safeCount % 2 === 0;
  const steps: RelayStep[] = [];
  if (isEven) {
    for (let i = 0; i < safeCount; i++) {
      const isDraw = i % 2 === 0;
      const isLast = i === safeCount - 1;
      steps.push({
        stepNumber: i + 1,
        kind: isDraw ? 'draw' : 'guess',
        title: isDraw ? 'SKETCH IT! (60s)' : 'GUESS THE DRAWING!',
        instruction: isDraw
          ? i === 0
            ? 'Secretly draw your starting word on your whiteboard (no letters or numbers!).'
            : 'Read the guess you received, erase the words, and sketch THAT phrase!'
          : isLast
            ? 'Write your final guess for the drawing in front of you — then pass LEFT once more so every board returns home!'
            : 'Look at the drawing you received, write what you think it is, and erase the drawing!',
        passAfter: true,
      });
    }
  } else {
    const totalTurns = Math.max(2, safeCount - 1);
    for (let i = 0; i < totalTurns; i++) {
      const isDraw = i % 2 === 0;
      const isLast = i === totalTurns - 1;
      steps.push({
        stepNumber: i + 1,
        kind: isDraw ? 'draw' : 'guess',
        title: isDraw ? 'SKETCH IT! (60s)' : 'GUESS THE DRAWING!',
        instruction: isDraw
          ? i === 0
            ? 'Odd group! First pass your starting word 1 seat LEFT, then sketch the word you received!'
            : 'Read the guess you received, erase it, and sketch THAT phrase!'
          : isLast
            ? 'Write your final guess on the whiteboard — then pass LEFT once more to return it home!'
            : 'Look at the sketch you received, write your guess, and erase the sketch!',
        passAfter: true,
      });
    }
  }
  return steps;
}

function buildInitialCircle(players: GameCompanionProps['players']): CirclePlayer[] {
  if (players.length >= 4) {
    return players.slice(0, 12).map((p) => ({
      id: p.id,
      name: p.name,
      colorId: p.colorId,
      linkedPlayerId: p.id,
      points: 0,
      secretPrompt: '',
      finalGuess: '',
      revealed: false,
      signalGrade: null,
    }));
  }
  const base: CirclePlayer[] = players.map((p) => ({
    id: p.id,
    name: p.name,
    colorId: p.colorId,
    linkedPlayerId: p.id,
    points: 0,
    secretPrompt: '',
    finalGuess: '',
    revealed: false,
    signalGrade: null,
  }));
  const used = new Set(base.map((b) => b.colorId));
  let idx = base.length;
  while (base.length < 6) {
    const col =
      MARKER_COLORS.find((c) => !used.has(c.id)) ??
      MARKER_COLORS[idx % MARKER_COLORS.length];
    used.add(col.id);
    base.push({
      id: `tel-local-${idx + 1}`,
      name: `Player ${idx + 1}`,
      colorId: col.id,
      points: 0,
      secretPrompt: '',
      finalGuess: '',
      revealed: false,
      signalGrade: null,
    });
    idx++;
  }
  return base;
}

const TelestrationsCompanion: React.FC<GameCompanionProps> = ({
  game,
  players,
  awardPoints,
  openScorekeeper,
  soundEnabled,
}) => {
  const sync = useGameSync<TelestrationsPublicState, TelestrationsPrivateState>(game.id);
  const { addEntry } = useLeaderboard();

  const [playMode, setPlayMode] = useState<TelestrationsPlayMode>('classic');
  const [coopRoundHistory, setCoopRoundHistory] = useState<CoopRoundRecord[]>([]);
  const [coopFinished, setCoopFinished] = useState(false);
  const [coopUseQuickTally, setCoopUseQuickTally] = useState(false);
  const [coopQuickTally, setCoopQuickTally] = useState<CoopQuickTally>({
    exact: 0,
    close: 0,
    lost: 0,
  });
  const [savedCoopLeaderboard, setSavedCoopLeaderboard] = useState(false);

  const [selectedDecks, setSelectedDecks] = useState<TelestrationsDeckId[]>([
    'classic',
    'action',
    'pop',
    'holiday',
  ]);
  const [playStyle, setPlayStyle] = useState<PlayStyle>('circle-dealer');
  const [scoringMode, setScoringMode] = useState<TelestrationsScoringMode>('friendly');

  const activePool = useMemo(() => {
    const decks = selectedDecks.length > 0 ? selectedDecks : (['classic'] as TelestrationsDeckId[]);
    return TELESTRATIONS_PROMPTS.filter((p) => decks.includes(p.deck));
  }, [selectedDecks]);

  const [promptQueue, setPromptQueue] = useState<TelestrationsPrompt[]>(() =>
    shufflePrompts(TELESTRATIONS_PROMPTS)
  );
  const [queueCursor, setQueueCursor] = useState(0);

  // Mode A: Classic 6-Word Card + 1–6 Die Roller
  const [dieValue, setDieValue] = useState<number | null>(null);
  const [isRolling, setIsRolling] = useState(false);
  const [cardWords, setCardWords] = useState<TelestrationsPrompt[]>(() =>
    shufflePrompts(TELESTRATIONS_PROMPTS).slice(0, 6)
  );

  // Mode B: Pass-the-Phone / Live Multi-Phone Circle Dealer (4–12 players)
  const [circlePlayers, setCirclePlayers] = useState<CirclePlayer[]>(() =>
    buildInitialCircle(players)
  );
  const [newName, setNewName] = useState('');
  const [circlePhase, setCirclePhase] = useState<CirclePhase>('setup');
  const [dealIdx, setDealIdx] = useState(0);
  const [relayStepIdx, setRelayStepIdx] = useState(0);
  const [roundNumber, setRoundNumber] = useState(1);

  // Built-in Synchronized 60-second Draw Timer
  const [drawSec, setDrawSec] = useState(60);
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerFinished, setTimerFinished] = useState(false);
  const [timerEndAtMs, setTimerEndAtMs] = useState<number | null>(null);

  // Guest synced timer display & local prompt privacy toggle
  const [guestNowMs, setGuestNowMs] = useState<number>(() => Date.now());
  const [myPromptVisible, setMyPromptVisible] = useState<boolean>(true);
  const prevGuestTimerFinishedRef = useRef<boolean>(false);
  const lastHostTickSecRef = useRef<number>(60);

  // Auto-populate circlePlayers from connected sync.members when Hosting Live Table
  useEffect(() => {
    if (!sync.isLiveRoom || !sync.isHost || sync.members.length === 0) return;
    setCirclePlayers((prev) => {
      const prevById = new Map(prev.map((p) => [p.id, p]));
      return sync.members.slice(0, 12).map((m) => {
        const old = prevById.get(m.id);
        return {
          id: m.id,
          name: m.name,
          colorId: m.colorId,
          linkedPlayerId: players.find((p) => p.id === m.id || p.name === m.name)?.id,
          points: old?.points ?? 0,
          secretPrompt: old?.secretPrompt ?? '',
          finalGuess: old?.finalGuess ?? '',
          revealed: old?.revealed ?? false,
          signalGrade: old?.signalGrade ?? null,
        };
      });
    });
  }, [sync.isLiveRoom, sync.isHost, sync.members, players]);

  // Host / Solo wall-clock countdown synced directly to timerEndAtMs (zero drift, StrictMode-pure)
  useEffect(() => {
    if (!timerRunning || sync.isGuest || timerEndAtMs === null) return;
    lastHostTickSecRef.current = Math.max(0, Math.ceil((timerEndAtMs - Date.now()) / 1000));

    const syncClock = () => {
      const remaining = Math.max(0, Math.ceil((timerEndAtMs - Date.now()) / 1000));
      if (remaining <= 0) {
        setDrawSec(0);
        setTimerRunning(false);
        setTimerFinished(true);
        setTimerEndAtMs(null);
        if (lastHostTickSecRef.current > 0) {
          lastHostTickSecRef.current = 0;
          playBuzzer(soundEnabled);
        }
        return;
      }
      if (remaining !== lastHostTickSecRef.current) {
        lastHostTickSecRef.current = remaining;
        setDrawSec(remaining);
        if (remaining <= 5) playTick(true, soundEnabled);
        else if (remaining <= 10) playTick(false, soundEnabled);
      }
    };

    const id = window.setInterval(syncClock, 200);
    const onVis = () => {
      if (document.visibilityState === 'visible') syncClock();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [timerRunning, timerEndAtMs, sync.isGuest, soundEnabled]);

  // Guest smooth lockstep timer ticker when Host timer is running
  useEffect(() => {
    if (!sync.isGuest || !sync.publicState?.timer.running) return;
    setGuestNowMs(Date.now());
    const id = window.setInterval(() => setGuestNowMs(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [sync.isGuest, sync.publicState?.timer.running, sync.publicState?.timer.endAtMs]);

  // Host publishes Live Room public state + strictly private starting prompt per player!
  useEffect(() => {
    if (!sync.isLiveRoom || !sync.isHost) return;
    const isReveal = circlePhase === 'reveal';
    const isEvenGroup = circlePlayers.length % 2 === 0;

    const publicPayload: TelestrationsPublicState = {
      playMode,
      playStyle,
      scoringMode,
      roundNumber,
      circlePhase,
      playerCount: circlePlayers.length,
      relayStepIdx,
      coopFinished,
      coopRoundHistory,
      coopQuickTally,
      coopUseQuickTally,
      timer: {
        running: timerRunning,
        endAtMs: timerEndAtMs,
        remainingSeconds: drawSec,
        finished: timerFinished,
      },
      dieValue,
      cardWords,
      // STRICT ZERO-LEAK: revealEntries only populated in 'reveal', and only revealed chains expose secretPrompt!
      revealEntries: isReveal
        ? circlePlayers.map((p) => ({
            id: p.id,
            name: p.name,
            colorId: p.colorId,
            points: p.points,
            revealed: p.revealed,
            secretPrompt: p.revealed ? p.secretPrompt : null,
            finalGuess: p.finalGuess,
            signalGrade: p.signalGrade,
          }))
        : null,
    };

    const privateMap: Record<string, TelestrationsPrivateState | null> = {};
    sync.members.forEach((m) => {
      const cp = circlePlayers.find((p) => p.id === m.id);
      if (cp && cp.secretPrompt && circlePhase !== 'setup') {
        privateMap[m.id] = {
          secretPrompt: cp.secretPrompt,
          isEvenGroup,
        };
      } else {
        privateMap[m.id] = null;
      }
    });

    sync.publishState(publicPayload, privateMap);
  }, [
    sync.isLiveRoom,
    sync.isHost,
    sync.members,
    sync.publishState,
    playMode,
    playStyle,
    scoringMode,
    roundNumber,
    circlePhase,
    circlePlayers,
    relayStepIdx,
    coopFinished,
    coopRoundHistory,
    coopQuickTally,
    coopUseQuickTally,
    timerRunning,
    timerEndAtMs,
    drawSec,
    timerFinished,
    dieValue,
    cardWords,
  ]);

  const startDrawTimer = (fromSec = drawSec) => {
    const startFrom = fromSec <= 0 ? 60 : fromSec;
    setDrawSec(startFrom);
    setTimerFinished(false);
    setTimerRunning(true);
    setTimerEndAtMs(Date.now() + startFrom * 1000);
    playChime(soundEnabled);
  };

  const pauseDrawTimer = () => {
    setTimerRunning(false);
    setTimerEndAtMs(null);
  };

  const resetDrawTimer = (autoStart = false) => {
    setDrawSec(60);
    setTimerFinished(false);
    if (autoStart) {
      setTimerRunning(true);
      setTimerEndAtMs(Date.now() + 60 * 1000);
      playChime(soundEnabled);
    } else {
      setTimerRunning(false);
      setTimerEndAtMs(null);
    }
  };

  const toggleDeck = (deckId: TelestrationsDeckId) => {
    const exists = selectedDecks.includes(deckId);
    if (exists && selectedDecks.length === 1) return;
    const next = exists
      ? selectedDecks.filter((d) => d !== deckId)
      : [...selectedDecks, deckId];
    const nextPool = TELESTRATIONS_PROMPTS.filter((p) => next.includes(p.deck));
    const shuffled = shufflePrompts(nextPool);
    setSelectedDecks(next);
    setPromptQueue(shuffled);
    setQueueCursor(6);
    setCardWords(shuffled.slice(0, 6));
    setDieValue(null);
    playClick(soundEnabled);
  };

  const pullPrompts = (count: number): TelestrationsPrompt[] => {
    let queue = promptQueue;
    let cursor = queueCursor;
    const picked: TelestrationsPrompt[] = [];

    for (let i = 0; i < count; i++) {
      if (cursor >= queue.length) {
        queue = shufflePrompts(activePool);
        cursor = 0;
      }
      picked.push(queue[cursor]);
      cursor++;
    }
    setPromptQueue(queue);
    setQueueCursor(cursor);
    return picked;
  };

  const dealNewSixWordCard = () => {
    setCardWords(pullPrompts(6));
    setDieValue(null);
    playClick(soundEnabled);
  };

  const rollSixSidedDie = () => {
    if (isRolling) return;
    setIsRolling(true);
    playTick(false, soundEnabled);
    let ticks = 0;
    const interval = window.setInterval(() => {
      setDieValue(Math.floor(Math.random() * 6) + 1);
      ticks++;
      if (ticks >= 7) {
        window.clearInterval(interval);
        const finalVal = Math.floor(Math.random() * 6) + 1;
        setDieValue(finalVal);
        setIsRolling(false);
        playChime(soundEnabled);
      }
    }, 65);
  };

  const addCirclePlayer = () => {
    const trimmed = newName.trim();
    if (!trimmed || circlePlayers.length >= 12) return;
    const used = new Set(circlePlayers.map((p) => p.colorId));
    const col =
      MARKER_COLORS.find((c) => !used.has(c.id)) ??
      MARKER_COLORS[circlePlayers.length % MARKER_COLORS.length];
    setCirclePlayers((prev) => [
      ...prev,
      {
        id: `tel-p-${Date.now()}`,
        name: trimmed,
        colorId: col.id,
        points: 0,
        secretPrompt: '',
        finalGuess: '',
        revealed: false,
        signalGrade: null,
      },
    ]);
    setNewName('');
    playClick(soundEnabled);
  };

  const removeCirclePlayer = (id: string) => {
    if (circlePlayers.length <= 4) return;
    setCirclePlayers((prev) => prev.filter((p) => p.id !== id));
    playClick(soundEnabled);
  };

  const startCircleDeal = () => {
    const dealt = pullPrompts(circlePlayers.length);
    setCirclePlayers((prev) =>
      prev.map((p, idx) => ({
        ...p,
        secretPrompt: dealt[idx]?.text ?? 'Banana Split',
        finalGuess: '',
        revealed: false,
        signalGrade: null,
      }))
    );
    setCoopQuickTally({ exact: 0, close: 0, lost: 0 });
    setCoopFinished(false);
    setDealIdx(0);
    setRelayStepIdx(0);
    setMyPromptVisible(true);
    resetDrawTimer(false);
    // ZERO PHONE PASSING in Live Room: deal privately to all phones and jump straight to synchronized relay!
    setCirclePhase(sync.isLiveRoom ? 'relay' : 'dealing');
    playChime(soundEnabled);
  };

  const rerollCurrentPlayerPrompt = () => {
    const [fresh] = pullPrompts(1);
    if (!fresh) return;
    setCirclePlayers((prev) =>
      prev.map((p, idx) => (idx === dealIdx ? { ...p, secretPrompt: fresh.text } : p))
    );
    playClick(soundEnabled);
  };

  const handleNextRelayStep = () => {
    resetDrawTimer(false);
    if (relayStepIdx + 1 < relaySteps.length) {
      setRelayStepIdx((i) => i + 1);
      playChime(soundEnabled);
    } else {
      setCirclePhase('reveal');
      playChime(soundEnabled);
    }
  };

  const toggleRevealChain = (id: string) => {
    setCirclePlayers((prev) =>
      prev.map((p) => (p.id === id ? { ...p, revealed: !p.revealed } : p))
    );
    playChime(soundEnabled);
  };

  const revealAllChains = () => {
    setCirclePlayers((prev) => prev.map((p) => ({ ...p, revealed: true })));
    playChime(soundEnabled);
  };

  const awardTelestrationsPoint = (player: CirclePlayer, badgeLabel: string) => {
    setCirclePlayers((prev) =>
      prev.map((p) => (p.id === player.id ? { ...p, points: p.points + 1 } : p))
    );
    if (player.linkedPlayerId) {
      awardPoints(player.linkedPlayerId, 1, `Telestrations Rd ${roundNumber}: ${badgeLabel}`);
    }
    playChime(soundEnabled);
  };

  const setChainSignalGrade = (playerId: string, grade: SignalGrade) => {
    setCirclePlayers((prev) =>
      prev.map((p) =>
        p.id === playerId
          ? { ...p, signalGrade: p.signalGrade === grade ? null : grade }
          : p
      )
    );
    if (grade === 'exact') playChime(soundEnabled);
    else playClick(soundEnabled);
  };

  const buildCurrentRoundCoopRecord = (): CoopRoundRecord | null => {
    if (playStyle === 'die-card' || coopUseQuickTally) {
      const totalChains = coopQuickTally.exact + coopQuickTally.close + coopQuickTally.lost;
      if (totalChains === 0) return null;
      return {
        round: roundNumber,
        points: coopQuickTally.exact * 2 + coopQuickTally.close,
        maxPoints: totalChains * 2,
        exactCount: coopQuickTally.exact,
        closeCount: coopQuickTally.close,
        lostCount: coopQuickTally.lost,
      };
    }
    const graded = circlePlayers.filter((p) => p.signalGrade !== null);
    if (graded.length === 0) return null;
    const exactCount = graded.filter((p) => p.signalGrade === 'exact').length;
    const closeCount = graded.filter((p) => p.signalGrade === 'close').length;
    const lostCount = graded.filter((p) => p.signalGrade === 'lost').length;
    return {
      round: roundNumber,
      points: exactCount * 2 + closeCount,
      maxPoints: graded.length * 2,
      exactCount,
      closeCount,
      lostCount,
    };
  };

  const commitCoopRoundAndAdvance = (finishAfter: boolean) => {
    const rec = buildCurrentRoundCoopRecord();
    if (rec) {
      setCoopRoundHistory((prev) => [
        ...prev.filter((r) => r.round !== rec.round),
        rec,
      ]);
    }
    if (finishAfter) {
      setCoopFinished(true);
      playChime(soundEnabled);
      return;
    }
    setRoundNumber((r) => r + 1);
    setCirclePlayers((prev) => prev.map((p) => ({ ...p, signalGrade: null })));
    setCoopQuickTally({ exact: 0, close: 0, lost: 0 });
    setCoopFinished(false);
    if (playStyle === 'circle-dealer') {
      setCirclePhase('setup');
    } else {
      dealNewSixWordCard();
    }
    resetDrawTimer(false);
    playChime(soundEnabled);
  };

  const resetCoopSession = () => {
    setCoopRoundHistory([]);
    setCoopFinished(false);
    setCoopQuickTally({ exact: 0, close: 0, lost: 0 });
    setSavedCoopLeaderboard(false);
    setCirclePlayers((prev) => prev.map((p) => ({ ...p, signalGrade: null })));
    setRoundNumber(1);
    if (playStyle === 'circle-dealer') {
      setCirclePhase('setup');
    }
    resetDrawTimer(false);
    playClick(soundEnabled);
  };

  const handleSaveCoopLeaderboard = (
    totalScore: number,
    totalMax: number,
    integrityPct: number,
    rankTitle: string
  ) => {
    if (savedCoopLeaderboard) return;
    const roster =
      sync.isLiveRoom && sync.members.length > 0
        ? sync.members.map((m) => m.name)
        : circlePlayers.map((p) => p.name);
    addEntry({
      gameId: game.id,
      date: new Date().toISOString().slice(0, 10),
      players: roster.map((name) => ({
        name,
        score: totalScore,
        isWinner: integrityPct >= 55,
      })),
      teamOrGroupScore: totalScore,
      denominator: totalMax || undefined,
      details: {
        mode: 'Co-op: Keep the Signal Alive',
        signalIntegrityPct: integrityPct,
        roundsPlayed: coopRoundHistory.length || roundNumber,
      },
      comment: `Signal Integrity ${integrityPct}% (${totalScore}/${totalMax} pts) — ${rankTitle}`,
    });
    setSavedCoopLeaderboard(true);
    playChime(soundEnabled);
  };

  const resetTelestrationsMatch = () => {
    setCirclePlayers((prev) => prev.map((p) => ({ ...p, points: 0, signalGrade: null })));
    setCoopRoundHistory([]);
    setCoopFinished(false);
    setCoopQuickTally({ exact: 0, close: 0, lost: 0 });
    setSavedCoopLeaderboard(false);
    setRoundNumber(1);
    setCirclePhase('setup');
    resetDrawTimer(false);
    playClick(soundEnabled);
  };

  const startNewRound = () => {
    if (playMode === 'coop') {
      commitCoopRoundAndAdvance(false);
      return;
    }
    setRoundNumber((r) => r + 1);
    setCirclePhase('setup');
    resetDrawTimer(false);
    playClick(soundEnabled);
  };

  // === Unified View Model ===
  const ps = sync.isGuest ? sync.publicState : null;
  const viewPlayMode: TelestrationsPlayMode = sync.isGuest ? (ps?.playMode ?? 'classic') : playMode;
  const viewPlayStyle: PlayStyle = sync.isGuest ? (ps?.playStyle ?? 'circle-dealer') : playStyle;
  const viewScoringMode: TelestrationsScoringMode = sync.isGuest
    ? (ps?.scoringMode ?? 'friendly')
    : scoringMode;
  const viewRoundNumber = sync.isGuest ? (ps?.roundNumber ?? 1) : roundNumber;
  const viewCirclePhase: CirclePhase = sync.isGuest ? (ps?.circlePhase ?? 'setup') : circlePhase;
  const viewPlayerCount = sync.isGuest ? (ps?.playerCount ?? 4) : circlePlayers.length;
  const viewRelayStepIdx = sync.isGuest ? (ps?.relayStepIdx ?? 0) : relayStepIdx;
  const viewDieValue = sync.isGuest ? (ps?.dieValue ?? null) : dieValue;
  const viewCardWords = sync.isGuest ? (ps?.cardWords ?? cardWords) : cardWords;
  const viewCoopFinished = sync.isGuest ? Boolean(ps?.coopFinished) : coopFinished;
  const viewCoopHistory = sync.isGuest ? (ps?.coopRoundHistory ?? []) : coopRoundHistory;
  const viewCoopQuickTally = sync.isGuest
    ? (ps?.coopQuickTally ?? { exact: 0, close: 0, lost: 0 })
    : coopQuickTally;
  const viewCoopUseQuickTally = sync.isGuest
    ? Boolean(ps?.coopUseQuickTally)
    : coopUseQuickTally;

  const coopLiveStats = useMemo(() => {
    const committedExcludingCurrent = viewCoopHistory.filter(
      (r) => r.round !== viewRoundNumber || viewCoopFinished
    );
    let points = 0;
    let maxPoints = 0;
    let exactCount = 0;
    let closeCount = 0;
    let lostCount = 0;

    committedExcludingCurrent.forEach((r) => {
      points += r.points;
      maxPoints += r.maxPoints;
      exactCount += r.exactCount;
      closeCount += r.closeCount;
      lostCount += r.lostCount;
    });

    const alreadyCommittedCurrent =
      viewCoopFinished && viewCoopHistory.some((r) => r.round === viewRoundNumber);

    if (!alreadyCommittedCurrent) {
      if (viewPlayStyle === 'die-card' || viewCoopUseQuickTally) {
        const curChains =
          viewCoopQuickTally.exact + viewCoopQuickTally.close + viewCoopQuickTally.lost;
        points += viewCoopQuickTally.exact * 2 + viewCoopQuickTally.close;
        maxPoints += curChains * 2;
        exactCount += viewCoopQuickTally.exact;
        closeCount += viewCoopQuickTally.close;
        lostCount += viewCoopQuickTally.lost;
      } else if (viewCirclePhase === 'reveal') {
        const entries = sync.isGuest ? (ps?.revealEntries ?? []) : circlePlayers;
        entries.forEach((e) => {
          if (e.signalGrade) {
            points += gradePoints(e.signalGrade);
            maxPoints += 2;
            if (e.signalGrade === 'exact') exactCount += 1;
            else if (e.signalGrade === 'close') closeCount += 1;
            else lostCount += 1;
          }
        });
      }
    }

    const totalGraded = exactCount + closeCount + lostCount;
    const survived = exactCount + closeCount;
    const integrityPct = maxPoints > 0 ? Math.round((points / maxPoints) * 100) : 0;

    return {
      points,
      maxPoints,
      exactCount,
      closeCount,
      lostCount,
      totalGraded,
      survived,
      integrityPct,
    };
  }, [
    viewCoopHistory,
    viewRoundNumber,
    viewCoopFinished,
    viewPlayStyle,
    viewCoopUseQuickTally,
    viewCoopQuickTally,
    viewCirclePhase,
    sync.isGuest,
    ps?.revealEntries,
    circlePlayers,
  ]);

  const coopRank = getTelestrationsCoopRank(coopLiveStats.integrityPct);

  const viewDrawSec = useMemo(() => {
    if (!sync.isGuest) return drawSec;
    const t = ps?.timer;
    if (!t) return 60;
    if (t.running && t.endAtMs) {
      return Math.max(0, Math.ceil((t.endAtMs - guestNowMs) / 1000));
    }
    return t.remainingSeconds;
  }, [sync.isGuest, drawSec, ps?.timer, guestNowMs]);

  const viewTimerRunning = sync.isGuest ? Boolean(ps?.timer.running && viewDrawSec > 0) : timerRunning;
  const viewTimerFinished = sync.isGuest
    ? Boolean(ps?.timer.finished || (ps?.timer.running && viewDrawSec === 0))
    : timerFinished;

  useEffect(() => {
    if (!sync.isGuest) return;
    if (viewTimerFinished && !prevGuestTimerFinishedRef.current) {
      playBuzzer(soundEnabled);
    }
    prevGuestTimerFinishedRef.current = viewTimerFinished;
  }, [sync.isGuest, viewTimerFinished, soundEnabled]);

  const relaySteps = useMemo(() => buildCircleSteps(viewPlayerCount), [viewPlayerCount]);
  const currentStep = relaySteps[viewRelayStepIdx];
  const myLivePrompt = sync.isLiveRoom ? sync.myPrivate : null;

  if (sync.isGuest && !ps) {
    return (
      <div className="cardstock-card rounded-3xl p-8 text-center space-y-2">
        <Radio className="w-8 h-8 text-[#EA580C] mx-auto animate-pulse" />
        <h3 className="font-display text-2xl font-extrabold text-[#1F2430]">
          Syncing Telestrations Circle…
        </h3>
        <p className="text-sm text-[#525B6E]">
          Connected to Live Table <span className="font-mono font-bold">{sync.roomCode}</span>. Waiting for Host to deal prompts!
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* LIVE MULTI-PHONE PERSONAL SECRET STARTING WORD CARD (Displayed on Host & Guest phones privately!) */}
      {sync.isLiveRoom &&
        viewPlayStyle === 'circle-dealer' &&
        viewCirclePhase === 'relay' &&
        myLivePrompt && (
          <div className="cardstock-card rounded-3xl overflow-hidden border-2 border-[#EA580C] bg-[#FFF7ED]/70">
            <div className="px-4 py-3 bg-white border-b border-[#FDBA74] flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#9A3412]">
                <Radio className="w-3.5 h-3.5 text-[#EA580C]" />
                Your Private Starting Word ({sync.me?.name})
              </span>
              <button
                type="button"
                onClick={() => {
                  setMyPromptVisible((v) => !v);
                  playClick(soundEnabled);
                }}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-bold bg-[#FAF7F2] border border-[#D3C9B8] text-[#1F2430] hover:bg-[#EAE1D3]"
              >
                {myPromptVisible ? (
                  <>
                    <EyeOff className="w-3.5 h-3.5" /> Hide
                  </>
                ) : (
                  <>
                    <Eye className="w-3.5 h-3.5" /> Peek Word
                  </>
                )}
              </button>
            </div>
            <div className="p-5 text-center">
              {myPromptVisible ? (
                <>
                  <div className="font-display text-3xl sm:text-4xl font-extrabold text-[#1F2430]">
                    {myLivePrompt.secretPrompt}
                  </div>
                  <p className="text-xs font-semibold text-[#525B6E] mt-1.5">
                    {myLivePrompt.isEvenGroup
                      ? 'Even group: Sketch this secret prompt on your whiteboard on Step 1!'
                      : 'Odd group: Write this prompt secretly on your whiteboard and pass it LEFT first!'}
                  </p>
                </>
              ) : (
                <p className="text-xs font-bold text-[#525B6E] py-1">
                  Prompt hidden so neighbors can’t peek! Tap <strong>Peek Word</strong> anytime.
                </p>
              )}
            </div>
          </div>
        )}

      {/* Top Deck & Mode Bar (Host controls) */}
      {sync.isHost && (
        <div className="cardstock-card rounded-2xl p-4 sm:p-5 space-y-4">
          {/* Primary Play Mode Toggle: Classic Party vs Co-op Keep the Signal Alive */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 bg-[#FAF7F2] p-1 rounded-xl border border-[#E5DFD3]">
              <button
                type="button"
                onClick={() => {
                  setPlayMode('classic');
                  playClick(soundEnabled);
                }}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold transition ${
                  playMode === 'classic'
                    ? 'bg-[#C2410C] text-white shadow-sm'
                    : 'text-[#525B6E] hover:text-[#1F2430]'
                }`}
              >
                Classic Party
              </button>
              <button
                type="button"
                onClick={() => {
                  setPlayMode('coop');
                  playClick(soundEnabled);
                }}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold transition ${
                  playMode === 'coop'
                    ? 'bg-[#C2410C] text-white shadow-sm'
                    : 'text-[#525B6E] hover:text-[#1F2430]'
                }`}
              >
                Co-op: Keep the Signal Alive
              </button>
            </div>

            <div className="flex items-center gap-1 bg-[#FAF7F2] p-1 rounded-xl border border-[#E5DFD3]">
              <button
                type="button"
                onClick={() => {
                  setPlayStyle('circle-dealer');
                  playClick(soundEnabled);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition ${
                  playStyle === 'circle-dealer'
                    ? 'bg-[#1F2430] text-white shadow-sm'
                    : 'text-[#525B6E] hover:text-[#1F2430]'
                }`}
              >
                {sync.isLiveRoom ? 'Live Multi-Phone Circle' : 'Pass-the-Phone Circle'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setPlayStyle('die-card');
                  playClick(soundEnabled);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition ${
                  playStyle === 'die-card'
                    ? 'bg-[#1F2430] text-white shadow-sm'
                    : 'text-[#525B6E] hover:text-[#1F2430]'
                }`}
              >
                1–6 Die &amp; Card
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E]">
              Active Prompt Decks (Mix &amp; Match!)
            </p>
            <span className="text-xs font-extrabold text-[#525B6E]">
              {activePool.length} Prompts Active
            </span>
          </div>

          {/* 4 Selectable Prompt Decks */}
          <div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(Object.keys(TELESTRATIONS_DECK_META) as TelestrationsDeckId[]).map((deckId) => {
                const meta = TELESTRATIONS_DECK_META[deckId];
                const active = selectedDecks.includes(deckId);
                const count = TELESTRATIONS_PROMPTS.filter((p) => p.deck === deckId).length;
                return (
                  <button
                    key={deckId}
                    type="button"
                    onClick={() => toggleDeck(deckId)}
                    className={`p-2.5 rounded-xl border-2 text-left transition ${
                      active ? 'shadow-sm' : 'bg-[#FAF7F2] border-[#E5DFD3] text-[#525B6E] hover:bg-white'
                    }`}
                    style={
                      active
                        ? {
                            backgroundColor: meta.badgeBg,
                            borderColor: meta.borderHex,
                            color: meta.badgeText,
                          }
                        : undefined
                    }
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-extrabold">{meta.label}</span>
                      <span className="text-[10px] font-bold opacity-80">{count}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Co-op Keep-the-Signal-Alive HUD & Rank Banner (Visible to Host & Guests!) */}
      {viewPlayMode === 'coop' && (
        <div className="cardstock-card rounded-2xl p-4 sm:p-5 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#FFF7ED] text-[#9A3412] border border-[#FDBA74]">
              <Signal className="w-3.5 h-3.5" />
              Co-op: Keep the Signal Alive · Round {viewRoundNumber} of {COOP_DEFAULT_ROUNDS}
            </span>
            {sync.isHost && (
              <div className="flex items-center gap-2">
                {!viewCoopFinished && coopLiveStats.totalGraded > 0 && (
                  <button
                    type="button"
                    onClick={() => commitCoopRoundAndAdvance(true)}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-bold bg-[#FFF7ED] text-[#9A3412] border border-[#FDBA74] hover:bg-[#FFEDD5]"
                  >
                    <Flag className="w-3.5 h-3.5" />
                    Finish Run
                  </button>
                )}
                <button
                  type="button"
                  onClick={resetCoopSession}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-white text-[#1F2430] border border-[#D3C9B8] hover:bg-[#F5EFE6]"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset 3-Rd Co-op
                </button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
            <div className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] p-3">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#065F46]">
                Signal Integrity
              </div>
              <div className="font-display text-3xl font-extrabold text-[#1F2430] tabular-nums">
                {coopLiveStats.totalGraded > 0 ? `${coopLiveStats.integrityPct}%` : '—'}
              </div>
            </div>
            <div className="rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] p-3">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#1E40AF]">
                Chains Survived
              </div>
              <div className="font-display text-3xl font-extrabold text-[#1F2430] tabular-nums">
                {coopLiveStats.survived}
                <span className="text-base font-bold text-[#525B6E]">
                  {' '}
                  / {coopLiveStats.totalGraded}
                </span>
              </div>
            </div>
            <div className="rounded-xl bg-[#FFFBEB] border border-[#FDE68A] p-3">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#92400E]">
                Co-op Score
              </div>
              <div className="font-display text-3xl font-extrabold text-[#1F2430] tabular-nums">
                {coopLiveStats.points}
                <span className="text-base font-bold text-[#525B6E]">
                  {' '}
                  / {coopLiveStats.maxPoints}
                </span>
              </div>
            </div>
            <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] p-3">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E]">
                Breakdown
              </div>
              <div className="text-xs font-extrabold text-[#1F2430] mt-2 space-x-1.5 tabular-nums">
                <span className="text-[#047857]">{coopLiveStats.exactCount} Exact</span>
                <span>·</span>
                <span className="text-[#B45309]">{coopLiveStats.closeCount} Close</span>
                <span>·</span>
                <span className="text-[#BE123C]">{coopLiveStats.lostCount} Lost</span>
              </div>
            </div>
          </div>

          {viewCoopFinished && (
            <div
              className="rounded-2xl border-2 p-5 text-center space-y-2"
              style={{
                backgroundColor: coopRank.tierBg,
                borderColor: coopRank.tierBorder,
              }}
            >
              <div
                className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider"
                style={{ color: coopRank.tierText }}
              >
                <Trophy className="w-4 h-4" />
                Co-op Signal Complete • {coopLiveStats.integrityPct}% Integrity ({coopLiveStats.points}
                /{coopLiveStats.maxPoints} pts)
              </div>
              <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1F2430]">
                {coopRank.title}
              </h3>
              <p className="text-sm text-[#525B6E] max-w-lg mx-auto">{coopRank.subtitle}</p>
              {sync.isHost && (
                <div className="pt-2 flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() =>
                      handleSaveCoopLeaderboard(
                        coopLiveStats.points,
                        coopLiveStats.maxPoints,
                        coopLiveStats.integrityPct,
                        coopRank.title
                      )
                    }
                    disabled={savedCoopLeaderboard}
                    className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl font-bold text-xs transition ${
                      savedCoopLeaderboard
                        ? 'bg-white text-[#065F46] border border-[#A7F3D0] cursor-default'
                        : 'bg-[#047857] hover:bg-[#065F46] text-white shadow-sm'
                    }`}
                  >
                    <BookmarkCheck className="w-4 h-4" />
                    {savedCoopLeaderboard ? 'Saved to Leaderboard' : 'Save to Leaderboard'}
                  </button>
                  <button
                    type="button"
                    onClick={() => commitCoopRoundAndAdvance(false)}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl font-bold text-xs text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6]"
                  >
                    Play Bonus Round {roundNumber + 1}
                  </button>
                  <button
                    type="button"
                    onClick={resetCoopSession}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl font-bold text-xs text-white bg-[#C2410C] hover:bg-[#9A3412] shadow-sm"
                  >
                    <RotateCcw className="w-4 h-4" />
                    Fresh 3-Round Run
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Inline Synchronized 60-Second Sketch Timer Strip */}
      <div className="cardstock-card rounded-2xl px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div
            className={`px-3.5 py-1.5 rounded-xl font-display text-2xl font-extrabold tabular-nums border-2 ${
              viewTimerFinished || viewDrawSec <= 10
                ? 'bg-[#FEF2F2] text-[#BE123C] border-[#FDA4AF]'
                : 'bg-[#FFF7ED] text-[#C2410C] border-[#FDBA74]'
            }`}
          >
            0:{viewDrawSec.toString().padStart(2, '0')}
          </div>
          <div>
            <div className="text-xs font-extrabold uppercase tracking-wider text-[#1F2430]">
              {sync.isLiveRoom ? 'Synced 60-Second Sketch Timer' : '60-Second Sketch Timer'}
            </div>
            <div className="text-xs text-[#525B6E]">
              {viewTimerFinished
                ? 'Markers DOWN! Pass whiteboards LEFT!'
                : viewTimerRunning
                  ? 'Sketch fast — no letters or numbers!'
                  : sync.isHost
                    ? 'Press Start when everyone’s ready to draw'
                    : 'Synced live with Host’s timer'}
            </div>
          </div>
        </div>

        {sync.isHost && (
          <div className="flex items-center gap-2">
            {!timerRunning ? (
              <button
                type="button"
                onClick={() => startDrawTimer(drawSec)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl font-extrabold text-xs text-white bg-[#C2410C] hover:bg-[#9A3412] transition"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                {drawSec < 60 && drawSec > 0 ? 'Resume' : 'Start 60s'}
              </button>
            ) : (
              <button
                type="button"
                onClick={pauseDrawTimer}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl font-extrabold text-xs text-white bg-[#B45309] hover:bg-[#92400E] transition"
              >
                <Pause className="w-3.5 h-3.5 fill-current" />
                Pause
              </button>
            )}
            <button
              type="button"
              onClick={() => resetDrawTimer(false)}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl font-bold text-xs text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              60s
            </button>
          </div>
        )}
      </div>

      {/* === MODE A: CLASSIC 6-WORD CARD & 1-6 DIE ROLLER === */}
      {viewPlayStyle === 'die-card' && (
        <div className="cardstock-card rounded-3xl p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="text-xs font-extrabold uppercase tracking-wider text-[#C2410C]">
                Classic Telestrations Word Card
              </span>
              <h3 className="font-display text-2xl font-extrabold text-[#1F2430]">
                Roll the 1–6 Die to Lock Your Secret Word
              </h3>
            </div>

            {sync.isHost && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={rollSixSidedDie}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-extrabold text-sm text-white bg-[#C2410C] hover:bg-[#9A3412] shadow-sm transition"
                >
                  <Dices className={`w-5 h-5 ${isRolling ? 'animate-wobble' : ''}`} />
                  {viewDieValue ? `Rolled #${viewDieValue} — Re-Roll` : 'Roll 1–6 Die'}
                </button>
                <button
                  type="button"
                  onClick={dealNewSixWordCard}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl font-bold text-xs text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
                >
                  <RefreshCw className="w-4 h-4" />
                  New Card
                </button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {viewCardWords.map((item, idx) => {
              const num = idx + 1;
              const isPicked = viewDieValue === num;
              const deckMeta = TELESTRATIONS_DECK_META[item.deck];
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={sync.isGuest}
                  onClick={() => {
                    setDieValue(num);
                    playClick(soundEnabled);
                  }}
                  className={`flex items-center gap-3 p-4 rounded-2xl border-2 text-left transition ${
                    isPicked
                      ? 'bg-[#FFF7ED] border-[#EA580C] shadow-md scale-[1.01]'
                      : 'bg-white border-[#E5DFD3] hover:bg-[#FAF7F2]'
                  }`}
                >
                  <span
                    className={`w-10 h-10 rounded-xl font-display text-xl font-extrabold flex items-center justify-center shrink-0 ${
                      isPicked
                        ? 'bg-[#C2410C] text-white'
                        : 'bg-[#FAF7F2] text-[#1F2430] border border-[#D3C9B8]'
                    }`}
                  >
                    {num}
                  </span>
                  <div className="min-w-0">
                    <div className="font-display text-lg font-extrabold text-[#1F2430] leading-tight">
                      {item.text}
                    </div>
                    <span
                      className="inline-block mt-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold"
                      style={{
                        backgroundColor: deckMeta.badgeBg,
                        color: deckMeta.badgeText,
                      }}
                    >
                      {deckMeta.label}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Co-op Quick Tally Card when playing 1-6 Die & Card mode */}
          {viewPlayMode === 'coop' && (
            <div className="rounded-2xl bg-[#FAF7F2] border-2 border-[#E5DFD3] p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#9A3412]">
                    Round {viewRoundNumber} Co-op Signal Tally
                  </span>
                  <h4 className="font-display text-lg font-extrabold text-[#1F2430]">
                    Grade How Many Chains Survived Around the Circle!
                  </h4>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {(
                  [
                    {
                      key: 'exact' as const,
                      label: 'Full-Circle Match',
                      pts: '+2 pts',
                      bg: '#ECFDF5',
                      border: '#A7F3D0',
                      text: '#065F46',
                      btn: '#047857',
                    },
                    {
                      key: 'close' as const,
                      label: 'Close Signal',
                      pts: '+1 pt',
                      bg: '#FFFBEB',
                      border: '#FDE68A',
                      text: '#92400E',
                      btn: '#B45309',
                    },
                    {
                      key: 'lost' as const,
                      label: 'Hilariously Lost',
                      pts: '0 pts',
                      bg: '#FFF1F2',
                      border: '#FECDD3',
                      text: '#9F1239',
                      btn: '#BE123C',
                    },
                  ] as const
                ).map((tier) => (
                  <div
                    key={tier.key}
                    className="rounded-xl p-3.5 border-2 flex flex-col items-center justify-between gap-2"
                    style={{ backgroundColor: tier.bg, borderColor: tier.border }}
                  >
                    <div className="text-center">
                      <div className="text-xs font-extrabold" style={{ color: tier.text }}>
                        {tier.label}
                      </div>
                      <div className="text-[11px] font-bold text-[#525B6E]">{tier.pts}</div>
                    </div>
                    <div className="flex items-center gap-3">
                      {sync.isHost && (
                        <button
                          type="button"
                          onClick={() => {
                            setCoopQuickTally((prev) => ({
                              ...prev,
                              [tier.key]: Math.max(0, prev[tier.key] - 1),
                            }));
                            playClick(soundEnabled);
                          }}
                          className="w-8 h-8 rounded-lg bg-white border border-[#D3C9B8] text-[#1F2430] font-extrabold text-sm hover:bg-[#F5EFE6]"
                        >
                          −
                        </button>
                      )}
                      <span className="font-display text-3xl font-extrabold text-[#1F2430] tabular-nums w-8 text-center">
                        {viewCoopQuickTally[tier.key]}
                      </span>
                      {sync.isHost && (
                        <button
                          type="button"
                          onClick={() => {
                            setCoopQuickTally((prev) => ({
                              ...prev,
                              [tier.key]: prev[tier.key] + 1,
                            }));
                            if (tier.key === 'exact') playChime(soundEnabled);
                            else playClick(soundEnabled);
                          }}
                          className="w-8 h-8 rounded-lg text-white font-extrabold text-sm shadow-xs"
                          style={{ backgroundColor: tier.btn }}
                        >
                          +
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
              {sync.isHost && (
                <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                  {roundNumber < COOP_DEFAULT_ROUNDS ? (
                    <button
                      type="button"
                      onClick={() => commitCoopRoundAndAdvance(false)}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-extrabold text-xs text-white bg-[#C2410C] hover:bg-[#9A3412] shadow-sm"
                    >
                      Lock Round {roundNumber} &amp; Start Round {roundNumber + 1} →
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => commitCoopRoundAndAdvance(true)}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-extrabold text-xs text-white bg-[#047857] hover:bg-[#065F46] shadow-sm"
                    >
                      <Trophy className="w-4 h-4" />
                      Complete 3-Round Co-op &amp; View Rank!
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* === MODE B: PASS-THE-PHONE / LIVE MULTI-PHONE CIRCLE DEALER & SYNCHRONIZED RELAY === */}
      {viewPlayStyle === 'circle-dealer' && (
        <>
          {/* STEP 1: CIRCLE SETUP */}
          {viewCirclePhase === 'setup' && (
            sync.isGuest ? (
              <div className="cardstock-card rounded-3xl p-8 text-center space-y-3">
                <Pencil className="w-10 h-10 text-[#EA580C] mx-auto" />
                <h3 className="font-display text-2xl font-extrabold text-[#1F2430]">
                  Round {viewRoundNumber} • {viewPlayerCount} Whiteboards Ready!
                </h3>
                <p className="text-sm text-[#525B6E] max-w-md mx-auto">
                  Waiting for Host to deal a unique secret drawing prompt directly to every connected phone!
                </p>
              </div>
            ) : (
              <div className="cardstock-card rounded-2xl p-5 space-y-4">
                {sync.isLiveRoom && (
                  <div className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] p-3.5 text-xs font-bold text-[#065F46] flex items-center gap-2">
                    <Radio className="w-4 h-4 shrink-0" />
                    Zero Phone Passing! Every connected player will receive their own unique secret starting prompt directly on their own phone!
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-extrabold uppercase tracking-wider text-[#C2410C]">
                      Round {roundNumber} • {circlePlayers.length} Whiteboards in the Circle
                    </span>
                    <h3 className="font-display text-xl font-extrabold text-[#1F2430]">
                      Seat Order Around the Table (Clockwise)
                    </h3>
                  </div>
                  <span className="px-3 py-1 rounded-full text-xs font-extrabold bg-[#FFF7ED] text-[#9A3412] border border-[#FDBA74]">
                    {circlePlayers.length % 2 === 0
                      ? 'Even Group → Draw First!'
                      : 'Odd Group → Pass Word Left First!'}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {circlePlayers.map((p, idx) => {
                    const col = getMarkerColor(p.colorId);
                    return (
                      <div
                        key={p.id}
                        className="flex items-center gap-2 p-2 rounded-xl bg-[#FAF7F2] border border-[#E5DFD3]"
                      >
                        <span
                          className="w-6 h-6 rounded-lg text-[11px] font-extrabold text-white flex items-center justify-center shrink-0"
                          style={{ backgroundColor: col.buttonBg }}
                        >
                          {idx + 1}
                        </span>
                        {sync.isLiveRoom ? (
                          <span className="flex-1 text-sm font-bold text-[#1F2430] truncate px-1">
                            {p.name}
                          </span>
                        ) : (
                          <input
                            type="text"
                            value={p.name}
                            onChange={(e) => {
                              const val = e.target.value;
                              setCirclePlayers((prev) =>
                                prev.map((item) => (item.id === p.id ? { ...item, name: val } : item))
                              );
                            }}
                            aria-label={`Seat ${idx + 1} player name`}
                            className="flex-1 min-w-0 px-2.5 py-1 rounded-lg border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-bold focus:outline-none focus:ring-2 focus:ring-[#EA580C]"
                          />
                        )}
                        {!sync.isLiveRoom && circlePlayers.length > 4 && (
                          <button
                            type="button"
                            onClick={() => removeCirclePlayer(p.id)}
                            className="p-1 rounded-lg text-[#64748B] hover:text-[#BE123C] hover:bg-white"
                            title="Remove seat"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>

                {!sync.isLiveRoom && circlePlayers.length < 12 && (
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') addCirclePlayer();
                      }}
                      placeholder="Add player around the circle (up to 12 whiteboards)…"
                      className="flex-1 px-3.5 py-2 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#EA580C]"
                    />
                    <button
                      type="button"
                      onClick={addCirclePlayer}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl font-bold text-xs text-white bg-[#1F2430] hover:bg-[#11151D] transition"
                    >
                      <Plus className="w-4 h-4" />
                      Add
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  onClick={startCircleDeal}
                  className="w-full inline-flex items-center justify-center gap-2.5 px-6 py-4 rounded-2xl font-extrabold text-base text-white bg-[#C2410C] hover:bg-[#9A3412] shadow-md transition"
                >
                  <Sparkles className="w-5 h-5" />
                  {sync.isLiveRoom
                    ? `Deal Secret Prompts to All ${circlePlayers.length} Connected Phones`
                    : `Deal Private Secret Prompts to All ${circlePlayers.length} Players`}
                </button>
              </div>
            )
          )}

          {/* STEP 2: SOLO MODE PASS-THE-PHONE PRIVATE WORD DEALER */}
          {!sync.isLiveRoom && circlePhase === 'dealing' && circlePlayers[dealIdx] && (
            <div className="space-y-3">
              <div className="flex items-center justify-between px-1 text-xs font-extrabold text-[#525B6E]">
                <span>
                  Prompt {dealIdx + 1} of {circlePlayers.length}
                </span>
                <span>App remembers every secret word for the Grand Reveal!</span>
              </div>

              <PrivacyCurtain
                mode="tap"
                playerName={circlePlayers[dealIdx].name}
                markerColorId={circlePlayers[dealIdx].colorId}
                title={`Pass Phone to ${circlePlayers[dealIdx].name}`}
                subtitle="Tap below to view your secret Telestrations prompt privately. Don’t say it aloud!"
                revealLabel={`Reveal ${circlePlayers[dealIdx].name}’s Secret Word`}
                doneLabel={
                  dealIdx + 1 < circlePlayers.length
                    ? `Hide & Pass to ${circlePlayers[dealIdx + 1].name}`
                    : 'Hide & Start Drawing Relay!'
                }
                onDone={() => {
                  playClick(soundEnabled);
                  if (dealIdx + 1 < circlePlayers.length) {
                    setDealIdx((i) => i + 1);
                  } else {
                    setCirclePhase('relay');
                    playChime(soundEnabled);
                  }
                }}
                resetKey={`tel-deal-${roundNumber}-${dealIdx}`}
              >
                <div className="text-center py-3 space-y-3">
                  <span className="text-xs font-extrabold uppercase tracking-widest text-[#C2410C]">
                    Your Secret Starting Prompt
                  </span>
                  <div className="font-display text-3xl sm:text-4xl font-extrabold text-[#1F2430]">
                    {circlePlayers[dealIdx].secretPrompt}
                  </div>
                  <p className="text-xs text-[#525B6E]">
                    {circlePlayers.length % 2 === 0
                      ? 'Memorize it — you’ll sketch this on your whiteboard right away!'
                      : 'Odd group! Write this word secretly on your whiteboard so you can pass it LEFT first!'}
                  </p>
                  <button
                    type="button"
                    onClick={rerollCurrentPlayerPrompt}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-[#FAF7F2] border border-[#D3C9B8] text-[#1F2430] hover:bg-[#EAE1D3]"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Swap Prompt
                  </button>
                </div>
              </PrivacyCurtain>
            </div>
          )}

          {/* STEP 3: SYNCHRONIZED DRAW -> PASS LEFT -> GUESS TRACKER */}
          {viewCirclePhase === 'relay' && currentStep && (
            <div className="cardstock-card rounded-3xl overflow-hidden">
              <div
                className={`px-5 py-4 text-center border-b ${
                  currentStep.kind === 'draw'
                    ? 'bg-[#FFF7ED] border-[#FDBA74]'
                    : 'bg-[#EFF6FF] border-[#BFDBFE]'
                }`}
              >
                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider ${
                    currentStep.kind === 'draw'
                      ? 'bg-[#C2410C] text-white'
                      : 'bg-[#1D4ED8] text-white'
                  }`}
                >
                  {currentStep.kind === 'draw' ? (
                    <Pencil className="w-3.5 h-3.5" />
                  ) : (
                    <Eye className="w-3.5 h-3.5" />
                  )}
                  Step {currentStep.stepNumber} of {relaySteps.length}
                </span>
                <h3 className="font-display text-3xl sm:text-4xl font-extrabold text-[#1F2430] mt-2">
                  {currentStep.title}
                </h3>
                <p className="text-sm sm:text-base font-medium text-[#525B6E] mt-1.5 max-w-xl mx-auto">
                  {currentStep.instruction}
                </p>
              </div>

              <div className="p-5 sm:p-6 space-y-5">
                {/* Explicit Odd-Group Step-1 Pass-First Alert */}
                {viewPlayerCount % 2 === 1 && viewRelayStepIdx === 0 && (
                  <div className="rounded-2xl bg-[#FFFBEB] border-2 border-[#D97706] p-3.5 text-center">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-[#92400E]">
                      Odd Group ({viewPlayerCount} Players) — Pass Before Drawing!
                    </span>
                    <p className="text-xs sm:text-sm font-semibold text-[#1F2430] mt-0.5">
                      Write your secret word on your whiteboard and pass it <strong>1 seat LEFT</strong> first, then sketch the word you receive so every chain ends on a Guess!
                    </p>
                  </div>
                )}

                {/* Visual Pass-Left Synchronizer Banner */}
                <div className="rounded-2xl bg-[#FAF7F2] border-2 border-dashed border-[#D3C9B8] p-4 flex flex-wrap items-center justify-center gap-3 text-center">
                  <div className="inline-flex items-center gap-2 font-extrabold text-sm text-[#1F2430]">
                    <span className="px-2.5 py-1 rounded-lg bg-[#FFF7ED] text-[#C2410C] border border-[#FDBA74]">
                      1. {currentStep.kind === 'draw' ? 'Sketch (60s)' : 'Write Guess'}
                    </span>
                    <ArrowRight className="w-4 h-4 text-[#525B6E]" />
                    <span className="px-2.5 py-1 rounded-lg bg-white text-[#1F2430] border border-[#D3C9B8]">
                      2. Flip Face-Down
                    </span>
                    <ArrowRight className="w-4 h-4 text-[#525B6E]" />
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
                      <ArrowLeft className="w-3.5 h-3.5" />
                      3. Pass LEFT Together!
                    </span>
                  </div>
                </div>

                {/* Progress Step Pills */}
                <div className="flex flex-wrap justify-center gap-1.5">
                  {relaySteps.map((s, idx) => (
                    <button
                      key={s.stepNumber}
                      type="button"
                      disabled={sync.isGuest}
                      onClick={() => {
                        setRelayStepIdx(idx);
                        resetDrawTimer(false);
                      }}
                      className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border transition ${
                        idx === viewRelayStepIdx
                          ? s.kind === 'draw'
                            ? 'bg-[#C2410C] text-white border-[#C2410C]'
                            : 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                          : idx < viewRelayStepIdx
                            ? 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]'
                            : 'bg-white text-[#525B6E] border-[#E5DFD3]'
                      }`}
                    >
                      {s.stepNumber}. {s.kind === 'draw' ? 'Draw' : 'Guess'}
                    </button>
                  ))}
                </div>

                {/* Action Buttons (Host controls) */}
                {sync.isHost && (
                  <div className="flex flex-wrap items-center justify-center gap-3">
                    {currentStep.kind === 'draw' && !timerRunning && (
                      <button
                        type="button"
                        onClick={() => resetDrawTimer(true)}
                        className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl font-extrabold text-sm text-white bg-[#C2410C] hover:bg-[#9A3412] shadow-sm transition"
                      >
                        <Play className="w-4 h-4 fill-current" />
                        Start 60s Draw Timer
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={handleNextRelayStep}
                      className="inline-flex items-center gap-2 px-7 py-3.5 rounded-2xl font-extrabold text-sm text-white bg-[#1F2430] hover:bg-[#11151D] shadow-md transition"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      {relayStepIdx + 1 < relaySteps.length
                        ? `Everyone Passed Left → Next: ${relaySteps[relayStepIdx + 1].kind === 'draw' ? 'DRAW' : 'GUESS'}`
                        : 'All Boards Home → GRAND REVEAL!'}
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* STEP 4: GRAND REVEAL GALLERY & FRIENDLY SCORING */}
          {viewCirclePhase === 'reveal' && (
            <div className="cardstock-card rounded-3xl p-5 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0] mb-1">
                    <Trophy className="w-3.5 h-3.5" />
                    Grand Reveal — Round {viewRoundNumber}
                  </span>
                  <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1F2430]">
                    Compare Original Prompt vs. Final Whiteboard!
                  </h3>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {sync.isHost && viewPlayMode === 'classic' && (
                    <div className="flex items-center gap-1 bg-[#FAF7F2] p-1 rounded-xl border border-[#E5DFD3]">
                      {(
                        [
                          { id: 'casual', label: 'Casual' },
                          { id: 'friendly', label: 'Friendly' },
                          { id: 'competitive', label: 'Competitive' },
                        ] as { id: TelestrationsScoringMode; label: string }[]
                      ).map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => {
                            setScoringMode(m.id);
                            playClick(soundEnabled);
                          }}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold transition ${
                            scoringMode === m.id
                              ? 'bg-[#1F2430] text-white'
                              : 'text-[#525B6E] hover:text-[#1F2430]'
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                  )}
                  {sync.isHost && viewPlayMode === 'coop' && (
                    <div className="flex items-center gap-1 bg-[#FAF7F2] p-1 rounded-xl border border-[#E5DFD3]">
                      <button
                        type="button"
                        onClick={() => {
                          setCoopUseQuickTally(false);
                          playClick(soundEnabled);
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold transition ${
                          !coopUseQuickTally
                            ? 'bg-[#C2410C] text-white'
                            : 'text-[#525B6E] hover:text-[#1F2430]'
                        }`}
                      >
                        Per-Player Cards
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setCoopUseQuickTally(true);
                          playClick(soundEnabled);
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold transition ${
                          coopUseQuickTally
                            ? 'bg-[#C2410C] text-white'
                            : 'text-[#525B6E] hover:text-[#1F2430]'
                        }`}
                      >
                        Quick Tally
                      </button>
                    </div>
                  )}
                  {sync.isHost && (
                    <button
                      type="button"
                      onClick={revealAllChains}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl font-bold text-xs text-white bg-[#C2410C] hover:bg-[#9A3412] transition"
                    >
                      <Eye className="w-4 h-4" />
                      Reveal All Words
                    </button>
                  )}
                  {viewPlayMode === 'classic' && (
                    <button
                      type="button"
                      onClick={openScorekeeper}
                      className="px-3.5 py-2 rounded-xl font-bold text-xs text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6]"
                    >
                      Scorekeeper
                    </button>
                  )}
                </div>
              </div>

              {viewPlayMode === 'classic' && viewScoringMode !== 'casual' && (
                <div className="rounded-2xl bg-[#FAF7F2] border border-[#E5DFD3] p-3.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E] mr-1">
                      3-Round {viewScoringMode === 'friendly' ? 'Friendly' : 'Competitive'} Standings:
                    </span>
                    {(sync.isGuest ? (ps?.revealEntries ?? []) : circlePlayers)
                      .slice()
                      .sort((a, b) => b.points - a.points)
                      .map((p) => {
                        const col = getMarkerColor(p.colorId);
                        return (
                          <span
                            key={p.id}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-[#E5DFD3] text-xs font-bold text-[#1F2430]"
                          >
                            <span
                              className="w-2.5 h-2.5 rounded-full"
                              style={{ backgroundColor: col.hex }}
                            />
                            {p.name}
                            <span className="font-display font-extrabold text-[#C2410C] tabular-nums">
                              {p.points}
                            </span>
                          </span>
                        );
                      })}
                  </div>
                  {sync.isHost && (
                    <button
                      type="button"
                      onClick={resetTelestrationsMatch}
                      className="text-[11px] font-bold text-[#BE123C] hover:underline"
                    >
                      Reset 3-Rd Match
                    </button>
                  )}
                </div>
              )}

              {/* Co-op Quick Tally Panel in Circle Reveal (when Quick Tally toggle is active) */}
              {viewPlayMode === 'coop' && viewCoopUseQuickTally && (
                <div className="rounded-2xl bg-[#FAF7F2] border-2 border-[#E5DFD3] p-4 space-y-3">
                  <p className="text-xs font-extrabold uppercase tracking-wider text-[#9A3412]">
                    Quick Round Tally — Count Every Chain Around the Circle
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {(
                      [
                        {
                          key: 'exact' as const,
                          label: 'Full-Circle Match (+2)',
                          bg: '#ECFDF5',
                          border: '#A7F3D0',
                          text: '#065F46',
                          btn: '#047857',
                        },
                        {
                          key: 'close' as const,
                          label: 'Close Signal (+1)',
                          bg: '#FFFBEB',
                          border: '#FDE68A',
                          text: '#92400E',
                          btn: '#B45309',
                        },
                        {
                          key: 'lost' as const,
                          label: 'Hilariously Lost (0)',
                          bg: '#FFF1F2',
                          border: '#FECDD3',
                          text: '#9F1239',
                          btn: '#BE123C',
                        },
                      ] as const
                    ).map((tier) => (
                      <div
                        key={tier.key}
                        className="rounded-xl p-3 border-2 flex items-center justify-between gap-2"
                        style={{ backgroundColor: tier.bg, borderColor: tier.border }}
                      >
                        <span className="text-xs font-extrabold" style={{ color: tier.text }}>
                          {tier.label}
                        </span>
                        <div className="flex items-center gap-2">
                          {sync.isHost && (
                            <button
                              type="button"
                              onClick={() => {
                                setCoopQuickTally((prev) => ({
                                  ...prev,
                                  [tier.key]: Math.max(0, prev[tier.key] - 1),
                                }));
                                playClick(soundEnabled);
                              }}
                              className="w-7 h-7 rounded-lg bg-white border border-[#D3C9B8] text-[#1F2430] font-extrabold text-xs"
                            >
                              −
                            </button>
                          )}
                          <span className="font-display text-2xl font-extrabold text-[#1F2430] tabular-nums w-6 text-center">
                            {viewCoopQuickTally[tier.key]}
                          </span>
                          {sync.isHost && (
                            <button
                              type="button"
                              onClick={() => {
                                setCoopQuickTally((prev) => ({
                                  ...prev,
                                  [tier.key]: prev[tier.key] + 1,
                                }));
                                if (tier.key === 'exact') playChime(soundEnabled);
                                else playClick(soundEnabled);
                              }}
                              className="w-7 h-7 rounded-lg text-white font-extrabold text-xs"
                              style={{ backgroundColor: tier.btn }}
                            >
                              +
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(sync.isGuest
                  ? (ps?.revealEntries ?? [])
                  : circlePlayers
                ).map((entry) => {
                  const col = getMarkerColor(entry.colorId);
                  const fullPlayer = sync.isHost
                    ? circlePlayers.find((cp) => cp.id === entry.id)
                    : null;
                  return (
                    <div
                      key={entry.id}
                      className="rounded-2xl border-2 bg-white p-4 space-y-3"
                      style={{ borderColor: entry.revealed ? col.hex : '#E5DFD3' }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span
                            className="w-3.5 h-3.5 rounded-full"
                            style={{ backgroundColor: col.hex }}
                          />
                          <span className="font-extrabold text-sm text-[#1F2430]">
                            {entry.name}’s Chain
                          </span>
                        </div>
                        {sync.isHost && (
                          <button
                            type="button"
                            onClick={() => toggleRevealChain(entry.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-[#FAF7F2] border border-[#D3C9B8] text-[#1F2430] hover:bg-[#EAE1D3]"
                          >
                            {entry.revealed ? (
                              <>
                                <EyeOff className="w-3.5 h-3.5" /> Hide
                              </>
                            ) : (
                              <>
                                <Eye className="w-3.5 h-3.5" /> Reveal Start Word
                              </>
                            )}
                          </button>
                        )}
                      </div>

                      <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] p-3 text-center">
                        <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#525B6E]">
                          Original Secret Prompt
                        </div>
                        <div className="font-display text-xl font-extrabold text-[#1F2430] mt-0.5">
                          {entry.revealed && entry.secretPrompt
                            ? entry.secretPrompt
                            : sync.isHost
                              ? '• • • Tap Reveal • • •'
                              : '• • • Hidden Until Revealed • • •'}
                        </div>
                      </div>

                      {/* Co-op Per-Player Signal Grading (visible in Co-op when not in Quick Tally) */}
                      {viewPlayMode === 'coop' && !viewCoopUseQuickTally && (
                        sync.isHost && fullPlayer ? (
                          <div className="grid grid-cols-3 gap-1.5">
                            <button
                              type="button"
                              onClick={() => setChainSignalGrade(fullPlayer.id, 'exact')}
                              className={`px-2 py-2 rounded-xl text-[11px] font-extrabold border-2 transition text-center leading-tight ${
                                fullPlayer.signalGrade === 'exact'
                                  ? 'bg-[#047857] text-white border-[#047857] shadow-xs'
                                  : 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0] hover:bg-[#D1FAE5]'
                              }`}
                            >
                              Full Match
                              <div className="text-[10px] opacity-90">+2 pts</div>
                            </button>
                            <button
                              type="button"
                              onClick={() => setChainSignalGrade(fullPlayer.id, 'close')}
                              className={`px-2 py-2 rounded-xl text-[11px] font-extrabold border-2 transition text-center leading-tight ${
                                fullPlayer.signalGrade === 'close'
                                  ? 'bg-[#B45309] text-white border-[#B45309] shadow-xs'
                                  : 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A] hover:bg-[#FEF3C7]'
                              }`}
                            >
                              Close Signal
                              <div className="text-[10px] opacity-90">+1 pt</div>
                            </button>
                            <button
                              type="button"
                              onClick={() => setChainSignalGrade(fullPlayer.id, 'lost')}
                              className={`px-2 py-2 rounded-xl text-[11px] font-extrabold border-2 transition text-center leading-tight ${
                                fullPlayer.signalGrade === 'lost'
                                  ? 'bg-[#BE123C] text-white border-[#BE123C] shadow-xs'
                                  : 'bg-[#FFF1F2] text-[#9F1239] border-[#FECDD3] hover:bg-[#FFE4E6]'
                              }`}
                            >
                              Lost!
                              <div className="text-[10px] opacity-90">0 pts</div>
                            </button>
                          </div>
                        ) : (
                          entry.signalGrade && (
                            <div className="text-center">
                              <span
                                className={`inline-block px-3 py-1 rounded-full text-xs font-extrabold border ${
                                  entry.signalGrade === 'exact'
                                    ? 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]'
                                    : entry.signalGrade === 'close'
                                      ? 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]'
                                      : 'bg-[#FFF1F2] text-[#9F1239] border-[#FECDD3]'
                                }`}
                              >
                                {entry.signalGrade === 'exact'
                                  ? '✓ Full-Circle Match (+2 pts)'
                                  : entry.signalGrade === 'close'
                                    ? '≈ Close Signal (+1 pt)'
                                    : '✗ Hilariously Lost (0 pts)'}
                              </span>
                            </div>
                          )
                        )
                      )}

                      {entry.revealed && sync.isHost && fullPlayer && (
                        <div className="space-y-2">
                          <input
                            type="text"
                            value={fullPlayer.finalGuess}
                            onChange={(e) => {
                              const val = e.target.value;
                              setCirclePlayers((prev) =>
                                prev.map((item) =>
                                  item.id === fullPlayer.id ? { ...item, finalGuess: val } : item
                                )
                              );
                            }}
                            placeholder="Optional: log what it mutated into…"
                            className="w-full px-3 py-1.5 rounded-lg border border-[#D3C9B8] bg-white text-[#1F2430] text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#EA580C]"
                          />
                          {viewPlayMode === 'classic' && viewScoringMode !== 'casual' && (
                            <div className="flex flex-wrap gap-1.5">
                              {viewScoringMode === 'friendly' ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => awardTelestrationsPoint(fullPlayer, 'Favorite Sketch')}
                                    className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-[#FFF7ED] text-[#9A3412] border border-[#FDBA74] hover:bg-[#FFEDD5]"
                                  >
                                    +1 Fav Sketch
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => awardTelestrationsPoint(fullPlayer, 'Favorite Guess')}
                                    className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-[#EFF6FF] text-[#1E40AF] border border-[#BFDBFE] hover:bg-[#DBEAFE]"
                                  >
                                    +1 Fav Guess
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => awardTelestrationsPoint(fullPlayer, 'Exact Match!')}
                                    className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0] hover:bg-[#D1FAE5]"
                                  >
                                    +1 Exact Match
                                  </button>
                                </>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => awardTelestrationsPoint(fullPlayer, 'Accurate Guess')}
                                    className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-[#EFF6FF] text-[#1E40AF] border border-[#BFDBFE] hover:bg-[#DBEAFE]"
                                  >
                                    +1 Accurate Guess
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => awardTelestrationsPoint(fullPlayer, 'Artist Match')}
                                    className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-[#FFF7ED] text-[#9A3412] border border-[#FDBA74] hover:bg-[#FFEDD5]"
                                  >
                                    +1 Artist Match
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => awardTelestrationsPoint(fullPlayer, 'Exact Match!')}
                                    className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0] hover:bg-[#D1FAE5]"
                                  >
                                    +1 Exact Match
                                  </button>
                                </>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                      {entry.revealed && sync.isGuest && entry.finalGuess && (
                        <div className="text-xs font-semibold text-[#525B6E] text-center">
                          Mutated into: <strong className="text-[#1F2430]">{entry.finalGuess}</strong>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {sync.isHost && (
                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  {viewPlayMode === 'coop' && roundNumber >= COOP_DEFAULT_ROUNDS && !coopFinished && (
                    <button
                      type="button"
                      onClick={() => commitCoopRoundAndAdvance(true)}
                      className="inline-flex items-center gap-2 px-7 py-3.5 rounded-2xl font-extrabold text-sm text-white bg-[#047857] hover:bg-[#065F46] shadow-sm transition"
                    >
                      <Trophy className="w-4 h-4" />
                      Finish {roundNumber}-Round Co-op &amp; View Signal Rank!
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={startNewRound}
                    className="inline-flex items-center gap-2 px-7 py-3.5 rounded-2xl font-extrabold text-sm text-white bg-[#1D4ED8] hover:bg-[#1E40AF] shadow-sm transition"
                  >
                    <Users className="w-4 h-4" />
                    {viewPlayMode === 'coop'
                      ? `Lock Round ${roundNumber} & Play Round ${roundNumber + 1}`
                      : `Play Round ${roundNumber + 1} (Fresh Prompts!)`}
                  </button>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default TelestrationsCompanion;
