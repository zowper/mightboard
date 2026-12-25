import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Sparkles,
  Shuffle,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Trophy,
  Zap,
  Layers,
  Users,
  Volume2,
  RotateCcw,
  Radio,
  Award,
  BookmarkCheck,
} from 'lucide-react';
import type { GameCompanionProps } from '../../types/game';
import { useLeaderboard } from '../../context/LeaderboardContext';
import { useGameSync } from '../../hooks/useGameSync';
import {
  ALL_WORD_BRIDGE_CARDS,
  WORD_BRIDGE_BOOSTS,
  WORD_BRIDGE_SETS,
  type WordBridgeCard,
} from '../data/word-bridges';
import { getMarkerColor } from '../../utils/colors';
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
    return {
      title: 'Building Momentum',
      subtitle: 'Record your final bridge turns to calculate your engineering rank!',
    };
  }
  if (avgPtsPerTurn >= 4.5) {
    return {
      title: 'Master Engineers',
      subtitle: '4.5+ pts/turn average! Effortless telepathic spans on the first try!',
    };
  }
  if (avgPtsPerTurn >= 3.5) {
    return {
      title: 'Golden Architects',
      subtitle: '3.5–4.4 pts/turn average! Graceful, sturdy bridges across every pair!',
    };
  }
  if (avgPtsPerTurn >= 2.5) {
    return {
      title: 'Solid Span',
      subtitle: '2.5–3.4 pts/turn average! Reliable connections and clutch recoveries!',
    };
  }
  return {
    title: 'Building Momentum',
    subtitle: 'Great blueprint practice — sharpen those first-attempt instincts next run!',
  };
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

/**
 * Official setup: shuffle word cards together, split into thirds,
 * shuffle 3 Golden Keystones into the bottom third, and stack top 2/3 above.
 */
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

  return {
    cards: drawn,
    nextDeck: workingDeck,
    nextCursor: cursor,
    keystonesFound,
    reshuffled,
  };
}

