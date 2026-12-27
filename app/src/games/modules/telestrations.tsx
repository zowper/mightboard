import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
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
  BookmarkCheck,
  Flag,
} from 'lucide-react';
import type { GameCompanionProps, MarkerColorId } from '../../types/game';
import {
  ChoicePills,
  CompactScoreStrip,
  ConfirmButton,
  GameStepBar,
  OptionsDisclosure,
  PassPhoneCard,
  PrimaryButton,
  RoundEndCard,
  SecondaryButton,
  StageCard,
} from '../../components/GameFlow';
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
  tone: 'emerald' | 'cobalt' | 'amber' | 'coral';
} {
  if (integrityPct >= 80) {
    return {
      title: 'Crystal-Clear Telepathy',
      subtitle: 'Your drawings and guesses stayed razor-sharp around the circle!',
      tone: 'emerald',
    };
  }
  if (integrityPct >= 55) {
    return {
      title: 'Strong Reception',
      subtitle: 'Loud and clear across most of the table with a few detours!',
      tone: 'cobalt',
    };
  }
  if (integrityPct >= 30) {
    return {
      title: 'Static Clarity',
      subtitle: 'Half-telepathy, half-chaos — some signals survived, others drifted!',
      tone: 'amber',
    };
  }
  return {
    title: 'Broken Telephone',
    subtitle: 'Pure comedy gold! Every whiteboard mutated wildly!',
    tone: 'coral',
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
  dieValue: number | null;
  cardWords: TelestrationsPrompt[];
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
            ? 'Draw your starting word secretly (no letters or numbers).'
            : 'Read the guess, erase it, and sketch THAT phrase.'
          : isLast
            ? 'Write your final guess, then pass LEFT once more to return boards home.'
            : 'Look at the sketch, erase it, then write your guess.',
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
            ? 'Odd group: write your word, pass LEFT first, then sketch what you receive.'
            : 'Read the guess, erase it, and sketch THAT phrase.'
          : isLast
            ? 'Write your final guess, then pass LEFT once more to return boards home.'
            : 'Look at the sketch, erase it, then write your guess.',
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

  const [dieValue, setDieValue] = useState<number | null>(null);
  const [isRolling, setIsRolling] = useState(false);
  const [cardWords, setCardWords] = useState<TelestrationsPrompt[]>(() =>
    shufflePrompts(TELESTRATIONS_PROMPTS).slice(0, 6)
  );

  const [circlePlayers, setCirclePlayers] = useState<CirclePlayer[]>(() =>
    buildInitialCircle(players)
  );
  const [newName, setNewName] = useState('');
  const [circlePhase, setCirclePhase] = useState<CirclePhase>('setup');
  const [dealIdx, setDealIdx] = useState(0);
  const [relayStepIdx, setRelayStepIdx] = useState(0);
  const [roundNumber, setRoundNumber] = useState(1);

  const [drawSec, setDrawSec] = useState(60);
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerFinished, setTimerFinished] = useState(false);
  const [timerEndAtMs, setTimerEndAtMs] = useState<number | null>(null);

  const [guestNowMs, setGuestNowMs] = useState<number>(() => Date.now());
  const [myPromptVisible, setMyPromptVisible] = useState<boolean>(true);
  const prevGuestTimerFinishedRef = useRef<boolean>(false);
  const lastHostTickSecRef = useRef<number>(60);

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

  useEffect(() => {
    if (!sync.isGuest || !sync.publicState?.timer.running) return;
    setGuestNowMs(Date.now());
    const id = window.setInterval(() => setGuestNowMs(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [sync.isGuest, sync.publicState?.timer.running, sync.publicState?.timer.endAtMs]);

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
        privateMap[m.id] = { secretPrompt: cp.secretPrompt, isEvenGroup };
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
      setCoopRoundHistory((prev) => [...prev.filter((r) => r.round !== rec.round), rec]);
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
    if (playStyle === 'circle-dealer') setCirclePhase('setup');
    else dealNewSixWordCard();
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
    if (playStyle === 'circle-dealer') setCirclePhase('setup');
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

    return { points, maxPoints, exactCount, closeCount, lostCount, totalGraded, survived, integrityPct };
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

  // Compact 60s Draw Timer block (ONLY rendered inside Step 3 Draw turns!)
  const renderInlineDrawTimer = () => (
    <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-2.5">
        <span
          className={`px-3 py-1 rounded-lg font-display text-xl font-extrabold tabular-nums border ${
            viewTimerFinished || viewDrawSec <= 10
              ? 'bg-[#FEF2F2] text-[#BE123C] border-[#FDA4AF]'
              : 'bg-[#FFF7ED] text-[#C2410C] border-[#FDBA74]'
          }`}
        >
          0:{viewDrawSec.toString().padStart(2, '0')}
        </span>
        <span className="text-xs font-bold text-[#525B6E]">
          {viewTimerFinished ? 'Markers DOWN!' : viewTimerRunning ? 'Sketch fast!' : '60s Draw Clock'}
        </span>
      </div>

      {sync.isHost && (
        <div className="flex items-center gap-1.5">
          {!timerRunning ? (
            <PrimaryButton
              size="sm"
              tone="amber"
              onClick={() => startDrawTimer(drawSec)}
              icon={<Play className="w-3.5 h-3.5 fill-current" />}
            >
              {drawSec < 60 && drawSec > 0 ? 'Resume' : 'Start 60s'}
            </PrimaryButton>
          ) : (
            <PrimaryButton
              size="sm"
              tone="amber"
              onClick={pauseDrawTimer}
              icon={<Pause className="w-3.5 h-3.5 fill-current" />}
            >
              Pause
            </PrimaryButton>
          )}
          <SecondaryButton size="sm" onClick={() => resetDrawTimer(false)} icon={<RotateCcw className="w-3.5 h-3.5" />}>
            60s
          </SecondaryButton>
        </div>
      )}
    </div>
  );

  if (sync.isGuest && !ps) {
    return (
      <StageCard>
        <div className="py-5 text-center space-y-2">
          <Radio className="w-7 h-7 text-[#EA580C] mx-auto animate-pulse" />
          <h3 className="font-display text-xl font-extrabold text-[#1F2430]">
            Syncing Telestrations…
          </h3>
          <p className="text-xs text-[#525B6E]">Room {sync.roomCode}</p>
        </div>
      </StageCard>
    );
  }

  const wizardStep =
    viewCirclePhase === 'setup'
      ? 0
      : viewCirclePhase === 'dealing'
        ? 1
        : viewCirclePhase === 'relay'
          ? 2
          : 3;

  return (
    <div className="space-y-3">
      {/* Compact Top Status Strip */}
      <CompactScoreStrip
        left={
          viewPlayMode === 'coop'
            ? `Rd ${viewRoundNumber}/${COOP_DEFAULT_ROUNDS}`
            : `Round ${viewRoundNumber}`
        }
        items={
          viewPlayMode === 'coop'
            ? [
                {
                  label: 'Signal',
                  value: coopLiveStats.totalGraded > 0 ? `${coopLiveStats.integrityPct}%` : '—',
                  tone: 'emerald',
                },
                { label: 'Pts', value: `${coopLiveStats.points}/${coopLiveStats.maxPoints}`, tone: 'amber' },
              ]
            : [
                { label: 'Players', value: viewPlayerCount, tone: 'amber' },
                {
                  label: viewPlayerCount % 2 === 0 ? 'Even' : 'Odd',
                  value: viewPlayerCount % 2 === 0 ? 'Draw 1st' : 'Pass 1st',
                  tone: 'neutral',
                },
              ]
        }
      />

      {/* 4-Step Wizard Bar (Circle Dealer mode) */}
      {viewPlayStyle === 'circle-dealer' && (
        <GameStepBar
          steps={['Setup', 'Peek', 'Relay', 'Reveal']}
          currentStep={wizardStep}
          accentColor={game.accentColor}
          onBack={
            sync.isHost && (viewCirclePhase === 'dealing' || viewCirclePhase === 'relay')
              ? () => {
                  resetDrawTimer(false);
                  setCirclePhase('setup');
                }
              : undefined
          }
        />
      )}

      {/* LIVE MULTI-PHONE PERSONAL SECRET STARTING WORD CARD */}
      {sync.isLiveRoom &&
        viewPlayStyle === 'circle-dealer' &&
        viewCirclePhase === 'relay' &&
        myLivePrompt && (
          <StageCard
            padding="compact"
            accentColor="#EA580C"
            eyebrow={`Your Secret Word (${sync.me?.name})`}
            headerAction={
              <SecondaryButton
                size="sm"
                onClick={() => {
                  setMyPromptVisible((v) => !v);
                  playClick(soundEnabled);
                }}
                icon={myPromptVisible ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              >
                {myPromptVisible ? 'Hide' : 'Peek'}
              </SecondaryButton>
            }
          >
            <div className="text-center py-1">
              {myPromptVisible ? (
                <div className="font-display text-2xl sm:text-3xl font-extrabold text-[#1F2430]">
                  {myLivePrompt.secretPrompt}
                </div>
              ) : (
                <p className="text-xs font-bold text-[#525B6E]">Hidden — tap Peek anytime.</p>
              )}
            </div>
          </StageCard>
        )}

      {/* Co-op Complete Rank Banner */}
      {viewPlayMode === 'coop' && viewCoopFinished && (
        <RoundEndCard
          eyebrow={`Signal Complete · ${coopLiveStats.integrityPct}% (${coopLiveStats.points}/${coopLiveStats.maxPoints})`}
          title={coopRank.title}
          detail={coopRank.subtitle}
          tone={coopRank.tone}
          hideHallOfFame
          primaryAction={
            sync.isHost
              ? { label: 'Fresh 3-Round Run', onClick: resetCoopSession, icon: <RotateCcw className="w-4 h-4" /> }
              : undefined
          }
          waitingMessage={!sync.isHost ? 'Waiting for Host to start a fresh 3-round run…' : undefined}
          secondaryAction={
            sync.isHost
              ? {
                  label: savedCoopLeaderboard ? 'Saved ✓' : 'Save Score',
                  onClick: () =>
                    handleSaveCoopLeaderboard(
                      coopLiveStats.points,
                      coopLiveStats.maxPoints,
                      coopLiveStats.integrityPct,
                      coopRank.title
                    ),
                  icon: <BookmarkCheck className="w-4 h-4" />,
                  disabled: savedCoopLeaderboard,
                }
              : undefined
          }
        />
      )}

      {/* === MODE A: CLASSIC 6-WORD CARD & 1-6 DIE ROLLER === */}
      {viewPlayStyle === 'die-card' && (
        <StageCard
          accentColor="#C2410C"
          eyebrow="1–6 Die & Word Card"
          title="Roll to Pick Your Secret Word"
          headerAction={
            sync.isHost ? (
              <SecondaryButton size="sm" onClick={dealNewSixWordCard} icon={<RefreshCw className="w-3.5 h-3.5" />}>
                New Card
              </SecondaryButton>
            ) : undefined
          }
        >
          <div className="space-y-3.5">
            {sync.isHost && (
              <PrimaryButton
                fullWidth
                size="lg"
                tone="amber"
                onClick={rollSixSidedDie}
                icon={<Dices className={`w-5 h-5 ${isRolling ? 'animate-wobble' : ''}`} />}
              >
                {viewDieValue ? `Rolled #${viewDieValue} — Re-Roll Die` : 'Roll 1–6 Die'}
              </PrimaryButton>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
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
                    className={`flex items-center gap-3 p-3 rounded-xl border-2 text-left transition ${
                      isPicked
                        ? 'bg-[#FFF7ED] border-[#EA580C] shadow-sm'
                        : 'bg-white border-[#E5DFD3] hover:bg-[#FAF7F2]'
                    }`}
                  >
                    <span
                      className={`w-8 h-8 rounded-lg font-display text-lg font-extrabold flex items-center justify-center shrink-0 ${
                        isPicked
                          ? 'bg-[#C2410C] text-white'
                          : 'bg-[#FAF7F2] text-[#1F2430] border border-[#D3C9B8]'
                      }`}
                    >
                      {num}
                    </span>
                    <div className="min-w-0">
                      <div className="font-display text-base font-extrabold text-[#1F2430] leading-tight">
                        {item.text}
                      </div>
                      <span
                        className="inline-block mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-extrabold"
                        style={{ backgroundColor: deckMeta.badgeBg, color: deckMeta.badgeText }}
                      >
                        {deckMeta.label}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            {viewPlayMode === 'coop' && (
              <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] p-3.5 space-y-3">
                <div className="text-xs font-extrabold uppercase tracking-wider text-[#9A3412]">
                  Round {viewRoundNumber} Co-op Signal Tally
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { key: 'exact' as const, label: 'Match (+2)', bg: '#ECFDF5', border: '#A7F3D0', text: '#065F46', btn: '#047857' },
                      { key: 'close' as const, label: 'Close (+1)', bg: '#FFFBEB', border: '#FDE68A', text: '#92400E', btn: '#B45309' },
                      { key: 'lost' as const, label: 'Lost (0)', bg: '#FFF1F2', border: '#FECDD3', text: '#9F1239', btn: '#BE123C' },
                    ] as const
                  ).map((tier) => (
                    <div
                      key={tier.key}
                      className="rounded-xl p-2.5 border text-center space-y-1.5"
                      style={{ backgroundColor: tier.bg, borderColor: tier.border }}
                    >
                      <div className="text-[11px] font-extrabold" style={{ color: tier.text }}>
                        {tier.label}
                      </div>
                      <div className="flex items-center justify-center gap-2">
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
                        <span className="font-display text-xl font-extrabold text-[#1F2430] tabular-nums">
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
                {sync.isHost && (
                  <PrimaryButton
                    fullWidth
                    tone={roundNumber < COOP_DEFAULT_ROUNDS ? 'amber' : 'emerald'}
                    onClick={() => commitCoopRoundAndAdvance(roundNumber >= COOP_DEFAULT_ROUNDS)}
                  >
                    {roundNumber < COOP_DEFAULT_ROUNDS
                      ? `Lock Round ${roundNumber} → Round ${roundNumber + 1}`
                      : 'Finish 3-Round Co-op'}
                  </PrimaryButton>
                )}
              </div>
            )}
          </div>
        </StageCard>
      )}

      {/* === MODE B: PASS-THE-PHONE / LIVE CIRCLE DEALER === */}
      {viewPlayStyle === 'circle-dealer' && (
        <>
          {/* STEP 1: FOCUSED SETUP & DEAL */}
          {viewCirclePhase === 'setup' && (
            sync.isGuest ? (
              <StageCard title={`Round ${viewRoundNumber} · ${viewPlayerCount} Players`} hint="Waiting for Host to deal secret prompts.">
                <div className="py-3 text-center">
                  <Pencil className="w-8 h-8 text-[#EA580C] mx-auto" />
                </div>
              </StageCard>
            ) : (
              <StageCard
                accentColor="#C2410C"
                eyebrow={`Round ${roundNumber} · ${circlePlayers.length % 2 === 0 ? 'Even → Draw First' : 'Odd → Pass Left First'}`}
                title={`${circlePlayers.length} Players Ready`}
                hint="Edit seats or prompt decks in Options below."
              >
                <div className="space-y-4">
                  <div className="flex flex-wrap gap-1.5">
                    {circlePlayers.map((p, idx) => {
                      const col = getMarkerColor(p.colorId);
                      return (
                        <span
                          key={p.id}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-[#FAF7F2] text-[#1F2430] border border-[#E5DFD3]"
                        >
                          <span
                            className="w-4 h-4 rounded-full text-[10px] font-extrabold text-white flex items-center justify-center"
                            style={{ backgroundColor: col.buttonBg }}
                          >
                            {idx + 1}
                          </span>
                          {p.name}
                        </span>
                      );
                    })}
                  </div>

                  <PrimaryButton
                    fullWidth
                    size="lg"
                    tone="amber"
                    onClick={startCircleDeal}
                    icon={<Sparkles className="w-5 h-5" />}
                  >
                    {sync.isLiveRoom
                      ? `Deal Secret Words (${circlePlayers.length} Phones)`
                      : `Deal Secret Words (${circlePlayers.length} Players)`}
                  </PrimaryButton>
                </div>
              </StageCard>
            )
          )}

          {/* STEP 2: PASS & PEEK */}
          {!sync.isLiveRoom && circlePhase === 'dealing' && circlePlayers[dealIdx] && (
            <PassPhoneCard
              mode="tap"
              playerName={circlePlayers[dealIdx].name}
              stepBadge={`${dealIdx + 1} of ${circlePlayers.length}`}
              markerColorId={circlePlayers[dealIdx].colorId}
              hint="Tap to view your secret prompt privately."
              revealLabel={`Reveal ${circlePlayers[dealIdx].name}'s Word`}
              doneLabel={
                dealIdx + 1 < circlePlayers.length
                  ? `Hide & Pass to ${circlePlayers[dealIdx + 1].name}`
                  : 'Hide & Start Relay'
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
              <div className="text-center py-2 space-y-2.5">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#C2410C]">
                  Your Secret Prompt
                </span>
                <div className="font-display text-3xl font-extrabold text-[#1F2430]">
                  {circlePlayers[dealIdx].secretPrompt}
                </div>
                <p className="text-xs text-[#525B6E]">
                  {circlePlayers.length % 2 === 0
                    ? 'Sketch this on your whiteboard first.'
                    : 'Odd group: write this word & pass LEFT first.'}
                </p>
                <SecondaryButton
                  size="sm"
                  onClick={rerollCurrentPlayerPrompt}
                  icon={<RefreshCw className="w-3.5 h-3.5" />}
                >
                  Swap Prompt
                </SecondaryButton>
              </div>
            </PassPhoneCard>
          )}

          {/* STEP 3: GUIDED DRAW / GUESS RELAY (60s Timer ONLY on Draw steps!) */}
          {viewCirclePhase === 'relay' && currentStep && (
            <StageCard
              accentColor={currentStep.kind === 'draw' ? '#C2410C' : '#1D4ED8'}
              eyebrow={
                <span className="inline-flex items-center gap-1">
                  {currentStep.kind === 'draw' ? (
                    <Pencil className="w-3.5 h-3.5 text-[#C2410C]" />
                  ) : (
                    <Eye className="w-3.5 h-3.5 text-[#1D4ED8]" />
                  )}
                  Relay {currentStep.stepNumber} of {relaySteps.length}
                </span>
              }
              title={currentStep.title}
              hint={currentStep.instruction}
            >
              <div className="space-y-3.5">
                {/* 60-Second Sketch Timer ONLY on Draw turns! */}
                {currentStep.kind === 'draw' && renderInlineDrawTimer()}

                {/* Concise 1-line pass action reminder */}
                <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] px-3 py-2 text-center text-xs font-extrabold text-[#1F2430] flex items-center justify-center gap-1.5">
                  <ArrowLeft className="w-3.5 h-3.5 text-[#047857] shrink-0" />
                  <span>
                    {currentStep.kind === 'draw' ? 'Sketch' : 'Write guess'} → Flip face-down → Pass LEFT together
                  </span>
                </div>

                {/* Compact Relay Progress Pills */}
                <div className="flex flex-wrap justify-center gap-1">
                  {relaySteps.map((s, idx) => (
                    <button
                      key={s.stepNumber}
                      type="button"
                      disabled={sync.isGuest}
                      onClick={() => {
                        setRelayStepIdx(idx);
                        resetDrawTimer(false);
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold border transition ${
                        idx === viewRelayStepIdx
                          ? s.kind === 'draw'
                            ? 'bg-[#C2410C] text-white border-[#C2410C]'
                            : 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                          : idx < viewRelayStepIdx
                            ? 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]'
                            : 'bg-white text-[#525B6E] border-[#E5DFD3]'
                      }`}
                    >
                      {s.stepNumber}.{s.kind === 'draw' ? 'Draw' : 'Guess'}
                    </button>
                  ))}
                </div>

                {sync.isHost && (
                  <PrimaryButton
                    fullWidth
                    size="lg"
                    tone="ink"
                    onClick={handleNextRelayStep}
                    icon={<CheckCircle2 className="w-5 h-5" />}
                  >
                    {relayStepIdx + 1 < relaySteps.length
                      ? `Passed Left → Next: ${relaySteps[relayStepIdx + 1].kind === 'draw' ? 'DRAW' : 'GUESS'}`
                      : 'All Boards Home → Grand Reveal!'}
                  </PrimaryButton>
                )}
              </div>
            </StageCard>
          )}

          {/* STEP 4: GRAND REVEAL GALLERY */}
          {viewCirclePhase === 'reveal' && (
            <StageCard
              accentColor="#059669"
              eyebrow={`Grand Reveal · Round ${viewRoundNumber}`}
              title="Original Prompt vs. Final Guess"
              headerAction={
                sync.isHost ? (
                  <PrimaryButton
                    size="sm"
                    tone="amber"
                    onClick={revealAllChains}
                    icon={<Eye className="w-3.5 h-3.5" />}
                  >
                    Reveal All
                  </PrimaryButton>
                ) : undefined
              }
            >
              <div className="space-y-3.5">
                {viewPlayMode === 'classic' && viewScoringMode !== 'casual' && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(sync.isGuest ? (ps?.revealEntries ?? []) : circlePlayers)
                      .slice()
                      .sort((a, b) => b.points - a.points)
                      .map((p) => {
                        const col = getMarkerColor(p.colorId);
                        return (
                          <span
                            key={p.id}
                            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-[#FAF7F2] border border-[#E5DFD3] text-xs font-bold text-[#1F2430]"
                          >
                            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: col.hex }} />
                            {p.name}
                            <span className="font-extrabold text-[#C2410C] tabular-nums">{p.points}</span>
                          </span>
                        );
                      })}
                  </div>
                )}

                {viewPlayMode === 'coop' && viewCoopUseQuickTally && (
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { key: 'exact' as const, label: 'Match (+2)', bg: '#ECFDF5', border: '#A7F3D0', text: '#065F46', btn: '#047857' },
                        { key: 'close' as const, label: 'Close (+1)', bg: '#FFFBEB', border: '#FDE68A', text: '#92400E', btn: '#B45309' },
                        { key: 'lost' as const, label: 'Lost (0)', bg: '#FFF1F2', border: '#FECDD3', text: '#9F1239', btn: '#BE123C' },
                      ] as const
                    ).map((tier) => (
                      <div
                        key={tier.key}
                        className="rounded-xl p-2.5 border text-center space-y-1"
                        style={{ backgroundColor: tier.bg, borderColor: tier.border }}
                      >
                        <div className="text-[11px] font-extrabold" style={{ color: tier.text }}>
                          {tier.label}
                        </div>
                        <div className="flex items-center justify-center gap-1.5">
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
                              className="w-6 h-6 rounded-md bg-white border border-[#D3C9B8] text-[#1F2430] font-extrabold text-xs"
                            >
                              −
                            </button>
                          )}
                          <span className="font-display text-xl font-extrabold text-[#1F2430] tabular-nums">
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
                              className="w-6 h-6 rounded-md text-white font-extrabold text-xs"
                              style={{ backgroundColor: tier.btn }}
                            >
                              +
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {(sync.isGuest ? (ps?.revealEntries ?? []) : circlePlayers).map((entry) => {
                    const col = getMarkerColor(entry.colorId);
                    const fullPlayer = sync.isHost
                      ? circlePlayers.find((cp) => cp.id === entry.id)
                      : null;
                    return (
                      <div
                        key={entry.id}
                        className="rounded-xl border-2 bg-white p-3 space-y-2.5"
                        style={{ borderColor: entry.revealed ? col.hex : '#E5DFD3' }}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: col.hex }} />
                            <span className="font-extrabold text-sm text-[#1F2430] truncate">
                              {entry.name}
                            </span>
                          </div>
                          {sync.isHost && (
                            <SecondaryButton
                              size="sm"
                              onClick={() => toggleRevealChain(entry.id)}
                              icon={entry.revealed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                            >
                              {entry.revealed ? 'Hide' : 'Reveal'}
                            </SecondaryButton>
                          )}
                        </div>

                        <div className="rounded-lg bg-[#FAF7F2] border border-[#E5DFD3] px-3 py-2 text-center">
                          <div className="font-display text-lg font-extrabold text-[#1F2430]">
                            {entry.revealed && entry.secretPrompt ? entry.secretPrompt : '• • • Hidden • • •'}
                          </div>
                        </div>

                        {viewPlayMode === 'coop' && !viewCoopUseQuickTally && (
                          sync.isHost && fullPlayer ? (
                            <div className="grid grid-cols-3 gap-1">
                              {(
                                [
                                  { grade: 'exact' as const, label: 'Match +2', active: 'bg-[#047857] text-white border-[#047857]', idle: 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]' },
                                  { grade: 'close' as const, label: 'Close +1', active: 'bg-[#B45309] text-white border-[#B45309]', idle: 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]' },
                                  { grade: 'lost' as const, label: 'Lost 0', active: 'bg-[#BE123C] text-white border-[#BE123C]', idle: 'bg-[#FFF1F2] text-[#9F1239] border-[#FECDD3]' },
                                ] as const
                              ).map((btn) => (
                                <button
                                  key={btn.grade}
                                  type="button"
                                  onClick={() => setChainSignalGrade(fullPlayer.id, btn.grade)}
                                  className={`py-1.5 px-1 rounded-lg text-[11px] font-extrabold border transition ${
                                    fullPlayer.signalGrade === btn.grade ? btn.active : btn.idle
                                  }`}
                                >
                                  {btn.label}
                                </button>
                              ))}
                            </div>
                          ) : (
                            entry.signalGrade && (
                              <div className="text-center text-xs font-extrabold text-[#065F46]">
                                {entry.signalGrade === 'exact'
                                  ? '✓ Match (+2)'
                                  : entry.signalGrade === 'close'
                                    ? '≈ Close (+1)'
                                    : '✗ Lost (0)'}
                              </div>
                            )
                          )
                        )}

                        {entry.revealed && sync.isHost && fullPlayer && viewPlayMode === 'classic' && viewScoringMode !== 'casual' && (
                          <div className="flex flex-wrap gap-1">
                            {viewScoringMode === 'friendly' ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => awardTelestrationsPoint(fullPlayer, 'Favorite Sketch')}
                                  className="px-2 py-1 rounded-lg text-[11px] font-bold bg-[#FFF7ED] text-[#9A3412] border border-[#FDBA74]"
                                >
                                  +1 Sketch
                                </button>
                                <button
                                  type="button"
                                  onClick={() => awardTelestrationsPoint(fullPlayer, 'Favorite Guess')}
                                  className="px-2 py-1 rounded-lg text-[11px] font-bold bg-[#EFF6FF] text-[#1E40AF] border border-[#BFDBFE]"
                                >
                                  +1 Guess
                                </button>
                                <button
                                  type="button"
                                  onClick={() => awardTelestrationsPoint(fullPlayer, 'Exact Match!')}
                                  className="px-2 py-1 rounded-lg text-[11px] font-bold bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]"
                                >
                                  +1 Match
                                </button>
                              </>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  onClick={() => awardTelestrationsPoint(fullPlayer, 'Accurate Guess')}
                                  className="px-2 py-1 rounded-lg text-[11px] font-bold bg-[#EFF6FF] text-[#1E40AF] border border-[#BFDBFE]"
                                >
                                  +1 Guess
                                </button>
                                <button
                                  type="button"
                                  onClick={() => awardTelestrationsPoint(fullPlayer, 'Artist Match')}
                                  className="px-2 py-1 rounded-lg text-[11px] font-bold bg-[#FFF7ED] text-[#9A3412] border border-[#FDBA74]"
                                >
                                  +1 Artist
                                </button>
                                <button
                                  type="button"
                                  onClick={() => awardTelestrationsPoint(fullPlayer, 'Exact Match!')}
                                  className="px-2 py-1 rounded-lg text-[11px] font-bold bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]"
                                >
                                  +1 Exact
                                </button>
                              </>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {sync.isHost && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {viewPlayMode === 'coop' && roundNumber >= COOP_DEFAULT_ROUNDS && !coopFinished && (
                      <PrimaryButton
                        fullWidth
                        tone="emerald"
                        onClick={() => commitCoopRoundAndAdvance(true)}
                        icon={<Trophy className="w-4 h-4" />}
                      >
                        Finish {roundNumber}-Round Co-op
                      </PrimaryButton>
                    )}
                    <PrimaryButton
                      fullWidth
                      tone="cobalt"
                      onClick={startNewRound}
                      icon={<Users className="w-4 h-4" />}
                    >
                      {viewPlayMode === 'coop'
                        ? `Lock Rd ${roundNumber} → Round ${roundNumber + 1}`
                        : `Play Round ${roundNumber + 1}`}
                    </PrimaryButton>
                  </div>
                )}
              </div>
            </StageCard>
          )}
        </>
      )}

      {/* COLLAPSED OPTIONS DISCLOSURE */}
      {sync.isHost && (
        <OptionsDisclosure
          label="Options"
          summary={[
            playMode === 'coop' ? 'Co-op' : 'Classic',
            playStyle === 'circle-dealer' ? 'Pass-the-Phone' : '1–6 Die',
            `${selectedDecks.length} Decks`,
          ]}
        >
          <ChoicePills
            label="Play Mode"
            options={[
              { value: 'classic', label: 'Classic Party' },
              { value: 'coop', label: 'Co-op Signal' },
            ]}
            value={playMode}
            onChange={(m) => {
              setPlayMode(m as TelestrationsPlayMode);
              playClick(soundEnabled);
            }}
            accentColor="#C2410C"
            size="sm"
          />

          <ChoicePills
            label="Deal Style"
            options={[
              { value: 'circle-dealer', label: sync.isLiveRoom ? 'Live Circle' : 'Pass-the-Phone' },
              { value: 'die-card', label: '1–6 Die & Card' },
            ]}
            value={playStyle}
            onChange={(s) => {
              setPlayStyle(s as PlayStyle);
              playClick(soundEnabled);
            }}
            size="sm"
          />

          <div>
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E] mb-1.5">
              Prompt Decks ({activePool.length} Prompts)
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {(Object.keys(TELESTRATIONS_DECK_META) as TelestrationsDeckId[]).map((deckId) => {
                const meta = TELESTRATIONS_DECK_META[deckId];
                const active = selectedDecks.includes(deckId);
                const deckCount = TELESTRATIONS_PROMPTS.filter((p) => p.deck === deckId).length;
                return (
                  <button
                    key={deckId}
                    type="button"
                    onClick={() => toggleDeck(deckId)}
                    className={`px-2.5 py-2 rounded-xl border-2 text-left text-xs font-extrabold transition flex items-center justify-between gap-1 ${
                      active ? '' : 'bg-[#FAF7F2] border-[#E5DFD3] text-[#525B6E]'
                    }`}
                    style={
                      active
                        ? { backgroundColor: meta.badgeBg, borderColor: meta.borderHex, color: meta.badgeText }
                        : undefined
                    }
                  >
                    <span className="truncate">{meta.label}</span>
                    <span className="text-[10px] opacity-75 shrink-0 tabular-nums">{deckCount}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {!sync.isLiveRoom && (
            <div className="space-y-2 pt-2 border-t border-[#EDE7DC]">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E]">
                Seat Order ({circlePlayers.length} Players)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {circlePlayers.map((p, idx) => (
                  <div key={p.id} className="flex items-center gap-1.5">
                    <span className="text-xs font-extrabold text-[#525B6E] w-4 text-center">{idx + 1}</span>
                    <input
                      type="text"
                      value={p.name}
                      onChange={(e) => {
                        const val = e.target.value;
                        setCirclePlayers((prev) =>
                          prev.map((item) => (item.id === p.id ? { ...item, name: val } : item))
                        );
                      }}
                      aria-label={`Seat ${idx + 1}`}
                      className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-[#D3C9B8] bg-white text-[#1F2430] text-xs font-bold"
                    />
                    {circlePlayers.length > 4 && (
                      <button
                        type="button"
                        onClick={() => removeCirclePlayer(p.id)}
                        className="p-1 text-[#64748B] hover:text-[#BE123C]"
                        aria-label={`Remove ${p.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
              {circlePlayers.length < 12 && (
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') addCirclePlayer();
                    }}
                    placeholder="Add player (up to 12)…"
                    className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-[#D3C9B8] bg-white text-[#1F2430] text-xs font-semibold"
                  />
                  <PrimaryButton size="sm" tone="ink" onClick={addCirclePlayer} icon={<Plus className="w-3.5 h-3.5" />}>
                    Add
                  </PrimaryButton>
                </div>
              )}
            </div>
          )}

          {playMode === 'classic' ? (
            <ChoicePills
              label="Scoring Style"
              options={[
                { value: 'casual', label: 'Casual' },
                { value: 'friendly', label: 'Friendly' },
                { value: 'competitive', label: 'Competitive' },
              ]}
              value={scoringMode}
              onChange={(m) => {
                setScoringMode(m as TelestrationsScoringMode);
                playClick(soundEnabled);
              }}
              size="sm"
            />
          ) : (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <ChoicePills
                label="Co-op Grading"
                options={[
                  { value: 'cards', label: 'Per-Player' },
                  { value: 'tally', label: 'Quick Tally' },
                ]}
                value={coopUseQuickTally ? 'tally' : 'cards'}
                onChange={(v) => {
                  setCoopUseQuickTally(v === 'tally');
                  playClick(soundEnabled);
                }}
                size="sm"
              />
              {!viewCoopFinished && coopLiveStats.totalGraded > 0 && (
                <SecondaryButton
                  size="sm"
                  onClick={() => commitCoopRoundAndAdvance(true)}
                  icon={<Flag className="w-3.5 h-3.5" />}
                >
                  Finish Co-op Run
                </SecondaryButton>
              )}
            </div>
          )}

          <div className="pt-1">
            <ConfirmButton
              label="Reset Game"
              confirmLabel="Confirm Reset?"
              onConfirm={playMode === 'coop' ? resetCoopSession : resetTelestrationsMatch}
              icon={<RotateCcw className="w-3.5 h-3.5" />}
            />
          </div>
        </OptionsDisclosure>
      )}
    </div>
  );
};

export default TelestrationsCompanion;
