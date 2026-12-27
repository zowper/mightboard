import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Shuffle,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Trophy,
  Zap,
  Volume2,
  RotateCcw,
  Radio,
  Award,
  BookmarkCheck,
} from 'lucide-react';
import type { GameCompanionProps } from '../../types/game';
import {
  ChoicePills,
  CompactScoreStrip,
  ConfirmButton,
  OptionsDisclosure,
  PrimaryButton,
  RoundEndCard,
  SecondaryButton,
  ShowTableButton,
  StageCard,
} from '../../components/GameFlow';
import { useLeaderboard } from '../../context/LeaderboardContext';
import { useGameSync } from '../../hooks/useGameSync';
import {
  ALL_WORD_BRIDGE_CARDS,
  WORD_BRIDGE_BOOSTS,
  WORD_BRIDGE_SETS,
  type WordBridgeCard,
} from '../data/word-bridges';
import { playBuzzer, playChime, playClick, playTick } from '../../utils/audio';

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

type DealMode = 'pair' | 'hands';
type AttemptNumber = 1 | 2 | 3;
type WordBridgesPlayMode = 'teams' | 'coop';

function getWordBridgesCoopRank(
  avgPtsPerTurn: number,
  turnsPlayed: number
): { title: string; subtitle: string } {
  if (turnsPlayed === 0) {
    return { title: 'Building Momentum', subtitle: 'Record turns to calculate your rank!' };
  }
  if (avgPtsPerTurn >= 4.5) {
    return { title: 'Master Engineers', subtitle: '4.5+ pts/turn — telepathic first-try spans!' };
  }
  if (avgPtsPerTurn >= 3.5) {
    return { title: 'Golden Architects', subtitle: '3.5–4.4 pts/turn — sturdy bridges!' };
  }
  if (avgPtsPerTurn >= 2.5) {
    return { title: 'Solid Span', subtitle: '2.5–3.4 pts/turn — clutch recoveries!' };
  }
  return { title: 'Building Momentum', subtitle: 'Great practice — run it back!' };
}

type DeckEntry =
  | { kind: 'word'; card: WordBridgeCard }
  | { kind: 'keystone'; id: number };

interface RoundHistoryItem {
  round: number;
  wordA: string;
  wordB: string;
  attempt: AttemptNumber | 'miss';
  points: number;
  partners: string;
}

interface BridgeRoundOutcome {
  status: 'match' | 'miss';
  points: number;
  attempt: AttemptNumber | 'miss';
  message: string;
}

interface WordBridgesPublicState {
  playMode: WordBridgesPlayMode;
  round: number;
  wordA: WordBridgeCard | null;
  wordB: WordBridgeCard | null;
  partnerAName: string;
  partnerBName: string;
  attempt: AttemptNumber;
  attempt2Words: [string, string];
  attempt3Words: [string, string];
  roundOutcome: BridgeRoundOutcome | null;
  keystonesDrawn: number;
  countdownPhase: number | 'REVEAL' | null;
  countdownEndAtMs: number | null;
  countdownSyncedAtMs: number | null;
  history: RoundHistoryItem[];
  coopScore: number;
  coopTurns: number;
  coopFirstAttemptMatches: number;
  coopMisses: number;
}

const ATTEMPT_RANGE_LABEL: Record<AttemptNumber, string> = {
  1: '5–6 pts',
  2: '3–4 pts',
  3: '1–2 pts',
};

function createTokenPile(low: number, high: number): number[] {
  const pile: number[] = [];
  for (let i = 0; i < 9; i++) {
    pile.push(low, high);
  }
  return shuffleArray(pile);
}

function createInitialTokenPiles(): Record<AttemptNumber, number[]> {
  return {
    1: createTokenPile(5, 6),
    2: createTokenPile(3, 4),
    3: createTokenPile(1, 2),
  };
}

function buildWordBridgesDeck(pool: WordBridgeCard[]): DeckEntry[] {
  const shuffledWords: DeckEntry[] = shuffleArray(pool).map((card) => ({
    kind: 'word',
    card,
  }));
  const splitIdx = Math.floor((shuffledWords.length * 2) / 3);
  const topTwoThirds = shuffledWords.slice(0, splitIdx);
  const bottomThird = shuffledWords.slice(splitIdx);
  const keystones: DeckEntry[] = [
    { kind: 'keystone', id: 1 },
    { kind: 'keystone', id: 2 },
    { kind: 'keystone', id: 3 },
  ];
  return [...topTwoThirds, ...shuffleArray([...bottomThird, ...keystones])];
}

function pullWordsFromDeck(
  currentDeck: DeckEntry[],
  currentCursor: number,
  count: number,
  pool: WordBridgeCard[]
): {
  cards: WordBridgeCard[];
  nextDeck: DeckEntry[];
  nextCursor: number;
  keystonesFound: number;
  reshuffled: boolean;
} {
  let workingDeck = currentDeck;
  let cursor = currentCursor;
  let keystonesFound = 0;
  let reshuffled = false;
  const drawn: WordBridgeCard[] = [];

  while (drawn.length < count) {
    if (cursor >= workingDeck.length) {
      workingDeck = buildWordBridgesDeck(pool);
      cursor = 0;
      reshuffled = true;
    }
    const entry = workingDeck[cursor];
    cursor += 1;
    if (entry.kind === 'keystone') {
      keystonesFound += 1;
    } else {
      drawn.push(entry.card);
    }
  }

  return { cards: drawn, nextDeck: workingDeck, nextCursor: cursor, keystonesFound, reshuffled };
}