const WordBridgesCompanion: React.FC<GameCompanionProps> = ({
  game,
  players,
  awardPoints,
  openScorekeeper,
  soundEnabled,
}) => {
  const gameSlug = game.id || 'word-bridges';
  const sync = useGameSync<WordBridgesPublicState>(gameSlug);
  const { addEntry } = useLeaderboard();

  // Play Mode: Pairs / Teams (competitive) vs Co-op: Shared Bridge
  const [playMode, setPlayMode] = useState<WordBridgesPlayMode>('teams');
  const [coopScore, setCoopScore] = useState<number>(0);
  const [coopTurns, setCoopTurns] = useState<number>(0);
  const [coopFirstAttemptMatches, setCoopFirstAttemptMatches] = useState<number>(0);
  const [coopMisses, setCoopMisses] = useState<number>(0);
  const [coopSavedToLeaderboard, setCoopSavedToLeaderboard] = useState<boolean>(false);

  // Deck & Thematic Set Selection
  const [selectedSetIds, setSelectedSetIds] = useState<string[]>(() =>
    WORD_BRIDGE_SETS.map((s) => s.id)
  );
  const [showSetFilter, setShowSetFilter] = useState(false);

  const filteredPool = useMemo(() => {
    const active = ALL_WORD_BRIDGE_CARDS.filter((c) => selectedSetIds.includes(c.setId));
    return active.length >= 18 ? active : ALL_WORD_BRIDGE_CARDS;
  }, [selectedSetIds]);

  // Single clean initial deal (no double shuffle on mount)
  const [initialSetup] = useState(() => {
    const built = buildWordBridgesDeck(ALL_WORD_BRIDGE_CARDS);
    const pulled = pullWordsFromDeck(built, 0, 14, ALL_WORD_BRIDGE_CARDS);
    return {
      deck: pulled.nextDeck,
      cursor: pulled.nextCursor,
      wordA: pulled.cards[0] ?? null,
      wordB: pulled.cards[1] ?? null,
      handA: pulled.cards.slice(2, 8),
      handB: pulled.cards.slice(8, 14),
    };
  });

  const [deck, setDeck] = useState<DeckEntry[]>(initialSetup.deck);
  const [deckIndex, setDeckIndex] = useState<number>(initialSetup.cursor);

  // Official Shuffled 18-Token Bridge Match Piles (5–6 / 3–4 / 1–2 pts)
  const [tokenPiles, setTokenPiles] = useState<Record<AttemptNumber, number[]>>(
    createInitialTokenPiles
  );

  // Play Mode: Quick Pair (2 words) or 6-Card Hands (Partner A & Partner B)
  const [dealMode, setDealMode] = useState<DealMode>('pair');
  const [handA, setHandA] = useState<WordBridgeCard[]>(initialSetup.handA);
  const [handB, setHandB] = useState<WordBridgeCard[]>(initialSetup.handB);
  const [wordA, setWordA] = useState<WordBridgeCard | null>(initialSetup.wordA);
  const [wordB, setWordB] = useState<WordBridgeCard | null>(initialSetup.wordB);

  // Active Pair Selection (for instant awardPoints integration)
  const [partnerAId, setPartnerAId] = useState<string>(() => players[0]?.id ?? '');
  const [partnerBId, setPartnerBId] = useState<string>(() => players[1]?.id ?? '');

  // Attempt & Bridge Match Tracker
  const [round, setRound] = useState(1);
  const [attempt, setAttempt] = useState<AttemptNumber>(1);
  const [attempt2Words, setAttempt2Words] = useState<[string, string]>(['', '']);
  const [attempt3Words, setAttempt3Words] = useState<[string, string]>(['', '']);
  const [roundOutcome, setRoundOutcome] = useState<BridgeRoundOutcome | null>(null);
  const [history, setHistory] = useState<RoundHistoryItem[]>([]);

  // 3-2-1 Synchronized Countdown
  const [countdownStep, setCountdownStep] = useState<number | 'REVEAL' | null>(null);
  const [countdownEndAtMs, setCountdownEndAtMs] = useState<number | null>(null);
  const countdownTimerRef = useRef<number | null>(null);
  const lastGuestCountdownPhaseRef = useRef<number | 'REVEAL' | null>(null);

  // Golden Keystones Counter (0..3)
  const [keystonesDrawn, setKeystonesDrawn] = useState(0);
  const [keystoneAlert, setKeystoneAlert] = useState(false);

  // Blueprint Boost Toggles
  const [boostUsed, setBoostUsed] = useState<Record<string, boolean>>({});
  const [boostAwardNotice, setBoostAwardNotice] = useState<string | null>(null);

  // Sync player defaults if players roster updates
  useEffect(() => {
    if (players.length > 0 && !players.some((p) => p.id === partnerAId)) {
      setPartnerAId(players[0].id);
    }
    if (players.length > 1 && !players.some((p) => p.id === partnerBId)) {
      setPartnerBId(players[1].id);
    }
  }, [players, partnerAId, partnerBId]);

  // Cleanup countdown timer on unmount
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

  // Receive guest actions (any player triggering 3-2-1 countdown from their phone)
  useEffect(() => {
    if (!sync.isHost) return;
    sync.onAction((_from, type) => {
      if (type === 'trigger-countdown') {
        startCountdown();
      }
    });
  }, [sync, startCountdown]);

  // Guest audio cue when Host's 3-2-1 phase ticks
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
    () => players.find((p) => p.id === partnerAId)?.name ?? 'Left Partner',
    [players, partnerAId]
  );
  const partnerBName = useMemo(
    () => players.find((p) => p.id === partnerBId)?.name ?? 'Right Partner',
    [players, partnerBId]
  );

  // Host publishes live public table state whenever relevant state updates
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
    // Official rule: (players - 1) sets, minimum 3 sets for 2–4 players
    const targetSets = Math.min(
      WORD_BRIDGE_SETS.length,
      Math.max(3, players.length >= 5 ? players.length - 1 : 3)
    );
    const pickedIds = shuffleArray(WORD_BRIDGE_SETS)
      .slice(0, targetSets)
      .map((s) => s.id);
    setSelectedSetIds(pickedIds);
    reshuffleFilteredDeck(pickedIds);
    setShowSetFilter(false);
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
      if (attempt === 1) {
        setCoopFirstAttemptMatches((c) => c + 1);
      }
      setRoundOutcome({
        status: 'match',
        points: pts,
        attempt,
        message: `BRIDGE MATCH on Attempt ${attempt}! Added +${pts} pts to the Shared Group Bridge Score (${partnerLabel}).`,
      });
    } else {
      const pA = players.find((p) => p.id === partnerAId);
      const pB = players.find((p) => p.id === partnerBId);

      if (pA) awardPoints(pA.id, pts, `Word Bridges R${round} (Attempt ${attempt})`);
      if (pB && pB.id !== pA?.id)
        awardPoints(pB.id, pts, `Word Bridges R${round} (Attempt ${attempt})`);

      setRoundOutcome({
        status: 'match',
        points: pts,
        attempt,
        message: `BRIDGE MATCH on Attempt ${attempt}! Drew a +${pts}-pt token${
          pA || pB ? ` for ${partnerLabel}` : ''
        }.`,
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
        message:
          playMode === 'coop'
            ? 'Missed the bridge! 0 pts added — rotate clockwise for the next pair.'
            : 'Missed the bridge! 0 pts this round — rotate clockwise for the next pair.',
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
        ? players.map((p) => ({
            name: p.name,
            score: coopScore,
            isWinner: true,
          }))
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
      setBoostAwardNotice(
        `Added +${bonusPts} pts unused Blueprint Boost bonus to the Shared Group Bridge Score!`
      );
      playChime(soundEnabled);
      return;
    }
    const pA = players.find((p) => p.id === partnerAId);
    const pB = players.find((p) => p.id === partnerBId);
    if (pA) awardPoints(pA.id, bonusPts, `Word Bridges Unused Blueprint Boosts (+${bonusPts})`);
    if (pB && pB.id !== pA?.id) {
      awardPoints(pB.id, bonusPts, `Word Bridges Unused Blueprint Boosts (+${bonusPts})`);
    }
    setBoostAwardNotice(
      `Awarded +${bonusPts} pts unused Blueprint Boost bonus to ${getActivePartnerNames()}!`
    );
    playChime(soundEnabled);
  };

  // ============================================================================
  // GUEST LIVE VIEW (Simultaneous multi-phone spectator & active pair view)
  // ============================================================================
  if (sync.isGuest) {
    const pub = sync.publicState;
    if (!pub) {
      return (
        <div className="cardstock-card rounded-2xl p-8 text-center space-y-2">
          <Radio className="w-8 h-8 text-[#6D28D9] mx-auto animate-pulse" />
          <h3 className="font-display text-xl font-bold text-[#1F2430]">
            Connected to Room {sync.roomCode}
          </h3>
          <p className="text-sm text-[#525B6E]">
            Waiting for Host to deal the starting Word Bridges pair…
          </p>
        </div>
      );
    }

    const pubPlayMode: WordBridgesPlayMode = pub.playMode ?? 'teams';
    const pubCoopScore = pub.coopScore ?? 0;
    const pubCoopTurns = pub.coopTurns ?? 0;
    const pubCoopFirst = pub.coopFirstAttemptMatches ?? 0;
    const pubCoopMisses = pub.coopMisses ?? 0;
    const pubCoopAvg = pubCoopTurns > 0 ? pubCoopScore / pubCoopTurns : 0;
    const pubCoopRank = getWordBridgesCoopRank(pubCoopAvg, pubCoopTurns);

    return (
      <div className="space-y-5">
        {/* Live Header */}
        <div className="cardstock-card rounded-2xl p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#F5F3FF] text-[#5B21B6] border border-[#DDD6FE]">
                <Radio className="w-3.5 h-3.5" />
                Live Table • Round {pub.round}
              </span>
              {pubPlayMode === 'coop' && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#6D28D9] text-white">
                  Co-op: Shared Bridge
                </span>
              )}
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#FAF7F2] text-[#1F2430] border border-[#E5DFD3]">
                <Users className="w-3.5 h-3.5 text-[#6D28D9]" />
                Active Pair: {pub.partnerAName} &amp; {pub.partnerBName}
              </span>
            </div>
            <button
              type="button"
              onClick={openScorekeeper}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-white text-[#1F2430] border border-[#D3C9B8] hover:bg-[#F5EFE6]"
            >
              <Trophy className="w-3.5 h-3.5 text-[#B45309]" />
              Scoreboard
            </button>
          </div>

          {pubPlayMode === 'coop' && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center pt-2 border-t border-[#E5DFD3]">
              <div className="rounded-xl bg-[#F5F3FF] border border-[#DDD6FE] p-2.5">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#5B21B6]">
                  Group Bridge Score
                </div>
                <div className="font-display text-2xl sm:text-3xl font-extrabold text-[#1F2430] tabular-nums">
                  {pubCoopScore}
                </div>
              </div>
              <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] p-2.5">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E]">
                  Avg Pts / Turn
                </div>
                <div className="font-display text-2xl sm:text-3xl font-extrabold text-[#6D28D9] tabular-nums">
                  {pubCoopAvg.toFixed(1)}
                </div>
              </div>
              <div className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] p-2.5">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#065F46]">
                  1st-Try Matches
                </div>
                <div className="font-display text-2xl sm:text-3xl font-extrabold text-[#1F2430] tabular-nums">
                  {pubCoopFirst}
                </div>
              </div>
              <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] p-2.5">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E]">
                  Turns / Misses
                </div>
                <div className="font-display text-2xl sm:text-3xl font-extrabold text-[#1F2430] tabular-nums">
                  {pubCoopTurns} <span className="text-sm font-bold text-[#9F1239]">({pubCoopMisses}×)</span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* 3rd Golden Keystone Banner (Co-op Rank Banner OR Teams Final Round Banner) */}
        {pub.keystonesDrawn >= 3 && pubPlayMode === 'coop' ? (
          <div className="rounded-2xl border-2 border-[#6D28D9] bg-[#F5F3FF] p-5 text-center shadow-sm">
            <div className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#5B21B6] mb-1">
              <Trophy className="w-4 h-4" />
              Co-op Bridge Complete • {pubCoopScore} Group Pts ({pubCoopAvg.toFixed(1)} pts/turn)
            </div>
            <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1F2430]">
              {pubCoopRank.title}
            </h3>
            <p className="text-sm text-[#525B6E] mt-1">{pubCoopRank.subtitle}</p>
          </div>
        ) : (
          pub.keystonesDrawn >= 3 && (
            <div className="rounded-2xl border-2 border-[#B45309] bg-[#FFFBEB] px-5 py-3.5 text-[#92400E] font-display font-bold text-sm sm:text-base flex items-center gap-2.5">
              <span className="text-xl">🏛️</span>
              <span>All 3 Golden Keystones Placed! Finish this round so every pair gets equal turns.</span>
            </div>
          )
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 space-y-5">
            {/* Giant Active Two Words */}
            <div className="cardstock-card rounded-2xl p-5 sm:p-6">
              <h2 className="font-display text-xl font-bold text-[#1F2430] mb-1">
                Word Bridge Pair
              </h2>
              <p className="text-xs text-[#525B6E] mb-4">
                Build the connecting bridge word on the synchronized 3-2-1 countdown!
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="whiteboard-frame rounded-2xl p-5 text-center">
                  <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[#525B6E] mb-2">
                    <span>{pub.partnerAName}</span>
                    {pub.wordA && (
                      <span className="px-2 py-0.5 rounded-full bg-[#F5F3FF] text-[#5B21B6] border border-[#DDD6FE]">
                        {pub.wordA.setName}
                      </span>
                    )}
                  </div>
                  <div className="py-5 font-display text-3xl sm:text-4xl font-extrabold text-[#1F2430] tracking-tight break-words">
                    {pub.wordA ? pub.wordA.word : 'Waiting…'}
                  </div>
                </div>

                <div className="whiteboard-frame rounded-2xl p-5 text-center">
                  <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[#525B6E] mb-2">
                    <span>{pub.partnerBName}</span>
                    {pub.wordB && (
                      <span className="px-2 py-0.5 rounded-full bg-[#EFF6FF] text-[#1E40AF] border border-[#BFDBFE]">
                        {pub.wordB.setName}
                      </span>
                    )}
                  </div>
                  <div className="py-5 font-display text-3xl sm:text-4xl font-extrabold text-[#1F2430] tracking-tight break-words">
                    {pub.wordB ? pub.wordB.word : 'Waiting…'}
                  </div>
                </div>
              </div>

              {/* Synchronized 3-2-1 Countdown Display + Trigger */}
              <div className="mt-5 pt-5 border-t border-[#E5DFD3] flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div
                    className={`w-16 h-16 rounded-2xl flex items-center justify-center font-display text-2xl font-extrabold border-2 transition-all ${
                      pub.countdownPhase === 'REVEAL'
                        ? 'bg-[#047857] text-white border-[#065F46] scale-110 shadow-md'
                        : pub.countdownPhase !== null
                          ? 'bg-[#6D28D9] text-white border-[#5B21B6] scale-105 animate-pulse'
                          : 'bg-[#FAF7F2] text-[#6D28D9] border-[#DDD6FE]'
                    }`}
                  >
                    {pub.countdownPhase === 'REVEAL'
                      ? 'GO!'
                      : pub.countdownPhase !== null
                        ? pub.countdownPhase
                        : '3·2·1'}
                  </div>
                  <div>
                    <p className="text-sm font-bold text-[#1F2430]">
                      {pub.countdownPhase === 'REVEAL'
                        ? 'SHOUT OR FLIP WHITEBOARDS NOW!'
                        : pub.countdownPhase !== null
                          ? `Ready… ${pub.countdownPhase}…`
                          : 'Synchronized 3-2-1 Bridge Match Cue'}
                    </p>
                    <p className="text-xs text-[#525B6E]">
                      Counts down in lockstep across every connected phone.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => sync.sendAction('trigger-countdown')}
                  disabled={pub.countdownPhase !== null}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-bold text-sm text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-50 shadow-sm transition"
                >
                  <Volume2 className="w-4 h-4" />
                  3 · 2 · 1 Count!
                </button>
              </div>
            </div>

            {/* Attempt Ladder */}
            <div className="cardstock-card rounded-2xl p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-lg font-bold text-[#1F2430]">
                  3-Attempt Bridge Match Ladder
                </h3>
                <span className="px-2.5 py-1 rounded-full text-xs font-extrabold bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]">
                  Attempt {pub.attempt} of 3 • {ATTEMPT_RANGE_LABEL[pub.attempt]}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                {([1, 2, 3] as AttemptNumber[]).map((step) => {
                  const isCurrent = !pub.roundOutcome && pub.attempt === step;
                  const isPast = pub.attempt > step;
                  const isWonHere =
                    pub.roundOutcome?.status === 'match' && pub.roundOutcome.attempt === step;
                  return (
                    <div
                      key={step}
                      className={`rounded-xl p-3 text-center border-2 ${
                        isWonHere
                          ? 'bg-[#ECFDF5] border-[#047857] text-[#065F46]'
                          : isCurrent
                            ? 'bg-[#F5F3FF] border-[#7C3AED] text-[#5B21B6]'
                            : isPast
                              ? 'bg-[#FAF7F2] border-[#E5DFD3] text-[#525B6E] line-through'
                              : 'bg-white border-[#E5DFD3] text-[#1F2430]'
                      }`}
                    >
                      <div className="text-[11px] font-extrabold uppercase tracking-wider">
                        Attempt {step}
                      </div>
                      <div className="font-display text-xl sm:text-2xl font-extrabold mt-0.5">
                        {isWonHere ? `+${pub.roundOutcome?.points} pts` : ATTEMPT_RANGE_LABEL[step]}
                      </div>
                    </div>
                  );
                })}
              </div>

              {pub.attempt >= 2 &&
                !pub.roundOutcome &&
                ((pub.attempt === 2 && (pub.attempt2Words[0] || pub.attempt2Words[1])) ||
                  (pub.attempt === 3 && (pub.attempt3Words[0] || pub.attempt3Words[1]))) && (
                  <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] p-3 text-center text-sm font-bold text-[#1F2430]">
                    Bridge Words:{' '}
                    <span className="text-[#5B21B6]">
                      {(pub.attempt === 2 ? pub.attempt2Words[0] : pub.attempt3Words[0]) || '—'}
                    </span>{' '}
                    +{' '}
                    <span className="text-[#1E40AF]">
                      {(pub.attempt === 2 ? pub.attempt2Words[1] : pub.attempt3Words[1]) || '—'}
                    </span>
                  </div>
                )}

              {pub.roundOutcome && (
                <div
                  className={`rounded-xl border-2 p-4 text-sm font-bold ${
                    pub.roundOutcome.status === 'match'
                      ? 'bg-[#ECFDF5] border-[#047857] text-[#065F46]'
                      : 'bg-[#FFF1F2] border-[#BE123C] text-[#9F1239]'
                  }`}
                >
                  {pub.roundOutcome.message}
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-5 space-y-5">
            {/* Golden Keystone Meter */}
            <div className="cardstock-card rounded-2xl p-5">
              <h3 className="font-display text-lg font-bold text-[#1F2430] mb-1">
                Golden Keystone Meter
              </h3>
              <p className="text-xs text-[#525B6E] mb-3">
                3rd Golden Keystone completes the bridge and triggers the final round.
              </p>
              <div className="grid grid-cols-3 gap-2.5">
                {[1, 2, 3].map((slot) => {
                  const placed = pub.keystonesDrawn >= slot;
                  return (
                    <div
                      key={slot}
                      className={`rounded-xl py-3 px-2 border-2 text-center ${
                        placed
                          ? slot === 3
                            ? 'bg-[#FFFBEB] border-[#B45309] text-[#92400E]'
                            : 'bg-[#F5F3FF] border-[#7C3AED] text-[#5B21B6]'
                          : 'bg-[#FAF7F2] border-dashed border-[#D3C9B8] text-[#525B6E]'
                      }`}
                    >
                      <div className="text-2xl leading-none mb-1">
                        {placed ? (slot === 3 ? '🏛️' : '✨') : '⚪'}
                      </div>
                      <div className="text-[11px] font-extrabold uppercase tracking-wider">
                        {slot === 3 ? 'Complete!' : `Keystone ${slot}`}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Recent Bridge Matches */}
            {pub.history.length > 0 && (
              <div className="cardstock-card rounded-2xl p-5">
                <h3 className="font-display text-base font-bold text-[#1F2430] mb-2.5">
                  Recent Bridge Matches
                </h3>
                <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                  {pub.history.map((item, idx) => (
                    <div
                      key={`${item.round}-${idx}`}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#FAF7F2] border border-[#EDE7DC] text-xs"
                    >
                      <div className="min-w-0">
                        <span className="font-bold text-[#1F2430]">
                          {item.wordA} + {item.wordB}
                        </span>
                        <span className="text-[#525B6E] ml-1.5">({item.partners})</span>
                      </div>
                      <span
                        className={`shrink-0 font-extrabold px-2 py-0.5 rounded-full ${
                          item.points > 0
                            ? 'bg-[#ECFDF5] text-[#065F46]'
                            : 'bg-[#FFF1F2] text-[#9F1239]'
                        }`}
                      >
                        {item.points > 0 ? `+${item.points} pts` : 'Miss'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ============================================================================
  // SOLO & HOST VIEW
  // ============================================================================
  const remainingCards = Math.max(0, deck.length - deckIndex);
  const officialRecommendedSets = Math.min(
    WORD_BRIDGE_SETS.length,
    Math.max(3, players.length >= 5 ? players.length - 1 : 3)
  );
  const coopAvgPerTurn = coopTurns > 0 ? coopScore / coopTurns : 0;
  const coopRank = getWordBridgesCoopRank(coopAvgPerTurn, coopTurns);

  return (
    <div className="space-y-5">
      {/* Top Status & Mode Strip */}
      <div className="cardstock-card rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 bg-[#FAF7F2] p-1 rounded-xl border border-[#E5DFD3]">
              <button
                type="button"
                onClick={() => {
                  setPlayMode('teams');
                  playClick(soundEnabled);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition ${
                  playMode === 'teams'
                    ? 'bg-[#6D28D9] text-white shadow-sm'
                    : 'text-[#525B6E] hover:text-[#1F2430]'
                }`}
              >
                Pairs / Teams
              </button>
              <button
                type="button"
                onClick={() => {
                  setPlayMode('coop');
                  playClick(soundEnabled);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition ${
                  playMode === 'coop'
                    ? 'bg-[#6D28D9] text-white shadow-sm'
                    : 'text-[#525B6E] hover:text-[#1F2430]'
                }`}
              >
                Co-op: Shared Bridge
              </button>
            </div>

            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#F5F3FF] text-[#5B21B6] border border-[#DDD6FE]">
              <Sparkles className="w-3.5 h-3.5" />
              Round {round}
            </span>
            {sync.isLiveRoom && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-extrabold bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
                <Radio className="w-3 h-3" />
                Syncing {sync.members.length} phones
              </span>
            )}
            <span className="text-xs font-semibold text-[#525B6E]">
              {remainingCards} / {deck.length} cards left ({selectedSetIds.length} sets)
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl border border-[#D3C9B8] bg-[#FAF7F2] p-0.5">
              <button
                type="button"
                onClick={() => {
                  setDealMode('pair');
                  playClick(soundEnabled);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                  dealMode === 'pair'
                    ? 'bg-[#6D28D9] text-white shadow-xs'
                    : 'text-[#1F2430] hover:bg-white'
                }`}
              >
                Quick 2-Word Deal
              </button>
              <button
                type="button"
                onClick={() => {
                  setDealMode('hands');
                  playClick(soundEnabled);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                  dealMode === 'hands'
                    ? 'bg-[#6D28D9] text-white shadow-xs'
                    : 'text-[#1F2430] hover:bg-white'
                }`}
              >
                6-Card Hands
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowSetFilter((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-white text-[#1F2430] border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
            >
              <Layers className="w-3.5 h-3.5 text-[#6D28D9]" />
              Sets ({selectedSetIds.length}/15)
            </button>

            <button
              type="button"
              onClick={() => (playMode === 'coop' ? resetCoopBridge() : reshuffleFilteredDeck())}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-white text-[#1F2430] border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
            >
              <Shuffle className="w-3.5 h-3.5 text-[#6D28D9]" />
              {playMode === 'coop' ? 'New Co-op Run' : 'New Deck'}
            </button>
          </div>
        </div>

        {/* Live Shared Group Bridge Scoreboard in Co-op Mode */}
        {playMode === 'coop' && (
          <div className="pt-3 border-t border-[#E5DFD3] grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
            <div className="rounded-xl bg-[#F5F3FF] border border-[#DDD6FE] p-3">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#5B21B6]">
                Group Bridge Score
              </div>
              <div className="font-display text-3xl font-extrabold text-[#1F2430] tabular-nums">
                {coopScore}
              </div>
            </div>
            <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] p-3">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E]">
                Avg Pts / Turn
              </div>
              <div className="font-display text-3xl font-extrabold text-[#6D28D9] tabular-nums">
                {coopAvgPerTurn.toFixed(1)}
              </div>
            </div>
            <div className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] p-3">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#065F46]">
                1st-Try Matches
              </div>
              <div className="font-display text-3xl font-extrabold text-[#1F2430] tabular-nums">
                {coopFirstAttemptMatches}
              </div>
            </div>
            <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] p-3">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E]">
                Turns / Misses
              </div>
              <div className="font-display text-3xl font-extrabold text-[#1F2430] tabular-nums">
                {coopTurns} <span className="text-sm font-bold text-[#9F1239]">({coopMisses} miss)</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Collapsible Thematic Set Picker */}
      {showSetFilter && (
        <div className="cardstock-card rounded-2xl p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <h3 className="font-display text-base font-bold text-[#1F2430]">
                Thematic Word Sets ({ALL_WORD_BRIDGE_CARDS.length} Curated Cards)
              </h3>
              <p className="text-xs text-[#525B6E]">
                Official rule: use (players &minus; 1) sets (min 3 for 2–4 players) with 3 Golden
                Keystones shuffled into the bottom third.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={applyOfficialSetCount}
                className="px-3 py-1.5 rounded-lg text-xs font-bold bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A] hover:bg-[#FEF3C7]"
              >
                Official Setup ({officialRecommendedSets} sets)
              </button>
              <button
                type="button"
                onClick={() => setSelectedSetIds(WORD_BRIDGE_SETS.map((s) => s.id))}
                className="px-3 py-1.5 rounded-lg text-xs font-bold bg-white text-[#1F2430] border border-[#D3C9B8] hover:bg-[#F5EFE6]"
              >
                Select All (15)
              </button>
              <button
                type="button"
                onClick={() => {
                  reshuffleFilteredDeck(selectedSetIds);
                  setShowSetFilter(false);
                }}
                className="px-3.5 py-1.5 rounded-lg text-xs font-bold text-white bg-[#6D28D9] hover:bg-[#5B21B6]"
              >
                Apply &amp; Shuffle
              </button>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
            {WORD_BRIDGE_SETS.map((set) => {
              const active = selectedSetIds.includes(set.id);
              return (
                <button
                  key={set.id}
                  type="button"
                  onClick={() => toggleSetId(set.id)}
                  className={`flex items-center gap-2 px-3 py-2 rounded-xl text-left text-xs font-bold border transition ${
                    active
                      ? 'bg-[#F5F3FF] text-[#5B21B6] border-[#7C3AED]'
                      : 'bg-white text-[#525B6E] border-[#E5DFD3] hover:bg-[#FAF7F2]'
                  }`}
                >
                  <span>{set.emoji}</span>
                  <span className="truncate">{set.name}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Co-op Bridge Complete Rank Banner (when 3rd Golden Keystone is drawn) */}
      {playMode === 'coop' && keystonesDrawn >= 3 && (
        <div className="rounded-2xl border-2 border-[#6D28D9] bg-[#F5F3FF] p-5 text-center shadow-sm">
          <div className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#5B21B6] mb-1">
            <Trophy className="w-4 h-4" />
            Co-op Bridge Complete • 3rd Golden Keystone Drawn • {coopScore} Group Pts
          </div>
          <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1F2430]">
            {coopRank.title}
          </h3>
          <p className="text-sm text-[#525B6E] mt-1">{coopRank.subtitle}</p>
          <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-xs font-bold">
            <span className="px-3 py-1 rounded-full bg-white text-[#5B21B6] border border-[#DDD6FE]">
              {coopAvgPerTurn.toFixed(2)} pts / turn ({coopTurns} turns)
            </span>
            <span className="px-3 py-1 rounded-full bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
              {coopFirstAttemptMatches} First-Attempt Matches
            </span>
            <span className="px-3 py-1 rounded-full bg-[#FFF1F2] text-[#9F1239] border border-[#FECDD3]">
              {coopMisses} Misses
            </span>
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={handleSaveCoopToLeaderboard}
              disabled={coopSavedToLeaderboard}
              className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold transition ${
                coopSavedToLeaderboard
                  ? 'bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0] cursor-default'
                  : 'bg-[#047857] hover:bg-[#065F46] text-white shadow-xs'
              }`}
            >
              <BookmarkCheck className="w-3.5 h-3.5" />
              {coopSavedToLeaderboard ? 'Saved to Leaderboard' : 'Save Co-op Run to Leaderboard'}
            </button>
            <button
              type="button"
              onClick={resetCoopBridge}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-[#6D28D9] hover:bg-[#5B21B6] transition"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              New Co-op Bridge
            </button>
          </div>
        </div>
      )}

      {/* Golden Keystone Alert (Teams mode or 1st/2nd keystone) */}
      {((playMode === 'teams' && keystonesDrawn >= 3) || (keystoneAlert && keystonesDrawn < 3)) && (
        <div
          className={`rounded-2xl border-2 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 ${
            keystonesDrawn >= 3
              ? 'bg-[#FFFBEB] border-[#B45309] text-[#92400E]'
              : 'bg-[#F5F3FF] border-[#7C3AED] text-[#5B21B6]'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <span className="text-xl" aria-hidden="true">
              {keystonesDrawn >= 3 ? '🏛️' : '✨'}
            </span>
            <div>
              <p className="font-display font-bold text-sm sm:text-base">
                {keystonesDrawn >= 3
                  ? 'All 3 Golden Keystones Placed! Finish this round so every pair gets equal turns.'
                  : `Golden Keystone Drawn! (${keystonesDrawn} of 3 arches set — replacement word dealt)`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setKeystoneAlert(false)}
            className="px-3 py-1 rounded-lg text-xs font-bold bg-white text-[#1F2430] border border-[#D3C9B8] hover:bg-[#FAF7F2]"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* LEFT COLUMN: Active Word Bridge Pair + 3-2-1 Countdown + 3-Attempt Tracker */}
        <div className="lg:col-span-7 space-y-5">
          {/* Active Two-Word Stage */}
          <div className="cardstock-card rounded-2xl p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="font-display text-xl font-bold text-[#1F2430]">
                  Word Bridge Pair
                </h2>
                <p className="text-xs text-[#525B6E]">
                  Connect both words with one bridge word, then shout or flip whiteboards on 3-2-1!
                </p>
              </div>
              <button
                type="button"
                onClick={dealNewPair}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#6D28D9] hover:bg-[#5B21B6] shadow-xs transition"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Deal Next Pair
              </button>
            </div>

            {/* Two Giant Word Tiles */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-stretch">
              <div className="whiteboard-frame rounded-2xl p-5 flex flex-col justify-between text-center relative">
                <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[#525B6E] mb-2">
                  <span className="truncate">{partnerAName}</span>
                  {wordA && (
                    <span className="px-2 py-0.5 rounded-full bg-[#F5F3FF] text-[#5B21B6] border border-[#DDD6FE] shrink-0">
                      {wordA.setName}
                    </span>
                  )}
                </div>
                <div className="py-5 font-display text-3xl sm:text-4xl font-extrabold text-[#1F2430] tracking-tight break-words">
                  {wordA ? wordA.word : 'Pick from Hand'}
                </div>
                <button
                  type="button"
                  onClick={() => swapSingleWord('A')}
                  className="mt-2 w-full py-1.5 rounded-lg text-xs font-bold bg-[#FAF7F2] text-[#1F2430] border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
                >
                  Swap Left Word
                </button>
              </div>

              <div className="whiteboard-frame rounded-2xl p-5 flex flex-col justify-between text-center relative">
                <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[#525B6E] mb-2">
                  <span className="truncate">{partnerBName}</span>
                  {wordB && (
                    <span className="px-2 py-0.5 rounded-full bg-[#EFF6FF] text-[#1E40AF] border border-[#BFDBFE] shrink-0">
                      {wordB.setName}
                    </span>
                  )}
                </div>
                <div className="py-5 font-display text-3xl sm:text-4xl font-extrabold text-[#1F2430] tracking-tight break-words">
                  {wordB ? wordB.word : 'Pick from Hand'}
                </div>
                <button
                  type="button"
                  onClick={() => swapSingleWord('B')}
                  className="mt-2 w-full py-1.5 rounded-lg text-xs font-bold bg-[#FAF7F2] text-[#1F2430] border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
                >
                  Swap Right Word
                </button>
              </div>
            </div>

            {/* Optional 6-Card Hands Drawer */}
            {dealMode === 'hands' && (
              <div className="mt-5 pt-4 border-t border-[#E5DFD3] space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#525B6E]">
                    Tap 1 Word from Each 6-Card Hand (Auto-Refills!)
                  </p>
                  <button
                    type="button"
                    onClick={() => dealFreshHands('both')}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-white text-[#1F2430] border border-[#D3C9B8] hover:bg-[#F5EFE6]"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Redeal Both Hands
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] p-3">
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#5B21B6]">
                        {partnerAName} Hand (6)
                      </p>
                      <button
                        type="button"
                        onClick={() => dealFreshHands('A')}
                        className="text-[10px] font-bold text-[#5B21B6] hover:underline"
                      >
                        Fresh 6
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {handA.map((c, idx) => (
                        <button
                          key={`${c.word}-${idx}`}
                          type="button"
                          onClick={() => pickCardFromHand('A', c)}
                          className="px-2.5 py-2 rounded-lg text-xs font-bold bg-white text-[#1F2430] border border-[#D3C9B8] hover:border-[#7C3AED] hover:bg-[#F5F3FF] transition truncate"
                        >
                          {c.word}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] p-3">
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#1E40AF]">
                        {partnerBName} Hand (6)
                      </p>
                      <button
                        type="button"
                        onClick={() => dealFreshHands('B')}
                        className="text-[10px] font-bold text-[#1E40AF] hover:underline"
                      >
                        Fresh 6
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {handB.map((c, idx) => (
                        <button
                          key={`${c.word}-${idx}`}
                          type="button"
                          onClick={() => pickCardFromHand('B', c)}
                          className="px-2.5 py-2 rounded-lg text-xs font-bold bg-white text-[#1F2430] border border-[#D3C9B8] hover:border-[#2563EB] hover:bg-[#EFF6FF] transition truncate"
                        >
                          {c.word}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Synchronized 3-2-1 Countdown Cue */}
            <div className="mt-5 pt-5 border-t border-[#E5DFD3] flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div
                  className={`w-14 h-14 rounded-2xl flex items-center justify-center font-display text-2xl font-extrabold border-2 transition-all shrink-0 ${
                    countdownStep === 'REVEAL'
                      ? 'bg-[#047857] text-white border-[#065F46] scale-110 shadow-md'
                      : countdownStep !== null
                        ? 'bg-[#6D28D9] text-white border-[#5B21B6] scale-105 animate-pulse'
                        : 'bg-[#FAF7F2] text-[#6D28D9] border-[#DDD6FE]'
                  }`}
                >
                  {countdownStep === 'REVEAL'
                    ? 'GO!'
                    : countdownStep !== null
                      ? countdownStep
                      : '3·2·1'}
                </div>
                <div>
                  <p className="text-sm font-bold text-[#1F2430]">
                    {countdownStep === 'REVEAL'
                      ? 'SHOUT OR FLIP WHITEBOARDS NOW!'
                      : countdownStep !== null
                        ? `Ready… ${countdownStep}…`
                        : 'Synchronized Bridge Match Cue'}
                  </p>
                  <p className="text-xs text-[#525B6E]">
                    Plays crisp 3-2-1 audio ticks + reveal chime so both partners reveal together.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={countdownStep !== null ? stopCountdown : startCountdown}
                className={`w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-bold text-sm text-white shadow-sm transition shrink-0 ${
                  countdownStep !== null
                    ? 'bg-[#BE123C] hover:bg-[#9F1239]'
                    : 'bg-[#1D4ED8] hover:bg-[#1E40AF]'
                }`}
              >
                <Volume2 className="w-4 h-4" />
                {countdownStep !== null ? 'Cancel Cue' : '3 · 2 · 1 Count!'}
              </button>
            </div>
          </div>

          {/* Interactive 3-Attempt Bridge Match Ladder (Official Randomized 5-6 / 3-4 / 1-2 Tokens) */}
          <div className="cardstock-card rounded-2xl p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <h3 className="font-display text-lg font-bold text-[#1F2430]">
                  3-Attempt Bridge Match Ladder
                </h3>
                <p className="text-xs text-[#525B6E]">
                  Draws from shuffled 18-token piles ({tokenPiles[1].length} / {tokenPiles[2].length} /{' '}
                  {tokenPiles[3].length} tokens left)
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-full text-xs font-extrabold bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]">
                Attempt {attempt} of 3 • {ATTEMPT_RANGE_LABEL[attempt]}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2.5 mb-4">
              {([1, 2, 3] as AttemptNumber[]).map((step) => {
                const isCurrent = !roundOutcome && attempt === step;
                const isPast = attempt > step;
                const isWonHere = roundOutcome?.status === 'match' && roundOutcome.attempt === step;
                return (
                  <button
                    key={step}
                    type="button"
                    disabled={!!roundOutcome}
                    onClick={() => {
                      setAttempt(step);
                      playClick(soundEnabled);
                    }}
                    className={`rounded-xl p-3 text-center border-2 transition ${
                      isWonHere
                        ? 'bg-[#ECFDF5] border-[#047857] text-[#065F46]'
                        : isCurrent
                          ? 'bg-[#F5F3FF] border-[#7C3AED] text-[#5B21B6]'
                          : isPast
                            ? 'bg-[#FAF7F2] border-[#E5DFD3] text-[#525B6E] line-through'
                            : 'bg-white border-[#E5DFD3] text-[#1F2430] hover:bg-[#FAF7F2]'
                    }`}
                  >
                    <div className="text-[11px] font-extrabold uppercase tracking-wider">
                      Attempt {step}
                    </div>
                    <div className="font-display text-xl sm:text-2xl font-extrabold mt-0.5">
                      {isWonHere ? `+${roundOutcome?.points} pts` : ATTEMPT_RANGE_LABEL[step]}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Optional Word Bridge Jot Inputs for Attempts 2 & 3 (Strictly White Inputs!) */}
            {attempt >= 2 && !roundOutcome && (
              <div className="mb-4 rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] p-3.5">
                <p className="text-xs font-bold text-[#1F2430] mb-2">
                  {attempt === 2
                    ? 'Attempt 2: Bridge the 2 words you just said (no repeats from original cards!):'
                    : 'Attempt 3: Final try bridging your Attempt 2 words (no repeats!):'}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={attempt === 2 ? attempt2Words[0] : attempt3Words[0]}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (attempt === 2) setAttempt2Words([val, attempt2Words[1]]);
                      else setAttempt3Words([val, attempt3Words[1]]);
                    }}
                    placeholder="Left partner's last word…"
                    className="w-full px-3 py-2 rounded-lg border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#7C3AED]"
                  />
                  <input
                    type="text"
                    value={attempt === 2 ? attempt2Words[1] : attempt3Words[1]}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (attempt === 2) setAttempt2Words([attempt2Words[0], val]);
                      else setAttempt3Words([attempt3Words[0], val]);
                    }}
                    placeholder="Right partner's last word…"
                    className="w-full px-3 py-2 rounded-lg border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#7C3AED]"
                  />
                </div>
              </div>
            )}

            {roundOutcome ? (
              <div
                className={`rounded-xl border-2 p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 ${
                  roundOutcome.status === 'match'
                    ? 'bg-[#ECFDF5] border-[#047857] text-[#065F46]'
                    : 'bg-[#FFF1F2] border-[#BE123C] text-[#9F1239]'
                }`}
              >
                <p className="text-sm font-bold">{roundOutcome.message}</p>
                <button
                  type="button"
                  onClick={() => {
                    rotateActivePair();
                    dealNewPair();
                  }}
                  className="shrink-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#1F2430] hover:bg-[#11151D] transition"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Next Pair &amp; Deal
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={handleBridgeMatchSuccess}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl font-bold text-sm text-white bg-[#047857] hover:bg-[#065F46] shadow-sm transition"
                >
                  <CheckCircle2 className="w-5 h-5" />
                  Bridge Match! (Draw {ATTEMPT_RANGE_LABEL[attempt]})
                </button>
                <button
                  type="button"
                  onClick={handleAttemptMiss}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl font-bold text-sm text-white bg-[#BE123C] hover:bg-[#9F1239] shadow-sm transition"
                >
                  <XCircle className="w-5 h-5" />
                  {attempt < 3 ? `Missed → Try Attempt ${attempt + 1}` : 'No Match (0 pts)'}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN: Active Pair Awarder + Golden Keystone Meter + Blueprint Boosts + Recent Matches */}
        <div className="lg:col-span-5 space-y-5">
          <div className="cardstock-card rounded-2xl p-5">
            <div className="flex items-center justify-between gap-2 mb-3">
              <h3 className="font-display text-lg font-bold text-[#1F2430] flex items-center gap-2">
                <Users className="w-4 h-4 text-[#6D28D9]" />
                Active Bridge Pair
              </h3>
              <button
                type="button"
                onClick={openScorekeeper}
                className="inline-flex items-center gap-1 text-xs font-bold text-[#1D4ED8] hover:underline"
              >
                <Trophy className="w-3.5 h-3.5" />
                Scoreboard
              </button>
            </div>
            <p className="text-xs text-[#525B6E] mb-3">
              {playMode === 'coop'
                ? 'Rotating partners build one shared Group Bridge Score together — points add automatically to the team pool!'
                : 'Points from a Bridge Match automatically award to both selected partners.'}
            </p>

            {players.length > 0 ? (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-[#525B6E] mb-1">
                      Left Partner
                    </label>
                    <select
                      value={partnerAId}
                      onChange={(e) => setPartnerAId(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-bold focus:outline-none focus:ring-2 focus:ring-[#7C3AED]"
                    >
                      {players.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.score} pts)
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-[#525B6E] mb-1">
                      Right Partner
                    </label>
                    <select
                      value={partnerBId}
                      onChange={(e) => setPartnerBId(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-bold focus:outline-none focus:ring-2 focus:ring-[#7C3AED]"
                    >
                      {players.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.score} pts)
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {players.length >= 2 && (
                  <button
                    type="button"
                    onClick={rotateActivePair}
                    className="w-full py-2 rounded-xl text-xs font-bold bg-[#FAF7F2] text-[#1F2430] border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
                  >
                    Rotate Pair Clockwise →
                  </button>
                )}

                <div className="pt-2 border-t border-[#E5DFD3] flex flex-wrap gap-1.5">
                  {players.map((p) => {
                    const color = getMarkerColor(p.colorId);
                    const isSelected = p.id === partnerAId || p.id === partnerBId;
                    return (
                      <span
                        key={p.id}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border ${
                          isSelected
                            ? 'bg-[#F5F3FF] text-[#5B21B6] border-[#7C3AED]'
                            : 'bg-white text-[#1F2430] border-[#E5DFD3]'
                        }`}
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full"
                          style={{ backgroundColor: color.hex }}
                        />
                        {p.name}: <span className="tabular-nums">{p.score}</span>
                      </span>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] p-3 text-xs text-[#525B6E]">
                Add players in the Scorekeeper drawer to track pair scores live!
              </div>
            )}
          </div>

          {/* Golden Keystone Meter */}
          <div className="cardstock-card rounded-2xl p-5">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="font-display text-lg font-bold text-[#1F2430]">
                  Golden Keystone Meter
                </h3>
                <p className="text-xs text-[#525B6E]">
                  3 Golden Keystones hide in the bottom third — 3rd triggers the final round!
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setKeystonesDrawn(0);
                  setKeystoneAlert(false);
                  playClick(soundEnabled);
                }}
                className="px-2.5 py-1 rounded-lg text-xs font-bold bg-white text-[#1F2430] border border-[#D3C9B8] hover:bg-[#F5EFE6]"
              >
                Reset
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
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
                    className={`rounded-xl py-3 px-2 border-2 text-center transition ${
                      placed
                        ? slot === 3
                          ? 'bg-[#FFFBEB] border-[#B45309] text-[#92400E]'
                          : 'bg-[#F5F3FF] border-[#7C3AED] text-[#5B21B6]'
                        : 'bg-[#FAF7F2] border-dashed border-[#D3C9B8] text-[#525B6E] hover:bg-white'
                    }`}
                  >
                    <div className="text-2xl leading-none mb-1">
                      {placed ? (slot === 3 ? '🏛️' : '✨') : '⚪'}
                    </div>
                    <div className="text-[11px] font-extrabold uppercase tracking-wider">
                      {slot === 3 ? 'Complete!' : `Keystone ${slot}`}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Optional Blueprint Boosts */}
          <div className="cardstock-card rounded-2xl p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-base font-bold text-[#1F2430] flex items-center gap-1.5">
                <Zap className="w-4 h-4 text-[#B45309]" />
                Blueprint Boosts (+2 pts if unused)
              </h3>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-[#FAF7F2] text-[#525B6E] border border-[#D3C9B8]">
                {players.length === 2 ? 'Skip in 2P' : 'Max 1 / Turn'}
              </span>
            </div>

            <div className="space-y-2">
              {WORD_BRIDGE_BOOSTS.map((card) => {
                const used = !!boostUsed[card.id];
                const isCoopAssist = playMode === 'coop' && card.id === 'double-span';
                const cardTitle = isCoopAssist ? 'Double Span — Cooperative Assist' : card.name;
                const cardDesc = isCoopAssist
                  ? "Cooperative Assist: A 3rd player jumps into the active pair's 1st Attempt! If they match either partner, lock in a 1st-Attempt Bridge Match for the shared Group Bridge Score!"
                  : card.description;
                return (
                  <div
                    key={card.id}
                    className={`rounded-xl p-3 border flex items-start justify-between gap-3 ${
                      used
                        ? 'bg-[#FAF7F2] border-[#E5DFD3] opacity-75'
                        : 'bg-white border-[#DDD6FE]'
                    }`}
                  >
                    <div>
                      <p className="text-xs font-extrabold text-[#1F2430]">{cardTitle}</p>
                      <p className="text-[11px] text-[#525B6E] mt-0.5">{cardDesc}</p>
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
                          : 'bg-[#6D28D9] text-white border-[#6D28D9] hover:bg-[#5B21B6]'
                      }`}
                    >
                      {used ? 'Used' : 'Use'}
                    </button>
                  </div>
                );
              })}
            </div>

            {(playMode === 'coop' || players.length > 0) && unusedBoostCount > 0 && (
              <button
                type="button"
                onClick={awardUnusedBoostBonus}
                className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-bold bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A] hover:bg-[#FEF3C7] transition"
              >
                <Award className="w-3.5 h-3.5" />
                {playMode === 'coop'
                  ? `End-Game: Add +${unusedBoostCount * 2} Unused Boost Pts to Group`
                  : `End-Game: Award +${unusedBoostCount * 2} Unused Boost Pts`}
              </button>
            )}
            {boostAwardNotice && (
              <p className="text-xs font-bold text-[#065F46] bg-[#ECFDF5] border border-[#A7F3D0] rounded-xl px-3 py-2">
                {boostAwardNotice}
              </p>
            )}
          </div>

          {/* Recent Bridge Matches Log */}
          {history.length > 0 && (
            <div className="cardstock-card rounded-2xl p-5">
              <h3 className="font-display text-base font-bold text-[#1F2430] mb-2.5">
                Recent Bridge Matches
              </h3>
              <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                {history.map((item, idx) => (
                  <div
                    key={`${item.round}-${idx}`}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#FAF7F2] border border-[#EDE7DC] text-xs"
                  >
                    <div className="min-w-0">
                      <span className="font-bold text-[#1F2430]">
                        {item.wordA} + {item.wordB}
                      </span>
                      <span className="text-[#525B6E] ml-1.5">({item.partners})</span>
                    </div>
                    <span
                      className={`shrink-0 font-extrabold px-2 py-0.5 rounded-full ${
                        item.points > 0
                          ? 'bg-[#ECFDF5] text-[#065F46]'
                          : 'bg-[#FFF1F2] text-[#9F1239]'
                      }`}
                    >
                      {item.points > 0 ? `+${item.points} pts` : 'Miss'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default WordBridgesCompanion;
