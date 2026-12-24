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
} from 'lucide-react';
import type { GameCompanionProps } from '../../types/game';
import { useGameSync } from '../../hooks/useGameSync';
import {
  ALL_MEDIUM_CARDS,
  MEDIUM_ESP_CARDS,
  MEDIUM_WORD_SETS,
  type MediumWordCard,
} from '../data/medium';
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

interface RoundHistoryItem {
  round: number;
  wordA: string;
  wordB: string;
  attempt: AttemptNumber | 'miss';
  points: number;
  partners: string;
}

interface MediumRoundOutcome {
  status: 'meld' | 'miss';
  points: number;
  attempt: AttemptNumber | 'miss';
  message: string;
}

interface MediumPublicState {
  round: number;
  wordA: MediumWordCard | null;
  wordB: MediumWordCard | null;
  partnerAName: string;
  partnerBName: string;
  attempt: AttemptNumber;
  attempt2Words: [string, string];
  attempt3Words: [string, string];
  roundOutcome: MediumRoundOutcome | null;
  crystalCracks: number;
  countdownPhase: number | 'REVEAL' | null;
  countdownEndAtMs: number | null;
  countdownSyncedAtMs: number | null;
  history: RoundHistoryItem[];
}

const ATTEMPT_POINTS: Record<AttemptNumber, number> = {
  1: 5,
  2: 3,
  3: 1,
};