const WordBridgesCompanion: React.FC<GameCompanionProps> = ({
  game,
  players,
  awardPoints,
  soundEnabled,
}) => {
  const gameSlug = game.id || 'word-bridges';
  const sync = useGameSync<WordBridgesPublicState>(gameSlug);
  const { addEntry } = useLeaderboard();

  const [playMode, setPlayMode] = useState<WordBridgesPlayMode>('teams');
  const [coopScore, setCoopScore] = useState<number>(0);
  const [coopTurns, setCoopTurns] = useState<number>(0);
  const [coopFirstAttemptMatches, setCoopFirstAttemptMatches] = useState<number>(0);
  const [coopMisses, setCoopMisses] = useState<number>(0);
  const [coopSavedToLeaderboard, setCoopSavedToLeaderboard] = useState<boolean>(false);

  const [initialSetup] = useState(() => {
    const targetSets = Math.min(
      WORD_BRIDGE_SETS.length,
      Math.max(3, players.length >= 5 ? players.length - 1 : players.length >= 2 ? 3 : 4)
    );
    const pickedSetIds = shuffleArray(WORD_BRIDGE_SETS)
      .slice(0, targetSets)
      .map((s) => s.id);
    const initialPool = ALL_WORD_BRIDGE_CARDS.filter((c) => pickedSetIds.includes(c.setId));
    const safePool = initialPool.length >= 18 ? initialPool : ALL_WORD_BRIDGE_CARDS;
    const built = buildWordBridgesDeck(safePool);
    const pulled = pullWordsFromDeck(built, 0, 14, safePool);
    return {
      pickedSetIds,
      deck: pulled.nextDeck,
      cursor: pulled.nextCursor,
      wordA: pulled.cards[0] ?? null,
      wordB: pulled.cards[1] ?? null,
      handA: pulled.cards.slice(2, 8),
      handB: pulled.cards.slice(8, 14),
    };
  });

  const [selectedSetIds, setSelectedSetIds] = useState<string[]>(initialSetup.pickedSetIds);

  const filteredPool = useMemo(() => {
    const active = ALL_WORD_BRIDGE_CARDS.filter((c) => selectedSetIds.includes(c.setId));
    return active.length >= 18 ? active : ALL_WORD_BRIDGE_CARDS;
  }, [selectedSetIds]);

  const [deck, setDeck] = useState<DeckEntry[]>(initialSetup.deck);
  const [deckIndex, setDeckIndex] = useState<number>(initialSetup.cursor);
  const [tokenPiles, setTokenPiles] = useState<Record<AttemptNumber, number[]>>(
    createInitialTokenPiles
  );

  const [dealMode, setDealMode] = useState<DealMode>('pair');
  const [handA, setHandA] = useState<WordBridgeCard[]>(initialSetup.handA);
  const [handB, setHandB] = useState<WordBridgeCard[]>(initialSetup.handB);
  const [wordA, setWordA] = useState<WordBridgeCard | null>(initialSetup.wordA);
  const [wordB, setWordB] = useState<WordBridgeCard | null>(initialSetup.wordB);

  const [partnerAId, setPartnerAId] = useState<string>(() => players[0]?.id ?? '');
  const [partnerBId, setPartnerBId] = useState<string>(() => players[1]?.id ?? '');

  const [round, setRound] = useState(1);
  const [attempt, setAttempt] = useState<AttemptNumber>(1);
  const [attempt2Words, setAttempt2Words] = useState<[string, string]>(['', '']);
  const [attempt3Words, setAttempt3Words] = useState<[string, string]>(['', '']);
  const [roundOutcome, setRoundOutcome] = useState<BridgeRoundOutcome | null>(null);
  const [history, setHistory] = useState<RoundHistoryItem[]>([]);

  const [countdownStep, setCountdownStep] = useState<number | 'REVEAL' | null>(null);
  const [countdownEndAtMs, setCountdownEndAtMs] = useState<number | null>(null);
  const countdownTimerRef = useRef<number | null>(null);
  const lastGuestCountdownPhaseRef = useRef<number | 'REVEAL' | null>(null);

  const [keystonesDrawn, setKeystonesDrawn] = useState(0);
  const [keystoneAlert, setKeystoneAlert] = useState(false);

  const [boostUsed, setBoostUsed] = useState<Record<string, boolean>>({});
  const [boostAwardNotice, setBoostAwardNotice] = useState<string | null>(null);

  useEffect(() => {
    if (players.length > 0 && !players.some((p) => p.id === partnerAId)) {
      setPartnerAId(players[0].id);
    }
    if (players.length > 1 && !players.some((p) => p.id === partnerBId)) {
      setPartnerBId(players[1].id);
    }
  }, [players, partnerAId, partnerBId]);

  useEffect(() => {
    return () => {
      if (countdownTimerRef.current !== null) {
        window.clearTimeout(countdownTimerRef.current);
      }
    };
  }, []);

  const stopCountdown = useCallback(() => {
    if (countdownTimerRef.current !== null) {
      window.clearTimeout(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }
    setCountdownStep(null);
    setCountdownEndAtMs(null);
  }, []);

  const startCountdown = useCallback(() => {
    stopCountdown();
    const endAt = Date.now() + 2550;
    setCountdownEndAtMs(endAt);
    setCountdownStep(3);
    playTick(false, soundEnabled);

    countdownTimerRef.current = window.setTimeout(() => {
      setCountdownStep(2);
      playTick(false, soundEnabled);

      countdownTimerRef.current = window.setTimeout(() => {
        setCountdownStep(1);
        playTick(true, soundEnabled);

        countdownTimerRef.current = window.setTimeout(() => {
          setCountdownStep('REVEAL');
          setCountdownEndAtMs(null);
          playChime(soundEnabled);

          countdownTimerRef.current = window.setTimeout(() => {
            setCountdownStep(null);
          }, 2200);
        }, 850);
      }, 850);
    }, 850);
  }, [soundEnabled, stopCountdown]);

  useEffect(() => {
    if (!sync.isHost) return;
    sync.onAction((_from, type) => {
      if (type === 'trigger-countdown') {
        startCountdown();
      }
    });
  }, [sync, startCountdown]);

  useEffect(() => {
    if (!sync.isGuest) return;
    const phase = sync.publicState?.countdownPhase ?? null;
    if (phase !== lastGuestCountdownPhaseRef.current) {
      lastGuestCountdownPhaseRef.current = phase;
      if (phase === 3 || phase === 2) playTick(false, soundEnabled);
      else if (phase === 1) playTick(true, soundEnabled);
      else if (phase === 'REVEAL') playChime(soundEnabled);
    }
  }, [sync.isGuest, sync.publicState?.countdownPhase, soundEnabled]);

  const partnerAName = useMemo(
    () => players.find((p) => p.id === partnerAId)?.name ?? 'Partner A',
    [players, partnerAId]
  );
  const partnerBName = useMemo(
    () => players.find((p) => p.id === partnerBId)?.name ?? 'Partner B',
    [players, partnerBId]
  );

  useEffect(() => {
    if (!sync.isLiveRoom || !sync.isHost) return;
    sync.publishState({
      playMode,
      round,
      wordA,
      wordB,
      partnerAName,
      partnerBName,
      attempt,
      attempt2Words,
      attempt3Words,
      roundOutcome,
      keystonesDrawn,
      countdownPhase: countdownStep,
      countdownEndAtMs,
      countdownSyncedAtMs: countdownEndAtMs ? Date.now() : null,
      history,
      coopScore,
      coopTurns,
      coopFirstAttemptMatches,
      coopMisses,
    });
  }, [
    sync.isLiveRoom,
    sync.isHost,
    sync.publishState,
    playMode,
    round,
    wordA,
    wordB,
    partnerAName,
    partnerBName,
    attempt,
    attempt2Words,
    attempt3Words,
    roundOutcome,
    keystonesDrawn,
    countdownStep,
    countdownEndAtMs,
    history,
    coopScore,
    coopTurns,
    coopFirstAttemptMatches,
    coopMisses,
  ]);

  const drawFromDeck = (count: number): WordBridgeCard[] => {
    const result = pullWordsFromDeck(deck, deckIndex, count, filteredPool);
    setDeck(result.nextDeck);
    setDeckIndex(result.nextCursor);

    if (result.keystonesFound > 0) {
      const nextKeystones = Math.min(3, keystonesDrawn + result.keystonesFound);
      setKeystonesDrawn(nextKeystones);
      if (nextKeystones >= 3) playBuzzer(soundEnabled);
      else playChime(soundEnabled);
      setKeystoneAlert(true);
    }

    return result.cards;
  };

  const resetAttemptState = () => {
    setAttempt(1);
    setAttempt2Words(['', '']);
    setAttempt3Words(['', '']);
    setRoundOutcome(null);
    setKeystoneAlert(false);
    stopCountdown();
  };

  const dealNewPair = () => {
    const [a, b] = drawFromDeck(2);
    setWordA(a);
    setWordB(b);
    setRound((r) => r + 1);
    resetAttemptState();
    playClick(soundEnabled);
  };

  const swapSingleWord = (side: 'A' | 'B') => {
    const [fresh] = drawFromDeck(1);
    if (side === 'A') setWordA(fresh);
    else setWordB(fresh);
    playClick(soundEnabled);
  };

  const dealFreshHands = (target: 'both' | 'A' | 'B' = 'both') => {
    if (target === 'both') {
      const drawn = drawFromDeck(12);
      setHandA(drawn.slice(0, 6));
      setHandB(drawn.slice(6, 12));
      setWordA(null);
      setWordB(null);
      resetAttemptState();
    } else if (target === 'A') {
      setHandA(drawFromDeck(6));
    } else {
      setHandB(drawFromDeck(6));
    }
    playChime(soundEnabled);
  };

  const pickCardFromHand = (side: 'A' | 'B', card: WordBridgeCard) => {
    const [replacement] = drawFromDeck(1);
    if (side === 'A') {
      setWordA(card);
      setHandA((prev) => prev.map((c) => (c.word === card.word ? replacement : c)));
    } else {
      setWordB(card);
      setHandB((prev) => prev.map((c) => (c.word === card.word ? replacement : c)));
    }
    playClick(soundEnabled);
  };

  const reshuffleFilteredDeck = (nextSetIds?: string[]) => {
    const ids = nextSetIds ?? selectedSetIds;
    const pool = ALL_WORD_BRIDGE_CARDS.filter((c) => ids.includes(c.setId));
    const safePool = pool.length >= 18 ? pool : ALL_WORD_BRIDGE_CARDS;
    const built = buildWordBridgesDeck(safePool);
    const pulled = pullWordsFromDeck(built, 0, 14, safePool);
    setDeck(pulled.nextDeck);
    setDeckIndex(pulled.nextCursor);
    setWordA(pulled.cards[0] ?? null);
    setWordB(pulled.cards[1] ?? null);
    setHandA(pulled.cards.slice(2, 8));
    setHandB(pulled.cards.slice(8, 14));
    setKeystonesDrawn(0);
    setTokenPiles(createInitialTokenPiles());
    setBoostUsed({});
    setBoostAwardNotice(null);
    resetAttemptState();
    playChime(soundEnabled);
  };

  const applyOfficialSetCount = () => {
    const targetSets = Math.min(
      WORD_BRIDGE_SETS.length,
      Math.max(3, players.length >= 5 ? players.length - 1 : 3)
    );
    const pickedIds = shuffleArray(WORD_BRIDGE_SETS)
      .slice(0, targetSets)
      .map((s) => s.id);
    setSelectedSetIds(pickedIds);
    reshuffleFilteredDeck(pickedIds);
  };

  const toggleSetId = (setId: string) => {
    setSelectedSetIds((prev) => {
      const exists = prev.includes(setId);
      if (exists && prev.length <= 1) return prev;
      return exists ? prev.filter((id) => id !== setId) : [...prev, setId];
    });
  };

  const getActivePartnerNames = () => {
    const pA = players.find((p) => p.id === partnerAId);
    const pB = players.find((p) => p.id === partnerBId);
    if (pA && pB && pA.id !== pB.id) return `${pA.name} & ${pB.name}`;
    if (pA) return pA.name;
    return 'Active Pair';
  };

  const drawBridgeMatchToken = (tier: AttemptNumber): number => {
    const currentPile = tokenPiles[tier];
    const working =
      currentPile.length > 0
        ? currentPile
        : createTokenPile(tier === 1 ? 5 : tier === 2 ? 3 : 1, tier === 1 ? 6 : tier === 2 ? 4 : 2);
    const [drawnValue, ...rest] = working;
    setTokenPiles((prev) => ({ ...prev, [tier]: rest }));
    return drawnValue;
  };

  const handleBridgeMatchSuccess = () => {
    const pts = drawBridgeMatchToken(attempt);
    const partnerLabel = getActivePartnerNames();

    if (playMode === 'coop') {
      setCoopScore((s) => s + pts);
      setCoopTurns((t) => t + 1);
      if (attempt === 1) setCoopFirstAttemptMatches((c) => c + 1);
      setRoundOutcome({
        status: 'match',
        points: pts,
        attempt,
        message: `Match on Try ${attempt}! +${pts} pts to Shared Bridge.`,
      });
    } else {
      const pA = players.find((p) => p.id === partnerAId);
      const pB = players.find((p) => p.id === partnerBId);
      if (pA) awardPoints(pA.id, pts, `Word Bridges R${round} (Attempt ${attempt})`);
      if (pB && pB.id !== pA?.id) awardPoints(pB.id, pts, `Word Bridges R${round} (Attempt ${attempt})`);
      setRoundOutcome({
        status: 'match',
        points: pts,
        attempt,
        message: `Match on Try ${attempt}! +${pts} pts${pA || pB ? ` (${partnerLabel})` : ''}.`,
      });
    }

    setHistory((prev) => [
      {
        round,
        wordA: wordA?.word ?? '—',
        wordB: wordB?.word ?? '—',
        attempt,
        points: pts,
        partners: partnerLabel,
      },
      ...prev.slice(0, 9),
    ]);

    playChime(soundEnabled);
  };

  const handleAttemptMiss = () => {
    if (attempt < 3) {
      setAttempt((a) => (a + 1) as AttemptNumber);
      playClick(soundEnabled);
    } else {
      const partnerLabel = getActivePartnerNames();
      if (playMode === 'coop') {
        setCoopTurns((t) => t + 1);
        setCoopMisses((m) => m + 1);
      }
      setRoundOutcome({
        status: 'miss',
        points: 0,
        attempt: 'miss',
        message: 'Missed the bridge (0 pts) — rotate clockwise for the next pair.',
      });
      setHistory((prev) => [
        {
          round,
          wordA: wordA?.word ?? '—',
          wordB: wordB?.word ?? '—',
          attempt: 'miss',
          points: 0,
          partners: partnerLabel,
        },
        ...prev.slice(0, 9),
      ]);
      playBuzzer(soundEnabled);
    }
  };

  const resetCoopBridge = () => {
    setCoopScore(0);
    setCoopTurns(0);
    setCoopFirstAttemptMatches(0);
    setCoopMisses(0);
    setCoopSavedToLeaderboard(false);
    setRound(1);
    setHistory([]);
    reshuffleFilteredDeck();
  };

  const handleSaveCoopToLeaderboard = () => {
    if (coopSavedToLeaderboard) return;
    const avg = coopTurns > 0 ? coopScore / coopTurns : 0;
    const rank = getWordBridgesCoopRank(avg, coopTurns);
    const roster =
      players.length > 0
        ? players.map((p) => ({ name: p.name, score: coopScore, isWinner: true }))
        : [{ name: 'Shared Bridge Team', score: coopScore, isWinner: true }];
    addEntry({
      gameId: gameSlug,
      date: new Date().toISOString().slice(0, 10),
      players: roster,
      teamOrGroupScore: coopScore,
      details: {
        mode: 'Co-op: Shared Bridge',
        turns: coopTurns,
        avgPerTurn: Number(avg.toFixed(2)),
        firstAttemptMatches: coopFirstAttemptMatches,
        misses: coopMisses,
        rank: rank.title,
      },
      comment: `Co-op Shared Bridge: ${coopScore} pts across ${coopTurns} turns (${avg.toFixed(1)} avg/turn) — ${rank.title}!`,
    });
    setCoopSavedToLeaderboard(true);
    playChime(soundEnabled);
  };

  const rotateActivePair = () => {
    if (players.length < 2) return;
    const idxA = players.findIndex((p) => p.id === partnerAId);
    const nextA = (idxA + 1) % players.length;
    const nextB = (nextA + 1) % players.length;
    setPartnerAId(players[nextA].id);
    setPartnerBId(players[nextB].id);
    playClick(soundEnabled);
  };

  const unusedBoostCount = WORD_BRIDGE_BOOSTS.filter((c) => !boostUsed[c.id]).length;
  const awardUnusedBoostBonus = () => {
    const bonusPts = unusedBoostCount * 2;
    if (bonusPts <= 0) return;
    if (playMode === 'coop') {
      setCoopScore((s) => s + bonusPts);
      setBoostAwardNotice(`+${bonusPts} pts added to Shared Bridge!`);
      playChime(soundEnabled);
      return;
    }
    const pA = players.find((p) => p.id === partnerAId);
    const pB = players.find((p) => p.id === partnerBId);
    if (pA) awardPoints(pA.id, bonusPts, `Word Bridges Unused Blueprint Boosts (+${bonusPts})`);
    if (pB && pB.id !== pA?.id) {
      awardPoints(pB.id, bonusPts, `Word Bridges Unused Blueprint Boosts (+${bonusPts})`);
    }
    setBoostAwardNotice(`+${bonusPts} pts awarded to ${getActivePartnerNames()}!`);
    playChime(soundEnabled);
  };

  // ============================================================================
  // GUEST LIVE VIEW
  // ============================================================================
  if (sync.isGuest) {
    const pub = sync.publicState;
    if (!pub) {
      return (
        <StageCard>
          <div className="py-5 text-center space-y-2">
            <Radio className="w-7 h-7 text-[#6D28D9] mx-auto animate-pulse" />
            <h3 className="font-display text-xl font-bold text-[#1F2430]">
              Room {sync.roomCode}
            </h3>
            <p className="text-xs text-[#525B6E]">Waiting for Host to deal Word Bridges…</p>
          </div>
        </StageCard>
      );
    }

    const pubPlayMode: WordBridgesPlayMode = pub.playMode ?? 'teams';
    const pubCoopScore = pub.coopScore ?? 0;
    const pubCoopTurns = pub.coopTurns ?? 0;
    const pubCoopAvg = pubCoopTurns > 0 ? pubCoopScore / pubCoopTurns : 0;
    const pubCoopRank = getWordBridgesCoopRank(pubCoopAvg, pubCoopTurns);

    return (
      <div className="space-y-3">
        <CompactScoreStrip
          left={`Rd ${pub.round} · Try ${pub.attempt}/3 (${ATTEMPT_RANGE_LABEL[pub.attempt]})`}
          items={
            pubPlayMode === 'coop'
              ? [
                  { label: 'Score', value: pubCoopScore, tone: 'plum' },
                  { label: 'Avg', value: pubCoopAvg.toFixed(1), tone: 'emerald' },
                ]
              : [{ label: 'Pair', value: `${pub.partnerAName} & ${pub.partnerBName}`, tone: 'plum' }]
          }
          right={
            <span className="text-xs font-extrabold text-[#92400E] tabular-nums">
              Keystones {pub.keystonesDrawn}/3
            </span>
          }
        />

        {pub.keystonesDrawn >= 3 && pubPlayMode === 'coop' && (
          <RoundEndCard
            eyebrow={`Bridge Complete · ${pubCoopScore} Pts`}
            title={pubCoopRank.title}
            detail={pubCoopRank.subtitle}
            tone="plum"
            hideHallOfFame
            waitingMessage="Waiting for Host to start a new Co-op Bridge…"
          />
        )}

        <StageCard
          accentColor="#6D28D9"
          padding="compact"
          hint="Both partners write 1 connecting word on their whiteboards — 3 Keystones end the game."
          headerAction={
            <ShowTableButton
              title={`Word Bridges · Try ${pub.attempt}/3`}
              subtitle={`${pub.partnerAName} & ${pub.partnerBName}`}
              accentColor="#6D28D9"
            >
              <div className="bg-white rounded-3xl border border-[#E5DFD3] shadow-md p-5 sm:p-8 space-y-5">
                <div className="text-center">
                  <p className="text-xs font-extrabold uppercase tracking-wider text-[#6D28D9]">
                    Round {pub.round} · Try {pub.attempt}/3 ({ATTEMPT_RANGE_LABEL[pub.attempt]})
                  </p>
                  <p className="text-xs text-[#525B6E] mt-0.5">
                    Write 1 connecting word on your whiteboards!
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="whiteboard-frame rounded-2xl p-6 text-center">
                    <div className="text-xs font-extrabold uppercase tracking-wider text-[#5B21B6]">
                      {pub.partnerAName}
                    </div>
                    <div className="py-5 font-display text-4xl sm:text-5xl font-extrabold text-[#1F2430] leading-tight break-words">
                      {pub.wordA ? pub.wordA.word : '—'}
                    </div>
                  </div>
                  <div className="whiteboard-frame rounded-2xl p-6 text-center">
                    <div className="text-xs font-extrabold uppercase tracking-wider text-[#1E40AF]">
                      {pub.partnerBName}
                    </div>
                    <div className="py-5 font-display text-4xl sm:text-5xl font-extrabold text-[#1F2430] leading-tight break-words">
                      {pub.wordB ? pub.wordB.word : '—'}
                    </div>
                  </div>
                </div>
              </div>
            </ShowTableButton>
          }
        >
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2.5">
              <div className="whiteboard-frame rounded-xl p-3 sm:p-4 text-center">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#5B21B6] truncate">
                  {pub.partnerAName}
                </div>
                <div
                  className={`py-4 font-display font-extrabold text-[#1F2430] leading-tight break-words ${
                    (pub.wordA?.word.length ?? 0) >= 10
                      ? 'text-lg sm:text-2xl'
                      : 'text-xl sm:text-3xl'
                  }`}
                >
                  {pub.wordA ? pub.wordA.word : '—'}
                </div>
              </div>
              <div className="whiteboard-frame rounded-xl p-3 sm:p-4 text-center">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#1E40AF] truncate">
                  {pub.partnerBName}
                </div>
                <div
                  className={`py-4 font-display font-extrabold text-[#1F2430] leading-tight break-words ${
                    (pub.wordB?.word.length ?? 0) >= 10
                      ? 'text-lg sm:text-2xl'
                      : 'text-xl sm:text-3xl'
                  }`}
                >
                  {pub.wordB ? pub.wordB.word : '—'}
                </div>
              </div>
            </div>

            <PrimaryButton
              fullWidth
              size="lg"
              tone={pub.countdownPhase === 'REVEAL' ? 'emerald' : pub.countdownPhase !== null ? 'plum' : 'cobalt'}
              disabled={pub.countdownPhase !== null}
              onClick={() => sync.sendAction('trigger-countdown')}
              icon={<Volume2 className="w-5 h-5" />}
            >
              {pub.countdownPhase === 'REVEAL'
                ? 'REVEAL NOW!'
                : pub.countdownPhase !== null
                  ? `${pub.countdownPhase}…`
                  : '3 · 2 · 1 Reveal!'}
            </PrimaryButton>

            {pub.roundOutcome && (
              <div
                className={`rounded-xl border-2 px-3.5 py-2.5 text-xs font-bold text-center ${
                  pub.roundOutcome.status === 'match'
                    ? 'bg-[#ECFDF5] border-[#047857] text-[#065F46]'
                    : 'bg-[#FFF1F2] border-[#BE123C] text-[#9F1239]'
                }`}
              >
                {pub.roundOutcome.message}
              </div>
            )}
          </div>
        </StageCard>
      </div>
    );
  }

  // ============================================================================
  // SOLO & HOST INSTANT-START 2-WORD STAGE
  // ============================================================================
  const officialRecommendedSets = Math.min(
    WORD_BRIDGE_SETS.length,
    Math.max(3, players.length >= 5 ? players.length - 1 : 3)
  );
  const coopAvgPerTurn = coopTurns > 0 ? coopScore / coopTurns : 0;
  const coopRank = getWordBridgesCoopRank(coopAvgPerTurn, coopTurns);

  return (
    <div className="space-y-3">
      {/* Compact 1-Line Header Strip */}
      <CompactScoreStrip
        left={`Rd ${round} · Try ${attempt}/3 (${ATTEMPT_RANGE_LABEL[attempt]})`}
        items={
          playMode === 'coop'
            ? [
                { label: 'Score', value: coopScore, tone: 'plum' },
                { label: 'Avg', value: coopAvgPerTurn.toFixed(1), tone: 'emerald' },
              ]
            : [{ label: 'Pair', value: getActivePartnerNames(), tone: 'plum' }]
        }
        right={
          <span className="text-xs font-extrabold text-[#92400E] tabular-nums">
            Keystones {keystonesDrawn}/3
          </span>
        }
      />

      {/* Co-op Bridge Complete Banner (3rd Keystone) */}
      {playMode === 'coop' && keystonesDrawn >= 3 && (
        <RoundEndCard
          hideHallOfFame
          eyebrow={`3rd Keystone · ${coopScore} Pts (${coopAvgPerTurn.toFixed(1)}/turn)`}
          title={coopRank.title}
          detail={coopRank.subtitle}
          tone="plum"
          icon={<Trophy className="w-5 h-5" />}
          primaryAction={{
            label: 'New Co-op Bridge',
            onClick: resetCoopBridge,
            icon: <RotateCcw className="w-4 h-4" />,
            tone: 'plum',
          }}
          secondaryAction={{
            label: coopSavedToLeaderboard ? 'Saved ✓' : 'Save Score',
            onClick: handleSaveCoopToLeaderboard,
            icon: <BookmarkCheck className="w-4 h-4" />,
            disabled: coopSavedToLeaderboard,
          }}
        />
      )}

      {/* Golden Keystone Alert */}
      {((playMode === 'teams' && keystonesDrawn >= 3) || (keystoneAlert && keystonesDrawn < 3)) && (
        <div
          className={`rounded-xl border-2 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs font-bold ${
            keystonesDrawn >= 3
              ? 'bg-[#FFFBEB] border-[#B45309] text-[#92400E]'
              : 'bg-[#F5F3FF] border-[#7C3AED] text-[#5B21B6]'
          }`}
        >
          <span>
            {keystonesDrawn >= 3
              ? '🏛️ All 3 Keystones placed! Final round for equal turns.'
              : `✨ Keystone ${keystonesDrawn}/3 drawn — replacement word dealt!`}
          </span>
          <button
            type="button"
            onClick={() => setKeystoneAlert(false)}
            className="px-2 py-0.5 rounded-lg bg-white text-[#1F2430] border border-[#D3C9B8]"
          >
            OK
          </button>
        </div>
      )}

      {/* HERO INSTANT-START 2-WORD STAGE */}
      <StageCard
        accentColor="#6D28D9"
        padding="compact"
        hint="Both partners write 1 connecting word on their whiteboards — 3 Keystones end the game."
        headerAction={
          <ShowTableButton
            title={`Word Bridges · Try ${attempt}/3`}
            subtitle={`${partnerAName} & ${partnerBName}`}
            accentColor="#6D28D9"
          >
            <div className="bg-white rounded-3xl border border-[#E5DFD3] shadow-md p-5 sm:p-8 space-y-5">
              <div className="text-center">
                <p className="text-xs font-extrabold uppercase tracking-wider text-[#6D28D9]">
                  Round {round} · Try {attempt}/3 ({ATTEMPT_RANGE_LABEL[attempt]})
                </p>
                <p className="text-xs text-[#525B6E] mt-0.5">
                  Write 1 connecting word on your whiteboards!
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="whiteboard-frame rounded-2xl p-6 text-center">
                  <div className="text-xs font-extrabold uppercase tracking-wider text-[#5B21B6]">
                    {partnerAName}
                  </div>
                  <div className="py-5 font-display text-4xl sm:text-5xl font-extrabold text-[#1F2430] leading-tight break-words">
                    {wordA ? wordA.word : 'Pick Hand'}
                  </div>
                  {wordA && (
                    <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#F5F3FF] text-[#5B21B6] border border-[#DDD6FE]">
                      {wordA.setName}
                    </span>
                  )}
                </div>
                <div className="whiteboard-frame rounded-2xl p-6 text-center">
                  <div className="text-xs font-extrabold uppercase tracking-wider text-[#1E40AF]">
                    {partnerBName}
                  </div>
                  <div className="py-5 font-display text-4xl sm:text-5xl font-extrabold text-[#1F2430] leading-tight break-words">
                    {wordB ? wordB.word : 'Pick Hand'}
                  </div>
                  {wordB && (
                    <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#EFF6FF] text-[#1E40AF] border border-[#BFDBFE]">
                      {wordB.setName}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </ShowTableButton>
        }
      >
        <div className="space-y-3">
          {/* Two Giant Word Tiles with Accessible 32px+ Corner Swap Buttons */}
          <div className="grid grid-cols-2 gap-2.5 items-stretch">
            <div className="whiteboard-frame rounded-xl p-3 sm:p-4 flex flex-col justify-between text-center relative">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#5B21B6] truncate">
                  {partnerAName}
                </span>
                <button
                  type="button"
                  onClick={() => swapSingleWord('A')}
                  className="min-w-[32px] min-h-[32px] inline-flex items-center justify-center rounded-lg bg-[#FAF7F2] text-[#525B6E] border border-[#E5DFD3] hover:bg-[#F5EFE6] hover:text-[#1F2430] shrink-0"
                  aria-label="Swap left word"
                  title="Swap word"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
              </div>
              <div
                className={`py-4 sm:py-5 font-display font-extrabold text-[#1F2430] tracking-tight leading-tight break-words ${
                  (wordA?.word.length ?? 0) >= 10
                    ? 'text-lg sm:text-2xl'
                    : 'text-xl sm:text-3xl'
                }`}
              >
                {wordA ? wordA.word : 'Pick Hand'}
              </div>
              {wordA && (
                <span className="self-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#F5F3FF] text-[#5B21B6] border border-[#DDD6FE] truncate max-w-full">
                  {wordA.setName}
                </span>
              )}
            </div>

            <div className="whiteboard-frame rounded-xl p-3 sm:p-4 flex flex-col justify-between text-center relative">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#1E40AF] truncate">
                  {partnerBName}
                </span>
                <button
                  type="button"
                  onClick={() => swapSingleWord('B')}
                  className="min-w-[32px] min-h-[32px] inline-flex items-center justify-center rounded-lg bg-[#FAF7F2] text-[#525B6E] border border-[#E5DFD3] hover:bg-[#F5EFE6] hover:text-[#1F2430] shrink-0"
                  aria-label="Swap right word"
                  title="Swap word"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
              </div>
              <div
                className={`py-4 sm:py-5 font-display font-extrabold text-[#1F2430] tracking-tight leading-tight break-words ${
                  (wordB?.word.length ?? 0) >= 10
                    ? 'text-lg sm:text-2xl'
                    : 'text-xl sm:text-3xl'
                }`}
              >
                {wordB ? wordB.word : 'Pick Hand'}
              </div>
              {wordB && (
                <span className="self-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#EFF6FF] text-[#1E40AF] border border-[#BFDBFE] truncate max-w-full">
                  {wordB.setName}
                </span>
              )}
            </div>
          </div>

          {/* Optional 6-Card Hands Picker (Only when 6-Card Hands mode is selected) */}
          {dealMode === 'hands' && (
            <div className="pt-2 border-t border-[#E5DFD3] space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E]">
                  6-Card Hands
                </span>
                <SecondaryButton size="sm" onClick={() => dealFreshHands('both')} icon={<RotateCcw className="w-3 h-3" />}>
                  Redeal
                </SecondaryButton>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] p-2">
                  <div className="grid grid-cols-2 gap-1">
                    {handA.map((c, idx) => (
                      <button
                        key={`${c.word}-${idx}`}
                        type="button"
                        onClick={() => pickCardFromHand('A', c)}
                        className="px-2 py-1.5 rounded-lg text-xs font-bold bg-white text-[#1F2430] border border-[#D3C9B8] hover:border-[#7C3AED] truncate"
                      >
                        {c.word}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] p-2">
                  <div className="grid grid-cols-2 gap-1">
                    {handB.map((c, idx) => (
                      <button
                        key={`${c.word}-${idx}`}
                        type="button"
                        onClick={() => pickCardFromHand('B', c)}
                        className="px-2 py-1.5 rounded-lg text-xs font-bold bg-white text-[#1F2430] border border-[#D3C9B8] hover:border-[#2563EB] truncate"
                      >
                        {c.word}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Optional Attempt 2 & 3 Bridge Word Jot Inputs (Crisp White Inputs) */}
          {attempt >= 2 && !roundOutcome && (
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={attempt === 2 ? attempt2Words[0] : attempt3Words[0]}
                onChange={(e) => {
                  const val = e.target.value;
                  if (attempt === 2) setAttempt2Words([val, attempt2Words[1]]);
                  else setAttempt3Words([val, attempt3Words[1]]);
                }}
                placeholder="Left prev word…"
                aria-label="Left partner previous word"
                className="w-full px-2.5 py-1.5 rounded-lg border border-[#D3C9B8] bg-white text-[#1F2430] text-xs font-semibold"
              />
              <input
                type="text"
                value={attempt === 2 ? attempt2Words[1] : attempt3Words[1]}
                onChange={(e) => {
                  const val = e.target.value;
                  if (attempt === 2) setAttempt2Words([attempt2Words[0], val]);
                  else setAttempt3Words([attempt3Words[0], val]);
                }}
                placeholder="Right prev word…"
                aria-label="Right partner previous word"
                className="w-full px-2.5 py-1.5 rounded-lg border border-[#D3C9B8] bg-white text-[#1F2430] text-xs font-semibold"
              />
            </div>
          )}

          {/* Primary CTA: 3-2-1 Countdown Reveal */}
          {!roundOutcome && (
            <PrimaryButton
              fullWidth
              size="lg"
              tone={countdownStep === 'REVEAL' ? 'emerald' : countdownStep !== null ? 'coral' : 'cobalt'}
              onClick={countdownStep !== null ? stopCountdown : startCountdown}
              icon={<Volume2 className="w-5 h-5" />}
            >
              {countdownStep === 'REVEAL'
                ? 'GO! REVEAL NOW!'
                : countdownStep !== null
                  ? `${countdownStep}… (Tap to Cancel)`
                  : '3 · 2 · 1 Reveal!'}
            </PrimaryButton>
          )}

          {/* Clean 2-Button Verdict Row OR Next Pair CTA */}
          {roundOutcome ? (
            <div className="space-y-2.5">
              <div
                className={`rounded-xl border-2 px-3.5 py-2.5 text-center text-xs sm:text-sm font-bold ${
                  roundOutcome.status === 'match'
                    ? 'bg-[#ECFDF5] border-[#047857] text-[#065F46]'
                    : 'bg-[#FFF1F2] border-[#BE123C] text-[#9F1239]'
                }`}
              >
                {roundOutcome.message}
              </div>
              <PrimaryButton
                fullWidth
                size="lg"
                tone="plum"
                onClick={() => {
                  rotateActivePair();
                  if (dealMode === 'hands') {
                    setWordA(null);
                    setWordB(null);
                    setRound((r) => r + 1);
                    resetAttemptState();
                    playClick(soundEnabled);
                  } else {
                    dealNewPair();
                  }
                }}
                icon={<RefreshCw className="w-4 h-4" />}
              >
                {dealMode === 'hands' ? 'Next Pair (Pick From Hands)' : 'Next Pair & Deal'}
              </PrimaryButton>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <PrimaryButton
                tone="emerald"
                onClick={handleBridgeMatchSuccess}
                icon={<CheckCircle2 className="w-4 h-4" />}
              >
                Bridge Match!
              </PrimaryButton>
              <PrimaryButton
                tone="coral"
                onClick={handleAttemptMiss}
                icon={<XCircle className="w-4 h-4" />}
              >
                {attempt < 3 ? `Missed → Try ${attempt + 1}` : 'No Match (0)'}
              </PrimaryButton>
            </div>
          )}
        </div>
      </StageCard>

      {/* DISCLOSURE 1: OPTIONS (Play Mode, Quick Pair vs Hands, Active Pair, 15 Sets, New Deck) */}
      <OptionsDisclosure
        label="Options"
        summary={[
          playMode === 'coop' ? 'Co-op' : 'Teams',
          dealMode === 'pair' ? 'Quick Pair' : '6-Card Hands',
          `${selectedSetIds.length} Sets`,
        ]}
      >
        <ChoicePills
          label="Play Mode"
          options={[
            { value: 'teams', label: 'Pairs / Teams' },
            { value: 'coop', label: 'Co-op Shared Bridge' },
          ]}
          value={playMode}
          onChange={(m) => {
            setPlayMode(m as WordBridgesPlayMode);
            playClick(soundEnabled);
          }}
          accentColor="#6D28D9"
          size="sm"
        />

        <ChoicePills
          label="Deal Mode"
          options={[
            { value: 'pair', label: 'Quick 2-Word' },
            { value: 'hands', label: '6-Card Hands' },
          ]}
          value={dealMode}
          onChange={(d) => {
            setDealMode(d as DealMode);
            playClick(soundEnabled);
          }}
          accentColor="#6D28D9"
          size="sm"
        />

        {players.length > 0 && (
          <div className="space-y-2 pt-2 border-t border-[#EDE7DC]">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E]">
                Active Bridge Pair
              </span>
              {players.length >= 2 && (
                <SecondaryButton size="sm" onClick={rotateActivePair}>
                  Rotate →
                </SecondaryButton>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={partnerAId}
                onChange={(e) => setPartnerAId(e.target.value)}
                aria-label="Left Partner"
                className="w-full px-2.5 py-1.5 rounded-lg border border-[#D3C9B8] bg-white text-[#1F2430] text-xs font-bold"
              >
                {players.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.score})
                  </option>
                ))}
              </select>
              <select
                value={partnerBId}
                onChange={(e) => setPartnerBId(e.target.value)}
                aria-label="Right Partner"
                className="w-full px-2.5 py-1.5 rounded-lg border border-[#D3C9B8] bg-white text-[#1F2430] text-xs font-bold"
              >
                {players.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.score})
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {/* 15 Thematic Word Sets */}
        <div className="space-y-2 pt-2 border-t border-[#EDE7DC]">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E]">
              Thematic Sets ({selectedSetIds.length}/15)
            </span>
            <div className="flex items-center gap-1.5">
              <SecondaryButton size="sm" variant="warm" onClick={applyOfficialSetCount}>
                Official ({officialRecommendedSets})
              </SecondaryButton>
              <SecondaryButton
                size="sm"
                onClick={() => setSelectedSetIds(WORD_BRIDGE_SETS.map((s) => s.id))}
              >
                All
              </SecondaryButton>
              <PrimaryButton size="sm" tone="plum" onClick={() => reshuffleFilteredDeck(selectedSetIds)}>
                Apply
              </PrimaryButton>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
            {WORD_BRIDGE_SETS.map((set) => {
              const active = selectedSetIds.includes(set.id);
              return (
                <button
                  key={set.id}
                  type="button"
                  onClick={() => toggleSetId(set.id)}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-left text-xs font-bold border transition ${
                    active
                      ? 'bg-[#F5F3FF] text-[#5B21B6] border-[#7C3AED]'
                      : 'bg-white text-[#525B6E] border-[#E5DFD3]'
                  }`}
                >
                  <span>{set.emoji}</span>
                  <span className="truncate">{set.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap gap-2 pt-1">
          <SecondaryButton size="sm" onClick={dealNewPair} icon={<RefreshCw className="w-3.5 h-3.5" />}>
            Deal Next Pair
          </SecondaryButton>
          <ConfirmButton
            label={playMode === 'coop' ? 'New Co-op Run' : 'New Deck'}
            confirmLabel="Confirm Reset?"
            onConfirm={() => (playMode === 'coop' ? resetCoopBridge() : reshuffleFilteredDeck())}
            icon={<Shuffle className="w-3.5 h-3.5" />}
          />
        </div>
      </OptionsDisclosure>

      {/* DISCLOSURE 2: KEYSTONES, BOOSTS & RECENT MATCHES */}
      <OptionsDisclosure
        label={`Keystones (${keystonesDrawn}/3) & Boosts`}
        summary={history.length > 0 ? `${history.length} Logged` : `${unusedBoostCount} Unused`}
        icon={<Zap className="w-4 h-4 text-[#B45309]" />}
      >
        {/* Golden Keystone Meter */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E]">
              Golden Keystones (3rd Triggers Final Round)
            </span>
            <SecondaryButton
              size="sm"
              onClick={() => {
                setKeystonesDrawn(0);
                setKeystoneAlert(false);
                playClick(soundEnabled);
              }}
            >
              Reset
            </SecondaryButton>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {[1, 2, 3].map((slot) => {
              const placed = keystonesDrawn >= slot;
              return (
                <button
                  key={slot}
                  type="button"
                  onClick={() => {
                    const next = keystonesDrawn === slot ? slot - 1 : slot;
                    setKeystonesDrawn(next);
                    if (next === 3) playBuzzer(soundEnabled);
                    else playClick(soundEnabled);
                  }}
                  className={`rounded-xl py-2.5 px-2 border-2 text-center transition ${
                    placed
                      ? slot === 3
                        ? 'bg-[#FFFBEB] border-[#B45309] text-[#92400E]'
                        : 'bg-[#F5F3FF] border-[#7C3AED] text-[#5B21B6]'
                      : 'bg-[#FAF7F2] border-dashed border-[#D3C9B8] text-[#525B6E]'
                  }`}
                >
                  <div className="text-xl leading-none">{placed ? (slot === 3 ? '🏛️' : '✨') : '⚪'}</div>
                  <div className="text-[10px] font-extrabold uppercase mt-1">
                    {slot === 3 ? 'Final!' : `Key ${slot}`}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Blueprint Boosts */}
        <div className="space-y-2 pt-2 border-t border-[#EDE7DC]">
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E]">
            Blueprint Boosts (+2 pts if unused)
          </div>
          <div className="space-y-1.5">
            {WORD_BRIDGE_BOOSTS.map((card) => {
              const used = !!boostUsed[card.id];
              const isCoopAssist = playMode === 'coop' && card.id === 'double-span';
              return (
                <div
                  key={card.id}
                  className={`rounded-xl p-2.5 border flex items-start justify-between gap-2 ${
                    used ? 'bg-[#FAF7F2] border-[#E5DFD3] opacity-75' : 'bg-white border-[#DDD6FE]'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-[#1F2430]">
                      {isCoopAssist ? 'Double Span — Co-op Assist' : card.name}
                    </p>
                    <p className="text-[11px] text-[#525B6E] mt-0.5 leading-snug">
                      {isCoopAssist
                        ? 'A 3rd player joins Attempt 1; matching either partner scores!'
                        : card.description}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const nextUsed = !boostUsed[card.id];
                      setBoostUsed((prev) => ({ ...prev, [card.id]: nextUsed }));
                      if (nextUsed && card.id === 'fresh-blueprint' && dealMode === 'hands') {
                        dealFreshHands('both');
                      } else {
                        playClick(soundEnabled);
                      }
                    }}
                    className={`shrink-0 px-2.5 py-1 rounded-lg text-[11px] font-bold border transition ${
                      used
                        ? 'bg-white text-[#525B6E] border-[#D3C9B8]'
                        : 'bg-[#6D28D9] text-white border-[#6D28D9]'
                    }`}
                  >
                    {used ? 'Used' : 'Use'}
                  </button>
                </div>
              );
            })}
          </div>

          {(playMode === 'coop' || players.length > 0) && unusedBoostCount > 0 && (
            <SecondaryButton
              fullWidth
              size="sm"
              variant="warm"
              onClick={awardUnusedBoostBonus}
              icon={<Award className="w-3.5 h-3.5 text-[#92400E]" />}
            >
              Award +{unusedBoostCount * 2} Unused Boost Pts
            </SecondaryButton>
          )}
          {boostAwardNotice && (
            <p className="text-xs font-bold text-[#065F46] bg-[#ECFDF5] border border-[#A7F3D0] rounded-lg px-2.5 py-1.5">
              {boostAwardNotice}
            </p>
          )}
        </div>

        {/* Recent Matches Log */}
        {history.length > 0 && (
          <div className="space-y-1.5 pt-2 border-t border-[#EDE7DC]">
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E]">
              Recent Matches
            </div>
            <div className="space-y-1 max-h-40 overflow-y-auto">
              {history.map((item, idx) => (
                <div
                  key={`${item.round}-${idx}`}
                  className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#FAF7F2] border border-[#EDE7DC] text-xs"
                >
                  <span className="font-bold text-[#1F2430] truncate">
                    {item.wordA} + {item.wordB}
                  </span>
                  <span
                    className={`shrink-0 font-extrabold px-2 py-0.5 rounded-full ${
                      item.points > 0
                        ? 'bg-[#ECFDF5] text-[#065F46]'
                        : 'bg-[#FFF1F2] text-[#9F1239]'
                    }`}
                  >
                    {item.points > 0 ? `+${item.points}` : 'Miss'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </OptionsDisclosure>
    </div>
  );
};

export default WordBridgesCompanion;