const MediumCompanion: React.FC<GameCompanionProps> = ({
  game,
  players,
  awardPoints,
  openScorekeeper,
  soundEnabled,
}) => {
  const sync = useGameSync<MediumPublicState>(game.id);

  // Deck & Thematic Set Selection
  const [selectedSetIds, setSelectedSetIds] = useState<string[]>(() =>
    MEDIUM_WORD_SETS.map((s) => s.id)
  );
  const [showSetFilter, setShowSetFilter] = useState(false);

  const filteredPool = useMemo(() => {
    const active = ALL_MEDIUM_CARDS.filter((c) => selectedSetIds.includes(c.setId));
    return active.length >= 12 ? active : ALL_MEDIUM_CARDS;
  }, [selectedSetIds]);

  const [deck, setDeck] = useState<MediumWordCard[]>(() => shuffleArray(ALL_MEDIUM_CARDS));
  const [deckIndex, setDeckIndex] = useState(0);

  // Play Mode: Quick Pair (2 words) or Psychic Hands (6-card hands for Partner A & Partner B)
  const [dealMode, setDealMode] = useState<DealMode>('pair');
  const [handA, setHandA] = useState<MediumWordCard[]>([]);
  const [handB, setHandB] = useState<MediumWordCard[]>([]);
  const [wordA, setWordA] = useState<MediumWordCard | null>(null);
  const [wordB, setWordB] = useState<MediumWordCard | null>(null);

  // Active Pair Selection (for instant awardPoints integration)
  const [partnerAId, setPartnerAId] = useState<string>(() => players[0]?.id ?? '');
  const [partnerBId, setPartnerBId] = useState<string>(() => players[1]?.id ?? '');

  // Attempt & Mind-Meld Tracker
  const [round, setRound] = useState(1);
  const [attempt, setAttempt] = useState<AttemptNumber>(1);
  const [attempt2Words, setAttempt2Words] = useState<[string, string]>(['', '']);
  const [attempt3Words, setAttempt3Words] = useState<[string, string]>(['', '']);
  const [roundOutcome, setRoundOutcome] = useState<MediumRoundOutcome | null>(null);
  const [history, setHistory] = useState<RoundHistoryItem[]>([]);

  // 3-2-1 Synchronized Countdown
  const [countdownStep, setCountdownStep] = useState<number | 'REVEAL' | null>(null);
  const [countdownEndAtMs, setCountdownEndAtMs] = useState<number | null>(null);
  const countdownTimerRef = useRef<number | null>(null);
  const lastGuestCountdownPhaseRef = useRef<number | 'REVEAL' | null>(null);

  // Crystal Ball Crack Counter (0..3)
  const [crystalCracks, setCrystalCracks] = useState(0);
  const [crystalAlert, setCrystalAlert] = useState(false);

  // ESP Card Toggles
  const [espUsed, setEspUsed] = useState<Record<string, boolean>>({});

  // Sync player defaults if players roster updates
  useEffect(() => {
    if (players.length > 0 && !players.some((p) => p.id === partnerAId)) {
      setPartnerAId(players[0].id);
    }
    if (players.length > 1 && !players.some((p) => p.id === partnerBId)) {
      setPartnerBId(players[1].id);
    }
  }, [players, partnerAId, partnerBId]);

  // Initial deal on mount
  useEffect(() => {
    const initial = shuffleArray(ALL_MEDIUM_CARDS);
    setDeck(initial);
    setWordA(initial[0]);
    setWordB(initial[1]);
    setHandA(initial.slice(2, 8));
    setHandB(initial.slice(8, 14));
    setDeckIndex(14);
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

  // Receive guest actions (e.g. any player triggering 3-2-1 countdown from their phone)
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
      round,
      wordA,
      wordB,
      partnerAName,
      partnerBName,
      attempt,
      attempt2Words,
      attempt3Words,
      roundOutcome,
      crystalCracks,
      countdownPhase: countdownStep,
      countdownEndAtMs,
      countdownSyncedAtMs: countdownEndAtMs ? Date.now() : null,
      history,
    });
  }, [
    sync.isLiveRoom,
    sync.isHost,
    sync.publishState,
    round,
    wordA,
    wordB,
    partnerAName,
    partnerBName,
    attempt,
    attempt2Words,
    attempt3Words,
    roundOutcome,
    crystalCracks,
    countdownStep,
    countdownEndAtMs,
    history,
  ]);

  const drawFromDeck = (count: number): MediumWordCard[] => {
    let workingDeck = deck;
    let cursor = deckIndex;

    if (cursor + count > workingDeck.length) {
      workingDeck = shuffleArray(filteredPool);
      cursor = 0;
      setDeck(workingDeck);
    }

    const drawn = workingDeck.slice(cursor, cursor + count);
    const nextCursor = cursor + count;
    setDeckIndex(nextCursor);

    const progress = nextCursor / workingDeck.length;
    if (progress > 0.68 && crystalCracks < 3 && Math.random() < 0.22) {
      setCrystalCracks((c) => Math.min(3, c + 1));
      setCrystalAlert(true);
      playBuzzer(soundEnabled);
    }

    return drawn;
  };

  const resetAttemptState = () => {
    setAttempt(1);
    setAttempt2Words(['', '']);
    setAttempt3Words(['', '']);
    setRoundOutcome(null);
    setCrystalAlert(false);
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

  const dealFreshHands = () => {
    const drawn = drawFromDeck(12);
    setHandA(drawn.slice(0, 6));
    setHandB(drawn.slice(6, 12));
    setWordA(null);
    setWordB(null);
    resetAttemptState();
    playChime(soundEnabled);
  };

  const pickCardFromHand = (side: 'A' | 'B', card: MediumWordCard) => {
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
    const pool = ALL_MEDIUM_CARDS.filter((c) => ids.includes(c.setId));
    const safePool = pool.length >= 12 ? pool : ALL_MEDIUM_CARDS;
    const fresh = shuffleArray(safePool);
    setDeck(fresh);
    setWordA(fresh[0]);
    setWordB(fresh[1]);
    setHandA(fresh.slice(2, 8));
    setHandB(fresh.slice(8, 14));
    setDeckIndex(14);
    resetAttemptState();
    playChime(soundEnabled);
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

  const handleMindMeldSuccess = () => {
    const pts = ATTEMPT_POINTS[attempt];
    const pA = players.find((p) => p.id === partnerAId);
    const pB = players.find((p) => p.id === partnerBId);

    if (pA) awardPoints(pA.id, pts, `Medium R${round} (Attempt ${attempt})`);
    if (pB && pB.id !== pA?.id) awardPoints(pB.id, pts, `Medium R${round} (Attempt ${attempt})`);

    const partnerLabel = getActivePartnerNames();
    setRoundOutcome({
      status: 'meld',
      points: pts,
      attempt,
      message: `MIND MELD on Attempt ${attempt}! Awarded +${pts} pts${
        pA || pB ? ` to ${partnerLabel}` : ''
      }.`,
    });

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
      setRoundOutcome({
        status: 'miss',
        points: 0,
        attempt: 'miss',
        message: 'Psychic static! 0 pts this round — rotate clockwise for the next pair.',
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

  const rotateActivePair = () => {
    if (players.length < 2) return;
    const idxA = players.findIndex((p) => p.id === partnerAId);
    const nextA = (idxA + 1) % players.length;
    const nextB = (nextA + 1) % players.length;
    setPartnerAId(players[nextA].id);
    setPartnerBId(players[nextB].id);
    playClick(soundEnabled);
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
            Waiting for Host to deal the starting Medium words…
          </p>
        </div>
      );
    }

    return (
      <div className="space-y-5">
        {/* Live Header */}
        <div className="cardstock-card rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#F5F3FF] text-[#5B21B6] border border-[#DDD6FE]">
              <Radio className="w-3.5 h-3.5" />
              Live Table • Round {pub.round}
            </span>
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
            <Trophy className="w-3.5 h-3.5 text-[#D97706]" />
            Scoreboard
          </button>
        </div>

        {/* Shatter Warning */}
        {pub.crystalCracks >= 3 && (
          <div className="rounded-2xl border-2 border-[#E11D48] bg-[#FFF1F2] px-5 py-3.5 text-[#9F1239] font-display font-bold text-sm sm:text-base flex items-center gap-2.5">
            <span className="text-xl">🔮</span>
            <span>The 3rd Crystal Ball Shattered! Final round so every pair gets equal turns.</span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 space-y-5">
            {/* Giant Active Two Words */}
            <div className="cardstock-card rounded-2xl p-5 sm:p-6">
              <h2 className="font-display text-xl font-bold text-[#1F2430] mb-1">
                Psychic Pair Words
              </h2>
              <p className="text-xs text-[#525B6E] mb-4">
                Bridge both concepts on the synchronized 3-2-1 countdown!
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
                          ? `Lock eyes… ${pub.countdownPhase}…`
                          : 'Synchronized 3-2-1 Mind-Meld Cue'}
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
                  3-Attempt Mind-Meld Ladder
                </h3>
                <span className="px-2.5 py-1 rounded-full text-xs font-extrabold bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]">
                  Attempt {pub.attempt} of 3 • {ATTEMPT_POINTS[pub.attempt]} pts
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                {([1, 2, 3] as AttemptNumber[]).map((step) => {
                  const isCurrent = !pub.roundOutcome && pub.attempt === step;
                  const isPast = pub.attempt > step;
                  const isWonHere =
                    pub.roundOutcome?.status === 'meld' && pub.roundOutcome.attempt === step;
                  return (
                    <div
                      key={step}
                      className={`rounded-xl p-3 text-center border-2 ${
                        isWonHere
                          ? 'bg-[#ECFDF5] border-[#059669] text-[#065F46]'
                          : isCurrent
                            ? 'bg-[#F5F3FF] border-[#7C3AED] text-[#5B21B6]'
                            : isPast
                              ? 'bg-[#FAF7F2] border-[#E5DFD3] text-[#6B7280] line-through'
                              : 'bg-white border-[#E5DFD3] text-[#1F2430]'
                      }`}
                    >
                      <div className="text-[11px] font-extrabold uppercase tracking-wider">
                        Attempt {step}
                      </div>
                      <div className="font-display text-2xl font-extrabold mt-0.5">
                        {ATTEMPT_POINTS[step]} {ATTEMPT_POINTS[step] === 1 ? 'pt' : 'pts'}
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
                    pub.roundOutcome.status === 'meld'
                      ? 'bg-[#ECFDF5] border-[#059669] text-[#065F46]'
                      : 'bg-[#FFF1F2] border-[#E11D48] text-[#9F1239]'
                  }`}
                >
                  {pub.roundOutcome.message}
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-5 space-y-5">
            {/* Crystal Ball Meter */}
            <div className="cardstock-card rounded-2xl p-5">
              <h3 className="font-display text-lg font-bold text-[#1F2430] mb-1">
                Crystal Ball Meter
              </h3>
              <p className="text-xs text-[#525B6E] mb-3">
                3rd crack shatters the Crystal Ball and starts the final round.
              </p>
              <div className="grid grid-cols-3 gap-2.5">
                {[1, 2, 3].map((slot) => {
                  const cracked = pub.crystalCracks >= slot;
                  return (
                    <div
                      key={slot}
                      className={`rounded-xl py-3 px-2 border-2 text-center ${
                        cracked
                          ? slot === 3
                            ? 'bg-[#FFF1F2] border-[#E11D48] text-[#9F1239]'
                            : 'bg-[#F5F3FF] border-[#7C3AED] text-[#5B21B6]'
                          : 'bg-[#FAF7F2] border-dashed border-[#D3C9B8] text-[#525B6E]'
                      }`}
                    >
                      <div className="text-2xl leading-none mb-1">
                        {cracked ? (slot === 3 ? '💥' : '🔮') : '⚪'}
                      </div>
                      <div className="text-[11px] font-extrabold uppercase tracking-wider">
                        {slot === 3 ? 'Shatter!' : `Crack ${slot}`}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Recent Melds */}
            {pub.history.length > 0 && (
              <div className="cardstock-card rounded-2xl p-5">
                <h3 className="font-display text-base font-bold text-[#1F2430] mb-2.5">
                  Recent Mind Melds
                </h3>
                <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                  {pub.history.map((item) => (
                    <div
                      key={item.round}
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
  // SOLO & HOST VIEW (100% preserved Solo behavior + live broadcast when Hosting)
  // ============================================================================
  const remainingCards = Math.max(0, deck.length - deckIndex);

  return (
    <div className="space-y-5">
      {/* Top Status & Mode Strip */}
      <div className="cardstock-card rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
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
              6-Card Psychic Hands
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
            onClick={() => reshuffleFilteredDeck()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-white text-[#1F2430] border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
          >
            <Shuffle className="w-3.5 h-3.5 text-[#6D28D9]" />
            Shuffle
          </button>
        </div>
      </div>

      {/* Collapsible Thematic Set Picker */}
      {showSetFilter && (
        <div className="cardstock-card rounded-2xl p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <h3 className="font-display text-base font-bold text-[#1F2430]">
                Thematic Word Sets ({ALL_MEDIUM_CARDS.length} Curated Cards)
              </h3>
              <p className="text-xs text-[#525B6E]">
                Toggle sets on or off, then apply to shuffle a fresh psychic deck.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSelectedSetIds(MEDIUM_WORD_SETS.map((s) => s.id))}
                className="px-3 py-1.5 rounded-lg text-xs font-bold bg-white text-[#1F2430] border border-[#D3C9B8] hover:bg-[#F5EFE6]"
              >
                Select All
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
            {MEDIUM_WORD_SETS.map((set) => {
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

      {/* Crystal Ball Shatter / Crack Alert */}
      {(crystalCracks >= 3 || crystalAlert) && (
        <div
          className={`rounded-2xl border-2 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 ${
            crystalCracks >= 3
              ? 'bg-[#FFF1F2] border-[#E11D48] text-[#9F1239]'
              : 'bg-[#F5F3FF] border-[#7C3AED] text-[#5B21B6]'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <span className="text-xl" aria-hidden="true">
              🔮
            </span>
            <div>
              <p className="font-display font-bold text-sm sm:text-base">
                {crystalCracks >= 3
                  ? 'The 3rd Crystal Ball Shattered! Finish this round so every pair gets equal turns.'
                  : `Crystal Ball Drawn! (${crystalCracks} of 3 cracks)`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setCrystalAlert(false)}
            className="px-3 py-1 rounded-lg text-xs font-bold bg-white text-[#1F2430] border border-[#D3C9B8] hover:bg-[#FAF7F2]"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* LEFT COLUMN: Active Psychic Words + 3-2-1 Countdown + 3-Attempt Tracker */}
        <div className="lg:col-span-7 space-y-5">
          {/* Active Two-Word Stage */}
          <div className="cardstock-card rounded-2xl p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="font-display text-xl font-bold text-[#1F2430]">
                  Psychic Pair Words
                </h2>
                <p className="text-xs text-[#525B6E]">
                  Connect both words in your mind, then shout or flip whiteboards together on 3-2-1!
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
                  <span>{partnerAName}</span>
                  {wordA && (
                    <span className="px-2 py-0.5 rounded-full bg-[#F5F3FF] text-[#5B21B6] border border-[#DDD6FE]">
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
                  <span>{partnerBName}</span>
                  {wordB && (
                    <span className="px-2 py-0.5 rounded-full bg-[#EFF6FF] text-[#1E40AF] border border-[#BFDBFE]">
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

            {/* Optional 6-Card Psychic Hands Drawer */}
            {dealMode === 'hands' && (
              <div className="mt-5 pt-4 border-t border-[#E5DFD3] space-y-4">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#525B6E]">
                    Tap 1 Word from Each 6-Card Hand
                  </p>
                  <button
                    type="button"
                    onClick={dealFreshHands}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-white text-[#1F2430] border border-[#D3C9B8] hover:bg-[#F5EFE6]"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Redeal Hands
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] p-3">
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#5B21B6] mb-2">
                      Left Partner Hand (6)
                    </p>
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
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#1E40AF] mb-2">
                      Right Partner Hand (6)
                    </p>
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
                  className={`w-14 h-14 rounded-2xl flex items-center justify-center font-display text-2xl font-extrabold border-2 transition-all ${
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
                        ? `Lock eyes… ${countdownStep}…`
                        : 'Synchronized Mind-Meld Cue'}
                  </p>
                  <p className="text-xs text-[#525B6E]">
                    Plays crisp 3-2-1 audio ticks + reveal chime so nobody hesitates.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={countdownStep !== null ? stopCountdown : startCountdown}
                className={`w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-bold text-sm text-white shadow-sm transition ${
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

          {/* Interactive 3-Attempt Mind-Meld Tracker */}
          <div className="cardstock-card rounded-2xl p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2 mb-4">
              <h3 className="font-display text-lg font-bold text-[#1F2430]">
                3-Attempt Mind-Meld Ladder
              </h3>
              <span className="px-2.5 py-1 rounded-full text-xs font-extrabold bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]">
                Attempt {attempt} of 3 • Worth {ATTEMPT_POINTS[attempt]} pts
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2.5 mb-4">
              {([1, 2, 3] as AttemptNumber[]).map((step) => {
                const isCurrent = !roundOutcome && attempt === step;
                const isPast = attempt > step;
                const isWonHere = roundOutcome?.status === 'meld' && roundOutcome.attempt === step;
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
                        ? 'bg-[#ECFDF5] border-[#059669] text-[#065F46]'
                        : isCurrent
                          ? 'bg-[#F5F3FF] border-[#7C3AED] text-[#5B21B6]'
                          : isPast
                            ? 'bg-[#FAF7F2] border-[#E5DFD3] text-[#6B7280] line-through'
                            : 'bg-white border-[#E5DFD3] text-[#1F2430] hover:bg-[#FAF7F2]'
                    }`}
                  >
                    <div className="text-[11px] font-extrabold uppercase tracking-wider">
                      Attempt {step}
                    </div>
                    <div className="font-display text-2xl font-extrabold mt-0.5">
                      {ATTEMPT_POINTS[step]} {ATTEMPT_POINTS[step] === 1 ? 'pt' : 'pts'}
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
                    ? 'Attempt 2: Bridge the 2 words you just said (optional reminder):'
                    : 'Attempt 3: Bridge your Attempt 2 words (no repeats!):'}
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
                  roundOutcome.status === 'meld'
                    ? 'bg-[#ECFDF5] border-[#059669] text-[#065F46]'
                    : 'bg-[#FFF1F2] border-[#E11D48] text-[#9F1239]'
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
                  onClick={handleMindMeldSuccess}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl font-bold text-sm text-white bg-[#047857] hover:bg-[#065F46] shadow-sm transition"
                >
                  <CheckCircle2 className="w-5 h-5" />
                  Mind Meld! (+{ATTEMPT_POINTS[attempt]} pts)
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

        {/* RIGHT COLUMN: Active Pair Awarder + Crystal Ball Meter + ESP Cards + Recent Melds */}
        <div className="lg:col-span-5 space-y-5">
          <div className="cardstock-card rounded-2xl p-5">
            <div className="flex items-center justify-between gap-2 mb-3">
              <h3 className="font-display text-lg font-bold text-[#1F2430] flex items-center gap-2">
                <Users className="w-4 h-4 text-[#6D28D9]" />
                Active Psychic Pair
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
              Points from a Mind Meld automatically award to both selected partners.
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

          {/* Crystal Ball Token Counter */}
          <div className="cardstock-card rounded-2xl p-5">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="font-display text-lg font-bold text-[#1F2430]">
                  Crystal Ball Meter
                </h3>
                <p className="text-xs text-[#525B6E]">
                  3rd Crystal Ball shatters the orb and triggers the final round!
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setCrystalCracks(0);
                  setCrystalAlert(false);
                  playClick(soundEnabled);
                }}
                className="px-2.5 py-1 rounded-lg text-xs font-bold bg-white text-[#1F2430] border border-[#D3C9B8] hover:bg-[#F5EFE6]"
              >
                Reset
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              {[1, 2, 3].map((slot) => {
                const cracked = crystalCracks >= slot;
                return (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => {
                      const next = crystalCracks === slot ? slot - 1 : slot;
                      setCrystalCracks(next);
                      if (next === 3) playBuzzer(soundEnabled);
                      else playClick(soundEnabled);
                    }}
                    className={`rounded-xl py-3 px-2 border-2 text-center transition ${
                      cracked
                        ? slot === 3
                          ? 'bg-[#FFF1F2] border-[#E11D48] text-[#9F1239]'
                          : 'bg-[#F5F3FF] border-[#7C3AED] text-[#5B21B6]'
                        : 'bg-[#FAF7F2] border-dashed border-[#D3C9B8] text-[#525B6E] hover:bg-white'
                    }`}
                  >
                    <div className="text-2xl leading-none mb-1">
                      {cracked ? (slot === 3 ? '💥' : '🔮') : '⚪'}
                    </div>
                    <div className="text-[11px] font-extrabold uppercase tracking-wider">
                      {slot === 3 ? 'Shatter!' : `Crack ${slot}`}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Optional ESP Powers */}
          <div className="cardstock-card rounded-2xl p-5">
            <h3 className="font-display text-base font-bold text-[#1F2430] flex items-center gap-1.5 mb-2">
              <Zap className="w-4 h-4 text-[#D97706]" />
              Optional ESP Powers (+2 pts if unused)
            </h3>
            <div className="space-y-2">
              {MEDIUM_ESP_CARDS.map((card) => {
                const used = !!espUsed[card.id];
                return (
                  <div
                    key={card.id}
                    className={`rounded-xl p-3 border flex items-start justify-between gap-3 ${
                      used
                        ? 'bg-[#FAF7F2] border-[#E5DFD3] opacity-70'
                        : 'bg-white border-[#DDD6FE]'
                    }`}
                  >
                    <div>
                      <p className="text-xs font-extrabold text-[#1F2430]">{card.name}</p>
                      <p className="text-[11px] text-[#525B6E] mt-0.5">{card.description}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setEspUsed((prev) => ({ ...prev, [card.id]: !prev[card.id] }));
                        playClick(soundEnabled);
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
          </div>

          {/* Recent Melds Log */}
          {history.length > 0 && (
            <div className="cardstock-card rounded-2xl p-5">
              <h3 className="font-display text-base font-bold text-[#1F2430] mb-2.5">
                Recent Mind Melds
              </h3>
              <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                {history.map((item) => (
                  <div
                    key={item.round}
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

export default MediumCompanion;
