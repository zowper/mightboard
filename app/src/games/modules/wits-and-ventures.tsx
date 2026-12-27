import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Coins,
  Eye,
  Info,
  Plus,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
  Trophy,
} from 'lucide-react';
import type { GameCompanionProps, MarkerColorId } from '../../types/game';
import {
  ChoicePills,
  CollapsiblePanel,
  CompactScoreStrip,
  ConfirmButton,
  GameStepBar,
  GuestSyncCard,
  OptionsDisclosure,
  PrimaryButton,
  RoundEndCard,
  SecondaryButton,
  ShowTableButton,
  StageCard,
} from '../../components/GameFlow';
import { useGameSync } from '../../hooks/useGameSync';
import { playBuzzer, playChime, playClick } from '../../utils/audio';
import { getMarkerColor, MARKER_COLORS } from '../../utils/colors';
import {
  WITS_AND_WAGERS_QUESTIONS,
  type WitsQuestion,
} from '../data/wits-and-ventures';

type RoundPhase = 'guesses' | 'betting' | 'revealed';
type WitsPlayMode = 'competitive' | 'coop';

const COOP_STARTING_BANKROLL = 10;

interface CoopTeamBet {
  slotId: string;
  wager: number;
  isHouseBailout?: boolean;
}

interface CoopRoundHistoryEntry {
  round: number;
  question: string;
  answer: number;
  chosenSlotLabel: string;
  odds: number;
  wager: number;
  hit: boolean;
  netDelta: number;
  bankrollAfter: number;
}

function getCoopBankrollRank(
  bankroll: number,
  roundsHit: number
): { title: string; badge: string; subtitle: string } {
  if (bankroll >= 150) {
    return {
      title: 'Market Tycoons! 💎',
      badge: 'LEGENDARY FUND',
      subtitle: `Grew 10 coins into ${bankroll} with ${roundsHit}/7 hits!`,
    };
  }
  if (bankroll >= 75) {
    return {
      title: 'Venture Pros! 📈',
      badge: 'SHARP ANALYSTS',
      subtitle: `Built ${bankroll} coins across ${roundsHit}/7 hits!`,
    };
  }
  if (bankroll >= 35) {
    return {
      title: 'Growth Investors! 🌟',
      badge: 'BIG RETURNS',
      subtitle: `Finished strong at ${bankroll} coins (${roundsHit}/7 hits)!`,
    };
  }
  if (bankroll >= 15) {
    return {
      title: 'Smart Savers! 🪙',
      badge: 'STEADY GROWTH',
      subtitle: `Finished up at ${bankroll} coins (${roundsHit}/7 hits)!`,
    };
  }
  return {
    title: 'Seed Savers! 🌱',
    badge: 'MARKET DIP',
    subtitle: `Ended at ${bankroll} coins (${roundsHit}/7 hits) — run it back!`,
  };
}

interface BettorPlayer {
  id: string;
  name: string;
  colorId: MarkerColorId;
  linkedPlayerId?: string;
  chips: number;
  guessInput: string;
}

interface BettingSlot {
  slotId: string;
  isAllTooHigh: boolean;
  value: number | null;
  authorIds: string[];
  authorNames: string[];
  odds: number;
}

interface PlayerBet {
  playerId: string;
  slotId: string;
  extraChips: number;
}

interface PayoutEntry {
  authorBonus: number;
  betWinnings: number;
  lostChips: number;
  netDelta: number;
}

interface WitsPublicState {
  playMode: WitsPlayMode;
  roundNumber: number;
  phase: RoundPhase;
  question: string;
  category: WitsQuestion['category'];
  unit?: string;
  /** STRICT ZERO-LEAK: only populated when phase === 'revealed'! */
  revealedAnswer: number | null;
  revealedFact: string | null;
  bettors: {
    id: string;
    name: string;
    colorId: MarkerColorId;
    chips: number;
    hasSubmittedGuess: boolean;
  }[];
  slots: BettingSlot[];
  bets: PlayerBet[];
  coopBankroll: number;
  coopRoundsHit: number;
  coopBet: CoopTeamBet | null;
  coopHistory: CoopRoundHistoryEntry[];
  winningSlotId: string | null;
  payoutsBanked: boolean;
  payoutSummary: Record<string, PayoutEntry> | null;
  gameFinished: boolean;
}

function shuffleQuestions(list: WitsQuestion[]): WitsQuestion[] {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function formatNumber(val: number, isYear = false): string {
  if (isYear && Number.isInteger(val)) {
    return String(val);
  }
  return val.toLocaleString('en-US', { maximumFractionDigits: 2 });
}

function buildSortedVegasMat(bettors: BettorPlayer[]): BettingSlot[] {
  const grouped = new Map<number, { ids: string[]; names: string[] }>();

  bettors.forEach((b) => {
    const cleaned = b.guessInput.replace(/,/g, '').trim();
    if (cleaned === '') return;
    const num = Number(cleaned);
    if (!Number.isFinite(num)) return;
    const existing = grouped.get(num);
    if (existing) {
      existing.ids.push(b.id);
      existing.names.push(b.name);
    } else {
      grouped.set(num, { ids: [b.id], names: [b.name] });
    }
  });

  const sortedValues = Array.from(grouped.keys()).sort((a, b) => a - b);
  const count = sortedValues.length;

  const guessSlots: BettingSlot[] = sortedValues.map((val, idx) => {
    const entry = grouped.get(val)!;
    let odds: number;
    if (count === 1) {
      odds = 2;
    } else if (count % 2 === 1) {
      const mid = Math.floor(count / 2);
      const dist = Math.abs(idx - mid);
      odds = Math.min(5, 2 + dist);
    } else {
      const leftMid = count / 2 - 1;
      const rightMid = count / 2;
      const dist = idx <= leftMid ? leftMid - idx : idx - rightMid;
      odds = Math.min(5, 3 + dist);
    }

    return {
      slotId: `val-${val}`,
      isAllTooHigh: false,
      value: val,
      authorIds: entry.ids,
      authorNames: entry.names,
      odds,
    };
  });

  const allTooHighSlot: BettingSlot = {
    slotId: 'all-too-high',
    isAllTooHigh: true,
    value: null,
    authorIds: [],
    authorNames: [],
    odds: 6,
  };

  return [allTooHighSlot, ...guessSlots];
}

function findWinningSlotId(slots: BettingSlot[], trueAnswer: number): string {
  const validUnderOrEqual = slots.filter(
    (s) => !s.isAllTooHigh && s.value !== null && s.value <= trueAnswer
  );
  if (validUnderOrEqual.length === 0) {
    return 'all-too-high';
  }
  return validUnderOrEqual[validUnderOrEqual.length - 1].slotId;
}

function buildInitialBettors(players: GameCompanionProps['players']): BettorPlayer[] {
  if (players.length >= 2) {
    return players.slice(0, 12).map((p) => ({
      id: p.id,
      name: p.name,
      colorId: p.colorId,
      linkedPlayerId: p.id,
      chips: 0,
      guessInput: '',
    }));
  }
  return [
    { id: 'ww-p1', name: 'Player 1', colorId: 'emerald', chips: 0, guessInput: '' },
    { id: 'ww-p2', name: 'Player 2', colorId: 'cobalt', chips: 0, guessInput: '' },
    { id: 'ww-p3', name: 'Player 3', colorId: 'coral', chips: 0, guessInput: '' },
    { id: 'ww-p4', name: 'Player 4', colorId: 'marigold', chips: 0, guessInput: '' },
  ];
}

const CATEGORIES = [
  'All',
  'Sports & Games',
  'Science & Nature',
  'History & Firsts',
  'Pop Culture',
  'Food & Drink',
  'Geography & Records',
  'Holiday & Fun',
];

const CATEGORY_OPTIONS = CATEGORIES.map((c) => ({
  value: c,
  label:
    c === 'All'
      ? `All (${WITS_AND_WAGERS_QUESTIONS.length})`
      : `${c} (${WITS_AND_WAGERS_QUESTIONS.filter((q) => q.category === c).length})`,
}));

const WitsAndWagersCompanion: React.FC<GameCompanionProps> = ({
  game,
  players,
  awardPoints,
  soundEnabled,
}) => {
  const sync = useGameSync<WitsPublicState, null>(game.id);

  const [questionQueue, setQuestionQueue] = useState<WitsQuestion[]>(() =>
    shuffleQuestions(WITS_AND_WAGERS_QUESTIONS)
  );
  const [questionIdx, setQuestionIdx] = useState(0);
  const [categoryFilter, setCategoryFilter] = useState<string>('All');

  const [playMode, setPlayMode] = useState<WitsPlayMode>('competitive');
  const [roundNumber, setRoundNumber] = useState(1);
  const [phase, setPhase] = useState<RoundPhase>('guesses');

  const [bettors, setBettors] = useState<BettorPlayer[]>(() => buildInitialBettors(players));
  const [newBettorName, setNewBettorName] = useState('');

  const [selectedBettorId, setSelectedBettorId] = useState<string>(() =>
    players[0]?.id ?? 'ww-p1'
  );
  const [bets, setBets] = useState<PlayerBet[]>([]);
  const [extraStakeInput, setExtraStakeInput] = useState<number>(0);
  const [payoutsBanked, setPayoutsBanked] = useState<boolean>(false);

  const [coopBankroll, setCoopBankroll] = useState<number>(COOP_STARTING_BANKROLL);
  const [coopRoundsHit, setCoopRoundsHit] = useState<number>(0);
  const [coopWagerDraft, setCoopWagerDraft] = useState<number>(2);
  const [coopBet, setCoopBet] = useState<CoopTeamBet | null>(null);
  const [coopHistory, setCoopHistory] = useState<CoopRoundHistoryEntry[]>([]);
  const [coopScoreSynced, setCoopScoreSynced] = useState<boolean>(false);

  const [guestGuessDraft, setGuestGuessDraft] = useState<string>('');
  const [guestSubmittedVal, setGuestSubmittedVal] = useState<string | null>(null);
  const [guestExtraStake, setGuestExtraStake] = useState<number>(0);

  useEffect(() => {
    if (!sync.isLiveRoom || !sync.isHost || sync.members.length === 0) return;
    setBettors((prev) => {
      const existingById = new Map(prev.map((b) => [b.id, b]));
      const memberIds = new Set(sync.members.map((m) => m.id));
      const syncedMembers: BettorPlayer[] = sync.members.slice(0, 12).map((m) => {
        const old = existingById.get(m.id);
        return {
          id: m.id,
          name: m.name,
          colorId: m.colorId,
          linkedPlayerId: players.find((p) => p.id === m.id || p.name === m.name)?.id,
          chips: old?.chips ?? 0,
          guessInput: old?.guessInput ?? '',
        };
      });
      const manualExtras = prev.filter((b) => b.id.startsWith('ww-custom-') && !memberIds.has(b.id));
      return [...syncedMembers, ...manualExtras].slice(0, 12);
    });
  }, [sync.isLiveRoom, sync.isHost, sync.members, players]);

  const currentQuestion =
    questionQueue[questionIdx % questionQueue.length] ?? WITS_AND_WAGERS_QUESTIONS[0];
  const slots = useMemo(() => buildSortedVegasMat(bettors), [bettors]);
  const numericGuessCount = slots.length - 1;
  const winningSlotId = useMemo(
    () => findWinningSlotId(slots, currentQuestion.answer),
    [slots, currentQuestion.answer]
  );
  const winningSlot = slots.find((s) => s.slotId === winningSlotId);
  const selectedBettor = bettors.find((b) => b.id === selectedBettorId) ?? bettors[0];

  const roundPayouts = useMemo(() => {
    const map = new Map<string, PayoutEntry>();

    bettors.forEach((b) => {
      const isAuthor = winningSlot?.authorIds.includes(b.id) ?? false;
      const authorBonus = isAuthor ? 3 : 0;
      let betWinnings = 0;
      let lostChips = 0;

      const myBets = bets.filter((x) => x.playerId === b.id);
      myBets.forEach((bet) => {
        const totalStake = 1 + bet.extraChips;
        if (bet.slotId === winningSlotId && winningSlot) {
          betWinnings += totalStake * winningSlot.odds;
        } else {
          lostChips += bet.extraChips;
        }
      });

      map.set(b.id, {
        authorBonus,
        betWinnings,
        lostChips,
        netDelta: authorBonus + betWinnings - lostChips,
      });
    });
    return map;
  }, [bettors, bets, winningSlot, winningSlotId]);

  const gameFinished = roundNumber >= 7 && phase === 'revealed' && payoutsBanked;

  const coopRoundOutcome = useMemo(() => {
    if (!coopBet) {
      return { hit: false, netDelta: 0, chosenSlot: null as BettingSlot | null };
    }
    const chosenSlot = slots.find((s) => s.slotId === coopBet.slotId) ?? null;
    const hit = Boolean(chosenSlot && coopBet.slotId === winningSlotId);
    const netDelta = hit
      ? coopBet.wager * (chosenSlot?.odds ?? 2)
      : coopBet.isHouseBailout
        ? 0
        : -coopBet.wager;
    return { hit, netDelta, chosenSlot };
  }, [coopBet, slots, winningSlotId]);

  useEffect(() => {
    if (!sync.isLiveRoom || !sync.isHost) return;
    const isRevealed = phase === 'revealed';
    const payoutObj: Record<string, PayoutEntry> | null = isRevealed
      ? Object.fromEntries(roundPayouts.entries())
      : null;

    const publicPayload: WitsPublicState = {
      playMode,
      roundNumber,
      phase,
      question: currentQuestion.question,
      category: currentQuestion.category,
      unit: currentQuestion.unit,
      revealedAnswer: isRevealed ? currentQuestion.answer : null,
      revealedFact: isRevealed ? currentQuestion.fact : null,
      bettors: bettors.map((b) => ({
        id: b.id,
        name: b.name,
        colorId: b.colorId,
        chips: b.chips,
        hasSubmittedGuess: b.guessInput.replace(/,/g, '').trim() !== '',
      })),
      slots: phase === 'guesses' ? [] : slots,
      bets,
      coopBankroll,
      coopRoundsHit,
      coopBet,
      coopHistory,
      winningSlotId: isRevealed ? winningSlotId : null,
      payoutsBanked,
      payoutSummary: payoutObj,
      gameFinished,
    };

    sync.publishState(publicPayload);
  }, [
    sync.isLiveRoom,
    sync.isHost,
    sync.publishState,
    playMode,
    roundNumber,
    phase,
    currentQuestion.question,
    currentQuestion.category,
    currentQuestion.unit,
    currentQuestion.answer,
    currentQuestion.fact,
    bettors,
    slots,
    bets,
    coopBankroll,
    coopRoundsHit,
    coopBet,
    coopHistory,
    winningSlotId,
    payoutsBanked,
    roundPayouts,
    gameFinished,
  ]);

  useEffect(() => {
    if (!sync.isLiveRoom || !sync.isHost) return;
    sync.onAction((from, type, payload) => {
      const data = (payload ?? {}) as Record<string, unknown>;
      if (type === 'submit-guess' && phase === 'guesses') {
        const cleaned = String(data.value ?? '').replace(/,/g, '').trim();
        if (cleaned !== '' && Number.isFinite(Number(cleaned))) {
          setBettors((prev) =>
            prev.map((b) => (b.id === from.id ? { ...b, guessInput: cleaned } : b))
          );
          playClick(soundEnabled);
        }
      } else if (type === 'set-coop-bet' && playMode === 'coop' && phase === 'betting') {
        const slotId = typeof data.slotId === 'string' ? data.slotId : '';
        if (!slotId) return;
        const isBailout = coopBankroll <= 0;
        const reqWager = Math.max(1, Math.floor(Number(data.wager) || 1));
        const clampedWager = isBailout ? 1 : Math.min(coopBankroll, reqWager);
        setCoopWagerDraft(clampedWager);
        setCoopBet({ slotId, wager: clampedWager, isHouseBailout: isBailout });
        playClick(soundEnabled);
      } else if (type === 'clear-coop-bet' && playMode === 'coop' && phase === 'betting') {
        setCoopBet(null);
        playClick(soundEnabled);
      } else if (type === 'toggle-bet' && playMode === 'competitive' && phase === 'betting') {
        const slotId = typeof data.slotId === 'string' ? data.slotId : '';
        const reqExtra = Math.max(0, Math.floor(Number(data.extraChips) || 0));
        if (!slotId) return;
        const playerObj = bettors.find((b) => b.id === from.id);
        if (!playerObj) return;

        setBets((prev) => {
          const myBets = prev.filter((b) => b.playerId === from.id);
          const existingIdx = prev.findIndex(
            (b) => b.playerId === from.id && b.slotId === slotId
          );
          if (myBets.length >= 2) {
            if (existingIdx !== -1) {
              return prev.filter((_, i) => i !== existingIdx);
            }
            return prev;
          }
          const alreadyStaked = myBets.reduce((s, b) => s + b.extraChips, 0);
          const avail = Math.max(0, playerObj.chips - alreadyStaked);
          const stake = roundNumber >= 2 ? Math.min(avail, reqExtra) : 0;
          return [...prev, { playerId: from.id, slotId, extraChips: stake }];
        });
        playClick(soundEnabled);
      } else if (type === 'remove-bet' && phase === 'betting') {
        const slotId = typeof data.slotId === 'string' ? data.slotId : '';
        if (!slotId) return;
        setBets((prev) => {
          const idx = prev.findIndex((b) => b.playerId === from.id && b.slotId === slotId);
          if (idx === -1) return prev;
          return prev.filter((_, i) => i !== idx);
        });
        playClick(soundEnabled);
      } else if (type === 'clear-bets' && phase === 'betting') {
        setBets((prev) => prev.filter((b) => b.playerId !== from.id));
        playClick(soundEnabled);
      }
    });
  }, [sync, playMode, coopBankroll, phase, bettors, roundNumber, soundEnabled]);

  const viewRoundNumber = sync.isGuest ? (sync.publicState?.roundNumber ?? 1) : roundNumber;
  useEffect(() => {
    if (sync.isGuest) {
      setGuestGuessDraft('');
      setGuestSubmittedVal(null);
      setGuestExtraStake(0);
    }
  }, [viewRoundNumber, sync.isGuest]);

  const handleCategoryChange = (cat: string) => {
    setCategoryFilter(cat);
    const pool =
      cat === 'All'
        ? WITS_AND_WAGERS_QUESTIONS
        : WITS_AND_WAGERS_QUESTIONS.filter((q) => q.category === cat);
    setQuestionQueue(shuffleQuestions(pool));
    setQuestionIdx(0);
    playClick(soundEnabled);
  };

  const skipQuestion = () => {
    if (questionIdx + 1 >= questionQueue.length) {
      const pool =
        categoryFilter === 'All'
          ? WITS_AND_WAGERS_QUESTIONS
          : WITS_AND_WAGERS_QUESTIONS.filter((q) => q.category === categoryFilter);
      setQuestionQueue(shuffleQuestions(pool));
      setQuestionIdx(0);
    } else {
      setQuestionIdx((prev) => prev + 1);
    }
    playClick(soundEnabled);
  };

  const addBettor = () => {
    const trimmed = newBettorName.trim();
    if (!trimmed || bettors.length >= 12) return;
    const used = new Set(bettors.map((b) => b.colorId));
    const col =
      MARKER_COLORS.find((c) => !used.has(c.id)) ??
      MARKER_COLORS[bettors.length % MARKER_COLORS.length];
    setBettors((prev) => [
      ...prev,
      {
        id: `ww-custom-${Date.now()}`,
        name: trimmed,
        colorId: col.id,
        chips: 0,
        guessInput: '',
      },
    ]);
    setNewBettorName('');
    playClick(soundEnabled);
  };

  const removeBettor = (id: string) => {
    if (bettors.length <= 2) return;
    setBettors((prev) => prev.filter((b) => b.id !== id));
    setBets((prev) => prev.filter((b) => b.playerId !== id));
    playClick(soundEnabled);
  };

  const lockGuessesAndBuildMat = () => {
    if (numericGuessCount === 0) return;
    setBets([]);
    setCoopBet(null);
    setCoopWagerDraft(coopBankroll <= 0 ? 1 : Math.min(coopBankroll, Math.max(1, Math.min(2, coopBankroll))));
    setExtraStakeInput(0);
    setSelectedBettorId(bettors[0]?.id ?? '');
    setPhase('betting');
    playChime(soundEnabled);
  };

  const getPlayerBets = (playerId: string, betList: PlayerBet[]) =>
    betList.filter((b) => b.playerId === playerId);
  const getPlayerStakedExtra = (playerId: string, betList: PlayerBet[]) =>
    getPlayerBets(playerId, betList).reduce((sum, b) => sum + b.extraChips, 0);

  const selectCoopWagerAmount = (nextWager: number) => {
    const activeBankroll = sync.isGuest ? (sync.publicState?.coopBankroll ?? COOP_STARTING_BANKROLL) : coopBankroll;
    const isBailout = activeBankroll <= 0;
    const clamped = isBailout ? 1 : Math.max(1, Math.min(activeBankroll, Math.floor(nextWager)));
    setCoopWagerDraft(clamped);
    const activeBet = sync.isGuest ? (sync.publicState?.coopBet ?? null) : coopBet;
    if (activeBet) {
      if (sync.isGuest) {
        sync.sendAction('set-coop-bet', { slotId: activeBet.slotId, wager: clamped });
      } else {
        setCoopBet({ slotId: activeBet.slotId, wager: clamped, isHouseBailout: isBailout });
      }
    }
    playClick(soundEnabled);
  };

  const toggleTokenOnSlot = (slotId: string) => {
    const activeMode: WitsPlayMode = sync.isGuest ? (sync.publicState?.playMode ?? 'competitive') : playMode;

    if (activeMode === 'coop') {
      if (viewPhase !== 'betting') return;
      const activeBankroll = sync.isGuest ? (sync.publicState?.coopBankroll ?? COOP_STARTING_BANKROLL) : coopBankroll;
      const isBailout = activeBankroll <= 0;
      const wager = isBailout ? 1 : Math.max(1, Math.min(activeBankroll, coopWagerDraft));
      if (sync.isGuest) {
        sync.sendAction('set-coop-bet', { slotId, wager });
      } else {
        setCoopBet({ slotId, wager, isHouseBailout: isBailout });
      }
      playClick(soundEnabled);
      return;
    }

    if (sync.isGuest) {
      if (viewPhase !== 'betting') return;
      sync.sendAction('toggle-bet', { slotId, extraChips: guestExtraStake });
      setGuestExtraStake(0);
      playClick(soundEnabled);
      return;
    }

    if (!selectedBettor || phase !== 'betting') return;
    const myBets = getPlayerBets(selectedBettor.id, bets);

    const existingIdx = bets.findIndex(
      (b) => b.playerId === selectedBettor.id && b.slotId === slotId
    );
    if (myBets.length >= 2) {
      if (existingIdx !== -1) {
        setBets((prev) => prev.filter((_, i) => i !== existingIdx));
        playClick(soundEnabled);
      }
      return;
    }

    const availChips = Math.max(0, selectedBettor.chips - getPlayerStakedExtra(selectedBettor.id, bets));
    const stake = roundNumber >= 2 ? Math.min(availChips, Math.max(0, extraStakeInput)) : 0;

    setBets((prev) => [...prev, { playerId: selectedBettor.id, slotId, extraChips: stake }]);
    setExtraStakeInput(0);
    playClick(soundEnabled);
  };

  const removeSingleBet = (playerId: string, slotId: string) => {
    if (viewPhase !== 'betting') return;
    if (sync.isGuest) {
      if (sync.me?.id !== playerId) return;
      sync.sendAction('remove-bet', { slotId });
      playClick(soundEnabled);
      return;
    }
    setBets((prev) => {
      const idx = prev.findIndex((b) => b.playerId === playerId && b.slotId === slotId);
      if (idx === -1) return prev;
      return prev.filter((_, i) => i !== idx);
    });
    playClick(soundEnabled);
  };

  const clearPlayerBets = (playerId: string) => {
    if (sync.isGuest) {
      sync.sendAction('clear-bets');
      playClick(soundEnabled);
      return;
    }
    setBets((prev) => prev.filter((b) => b.playerId !== playerId));
    playClick(soundEnabled);
  };

  // Auto-bank payouts immediately on Reveal so Step 3 has ONE clean CTA: Next Round!
  const revealAnswer = () => {
    setPhase('revealed');

    if (playMode === 'coop') {
      const nextBankroll = Math.max(0, coopBankroll + coopRoundOutcome.netDelta);
      const chosenSlot = coopRoundOutcome.chosenSlot;
      const chosenLabel = !chosenSlot
        ? 'No Investment'
        : chosenSlot.isAllTooHigh
          ? 'ALL TOO HIGH'
          : `${formatNumber(chosenSlot.value!, currentQuestion.unit === 'year')} (${chosenSlot.authorNames.join(' & ')})`;

      setCoopBankroll(nextBankroll);
      if (coopRoundOutcome.hit) {
        setCoopRoundsHit((h) => h + 1);
      }
      setCoopHistory((prev) => [
        ...prev,
        {
          round: roundNumber,
          question: currentQuestion.question,
          answer: currentQuestion.answer,
          chosenSlotLabel: chosenLabel,
          odds: chosenSlot?.odds ?? 0,
          wager: coopBet?.wager ?? 0,
          hit: coopRoundOutcome.hit,
          netDelta: coopRoundOutcome.netDelta,
          bankrollAfter: nextBankroll,
        },
      ]);
      setPayoutsBanked(true);
      if (coopRoundOutcome.hit) {
        playChime(soundEnabled);
        window.setTimeout(() => playChime(soundEnabled), 240);
      } else {
        playBuzzer(soundEnabled);
      }
      return;
    }

    const awardsToSync: { playerId: string; delta: number }[] = [];
    const nextBettors = bettors.map((b) => {
      const pay = roundPayouts.get(b.id);
      const delta = pay?.netDelta ?? 0;
      const nextChips = Math.max(0, b.chips + delta);
      if (delta !== 0 && b.linkedPlayerId) {
        awardsToSync.push({ playerId: b.linkedPlayerId, delta });
      }
      return { ...b, chips: nextChips };
    });
    setBettors(nextBettors);
    awardsToSync.forEach(({ playerId, delta }) => {
      awardPoints(playerId, delta, `Wits & Ventures Rd ${roundNumber}`);
    });
    setPayoutsBanked(true);

    if (winningSlotId === 'all-too-high') {
      playBuzzer(soundEnabled);
      window.setTimeout(() => playChime(soundEnabled), 380);
    } else {
      playChime(soundEnabled);
      window.setTimeout(() => playChime(soundEnabled), 240);
    }
  };

  const startNextRound = () => {
    setRoundNumber((r) => r + 1);
    skipQuestion();
    setBettors((prev) => prev.map((b) => ({ ...b, guessInput: '' })));
    setBets([]);
    setCoopBet(null);
    setExtraStakeInput(0);
    setPayoutsBanked(false);
    setPhase('guesses');
  };

  const resetFullGame = (nextMode: WitsPlayMode = playMode) => {
    setPlayMode(nextMode);
    setRoundNumber(1);
    setBettors((prev) => prev.map((b) => ({ ...b, chips: 0, guessInput: '' })));
    setBets([]);
    setCoopBankroll(COOP_STARTING_BANKROLL);
    setCoopRoundsHit(0);
    setCoopWagerDraft(2);
    setCoopBet(null);
    setCoopHistory([]);
    setCoopScoreSynced(false);
    setExtraStakeInput(0);
    setPayoutsBanked(false);
    setPhase('guesses');
    skipQuestion();
    playClick(soundEnabled);
  };

  const submitGuestGuess = () => {
    const cleaned = guestGuessDraft.replace(/,/g, '').trim();
    if (cleaned === '' || !Number.isFinite(Number(cleaned))) return;
    sync.sendAction('submit-guess', { value: cleaned });
    setGuestSubmittedVal(cleaned);
    playChime(soundEnabled);
  };

  // === Unified View Model ===
  const ps = sync.isGuest ? sync.publicState : null;
  const viewPlayMode: WitsPlayMode = sync.isGuest ? (ps?.playMode ?? 'competitive') : playMode;
  const isCoop = viewPlayMode === 'coop';
  const viewPhase: RoundPhase = sync.isGuest ? (ps?.phase ?? 'guesses') : phase;
  const viewQuestion = sync.isGuest ? (ps?.question ?? '') : currentQuestion.question;
  const viewCategory = sync.isGuest ? (ps?.category ?? 'Trivia') : currentQuestion.category;
  const viewUnit = sync.isGuest ? ps?.unit : currentQuestion.unit;
  const viewRevealedAnswer = sync.isGuest ? (ps?.revealedAnswer ?? null) : currentQuestion.answer;
  const viewRevealedFact = sync.isGuest ? (ps?.revealedFact ?? null) : currentQuestion.fact;
  const viewBettors = sync.isGuest ? (ps?.bettors ?? []) : bettors;
  const viewSlots = sync.isGuest ? (ps?.slots ?? []) : slots;
  const viewBets = sync.isGuest ? (ps?.bets ?? []) : bets;
  const viewCoopBankroll = sync.isGuest ? (ps?.coopBankroll ?? COOP_STARTING_BANKROLL) : coopBankroll;
  const viewCoopRoundsHit = sync.isGuest ? (ps?.coopRoundsHit ?? 0) : coopRoundsHit;
  const viewCoopBet = sync.isGuest ? (ps?.coopBet ?? null) : coopBet;
  const viewCoopHistory = sync.isGuest ? (ps?.coopHistory ?? []) : coopHistory;
  const viewWinningSlotId = sync.isGuest ? (ps?.winningSlotId ?? null) : winningSlotId;
  const viewWinningSlot = viewSlots.find((s) => s.slotId === viewWinningSlotId);
  const viewGameFinished = sync.isGuest ? Boolean(ps?.gameFinished) : gameFinished;

  const viewCoopChosenSlot = viewCoopBet
    ? viewSlots.find((s) => s.slotId === viewCoopBet.slotId) ?? null
    : null;
  const viewCoopHit = Boolean(
    viewPhase === 'revealed' && viewCoopBet && viewCoopBet.slotId === viewWinningSlotId
  );
  const viewCoopDelta = !viewCoopBet
    ? 0
    : viewCoopHit
      ? viewCoopBet.wager * (viewCoopChosenSlot?.odds ?? 2)
      : viewCoopBet.isHouseBailout
        ? 0
        : -viewCoopBet.wager;
  const viewCoopRank = isCoop && viewGameFinished
    ? getCoopBankrollRank(viewCoopBankroll, viewCoopRoundsHit)
    : null;

  const sortedLeaderboard = useMemo(
    () => [...viewBettors].sort((a, b) => b.chips - a.chips),
    [viewBettors]
  );

  const guestSelfBettor =
    sync.isGuest && sync.me ? viewBettors.find((b) => b.id === sync.me?.id) ?? null : null;

  if (sync.isGuest && !ps) {
    return (
      <GuestSyncCard
        title="Syncing Wits & Ventures…"
        message="Waiting for the Host to share this round's trivia question."
      />
    );
  }

  const wizardStep = viewPhase === 'guesses' ? 0 : viewPhase === 'betting' ? 1 : 2;
  const leader = sortedLeaderboard[0];

  return (
    <div className="space-y-3">
      {/* Compact 1-Line Chips / Fund Strip */}
      <CompactScoreStrip
        left={`Rd ${Math.min(viewRoundNumber, 7)}/7`}
        items={
          isCoop
            ? [
                { label: 'Fund', value: `${viewCoopBankroll} 🪙`, tone: 'emerald' },
                { label: 'Hits', value: `${viewCoopRoundsHit}/7`, tone: 'amber' },
              ]
            : leader && leader.chips > 0
              ? sortedLeaderboard.slice(0, 3).map((b, idx) => ({
                  label: b.name,
                  value: `${b.chips}`,
                  dotColor: getMarkerColor(b.colorId).hex,
                  highlight: idx === 0,
                }))
              : [{ label: 'Players', value: viewBettors.length, tone: 'emerald' }]
        }
        right={
          viewRoundNumber === 7 ? (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-[#FEF3C7] text-[#92400E] border border-[#F59E0B]">
              FINAL RD
            </span>
          ) : undefined
        }
      />

      {/* 3-Step Wizard Bar */}
      <GameStepBar
        steps={['Guesses', 'Market Investing', 'Reveal']}
        currentStep={wizardStep}
        accentColor={game.accentColor}
        onBack={
          sync.isHost && viewPhase === 'betting'
            ? () => {
                setPhase('guesses');
                playClick(soundEnabled);
              }
            : undefined
        }
      />

      {/* 7-Round Final Champion Banner */}
      {viewGameFinished && isCoop && viewCoopRank && (
        <RoundEndCard
          eyebrow={`${viewCoopRank.badge} · 7 Rounds Complete`}
          title={viewCoopRank.title}
          detail={viewCoopRank.subtitle}
          tone="emerald"
          icon={<Trophy className="w-5 h-5" />}
          primaryAction={
            sync.isHost
              ? { label: 'Start New 7-Round Co-op', onClick: () => resetFullGame('coop'), icon: <RefreshCw className="w-4 h-4" /> }
              : undefined
          }
          waitingMessage={!sync.isHost ? 'Waiting for Host to start a new 7-round Co-op…' : undefined}
          secondaryAction={
            sync.isHost && players.length > 0 && !coopScoreSynced && viewCoopBankroll > COOP_STARTING_BANKROLL
              ? {
                  label: `Award +${Math.max(1, Math.min(5, viewCoopRoundsHit))} All`,
                  onClick: () => {
                    const bonus = Math.max(1, Math.min(5, viewCoopRoundsHit));
                    players.forEach((p) =>
                      awardPoints(p.id, bonus, `Wits & Ventures Co-op (${viewCoopRank.title})`)
                    );
                    setCoopScoreSynced(true);
                    playChime(soundEnabled);
                  },
                  icon: <Sparkles className="w-4 h-4" />,
                }
              : undefined
          }
        />
      )}

      {viewGameFinished && !isCoop && leader && (
        <RoundEndCard
          eyebrow="7 Rounds Complete"
          title={`${leader.name} Wins with ${leader.chips} Coins!`}
          tone="emerald"
          icon={<Trophy className="w-5 h-5" />}
          primaryAction={
            sync.isHost
              ? { label: 'Start New 7-Round Game', onClick: () => resetFullGame('competitive'), icon: <RefreshCw className="w-4 h-4" /> }
              : undefined
          }
          waitingMessage={!sync.isHost ? 'Waiting for Host to start a new 7-round game…' : undefined}
        />
      )}

      {/* TRIVIA QUESTION CARD */}
      <StageCard
        accentColor="#065F46"
        eyebrow={viewCategory}
        title={viewQuestion}
        hint={
          viewPhase === 'guesses'
            ? viewUnit
              ? `Everyone writes a guess (${viewUnit}) on their whiteboard — closest without going over wins.`
              : 'Everyone writes a number guess on their whiteboard — closest without going over wins.'
            : viewUnit && viewPhase !== 'revealed'
              ? `Answer in: ${viewUnit}`
              : undefined
        }
        headerAction={
          sync.isHost && phase === 'guesses' ? (
            <SecondaryButton size="sm" onClick={skipQuestion} icon={<RefreshCw className="w-3.5 h-3.5" />}>
              Skip
            </SecondaryButton>
          ) : undefined
        }
      >
        {viewPhase === 'revealed' && viewRevealedAnswer !== null && (
          <div className="rounded-xl bg-[#ECFDF5] border-2 border-[#059669] p-4 text-center">
            <span className="text-[10px] font-extrabold uppercase tracking-widest text-[#065F46]">
              Verified Answer
            </span>
            <div className="font-display text-3xl sm:text-4xl font-extrabold text-[#1F2430] mt-0.5 tabular-nums">
              {formatNumber(viewRevealedAnswer, viewUnit === 'year')}
              {viewUnit === '%' ? (
                <span className="text-2xl sm:text-3xl font-bold text-[#047857]">%</span>
              ) : viewUnit && viewUnit !== 'year' ? (
                <>
                  {' '}
                  <span className="text-base font-sans font-bold text-[#047857]">{viewUnit}</span>
                </>
              ) : null}
            </div>
            {viewRevealedFact && (
              <p className="mt-1.5 text-xs text-[#1F2430] inline-flex items-start gap-1">
                <Info className="w-3.5 h-3.5 text-[#059669] shrink-0 mt-0.5" />
                <span>{viewRevealedFact}</span>
              </p>
            )}
          </div>
        )}

        {/* STEP 1: CLEAN NUMERIC GUESS LIST (Static player labels + white number inputs!) */}
        {viewPhase === 'guesses' && (
          sync.isGuest ? (
            <div className="space-y-3 pt-1">
              <div className="flex gap-2">
                <input
                  type="number"
                  step="any"
                  value={guestGuessDraft}
                  onChange={(e) => setGuestGuessDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') submitGuestGuess();
                  }}
                  placeholder={viewUnit ? `Enter ${viewUnit}…` : 'Your number…'}
                  aria-label="Your numerical guess"
                  className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl border-2 border-[#D3C9B8] bg-white text-[#1F2430] text-base font-extrabold tabular-nums focus:outline-none focus:ring-2 focus:ring-[#059669]"
                />
                <PrimaryButton
                  tone="emerald"
                  disabled={guestGuessDraft.trim() === ''}
                  onClick={submitGuestGuess}
                  icon={<Send className="w-4 h-4" />}
                >
                  Send
                </PrimaryButton>
              </div>

              {guestSubmittedVal !== null && (
                <div className="text-center">
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-extrabold bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Sent: {guestSubmittedVal}
                  </span>
                </div>
              )}

              <div className="flex flex-wrap justify-center gap-1.5">
                {(ps?.bettors ?? []).map((b) => (
                  <span
                    key={b.id}
                    className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${
                      b.hasSubmittedGuess
                        ? 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]'
                        : 'bg-[#FAF7F2] text-[#525B6E] border-[#E5DFD3]'
                    }`}
                  >
                    {b.name} {b.hasSubmittedGuess ? '✓' : '…'}
                  </span>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-3 pt-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {bettors.map((b) => {
                  const col = getMarkerColor(b.colorId);
                  return (
                    <div
                      key={b.id}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#E5DFD3]"
                    >
                      <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: col.hex }} />
                      <span className="font-bold text-sm text-[#1F2430] truncate min-w-[76px] max-w-[110px]">
                        {b.name}
                      </span>
                      <input
                        type="number"
                        step="any"
                        value={b.guessInput}
                        onChange={(e) => {
                          const val = e.target.value;
                          setBettors((prev) =>
                            prev.map((x) => (x.id === b.id ? { ...x, guessInput: val } : x))
                          );
                        }}
                        placeholder={viewUnit ? `${viewUnit}…` : 'Guess…'}
                        aria-label={`${b.name}'s guess`}
                        className="flex-1 min-w-0 px-3 py-1.5 rounded-lg border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-extrabold tabular-nums focus:outline-none focus:ring-2 focus:ring-[#059669]"
                      />
                    </div>
                  );
                })}
              </div>

              <PrimaryButton
                fullWidth
                size="lg"
                tone="emerald"
                disabled={numericGuessCount === 0}
                onClick={lockGuessesAndBuildMat}
                icon={<Sparkles className="w-5 h-5" />}
              >
                Open Market Board ({numericGuessCount} Ready)
              </PrimaryButton>
            </div>
          )
        )}
      </StageCard>

      {/* STEP 2 & 3: LIVE SORTED MARKET BOARD */}
      {viewPhase !== 'guesses' && (
        <div className="space-y-3">
          <div className="rounded-2xl bg-[#064E3B] border-2 border-[#D97706] p-3 sm:p-4 shadow-md space-y-2.5">
            <div className="flex items-center justify-between gap-2 text-white">
              <div className="min-w-0">
                <span className="text-[10px] font-extrabold uppercase tracking-widest text-[#FDE68A] block truncate">
                  Closest Without Going Over Wins
                </span>
                <h3 className="font-display text-lg sm:text-xl font-extrabold text-white leading-tight">
                  Market Board
                </h3>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <ShowTableButton
                  title={`Wits & Ventures · Round ${Math.min(viewRoundNumber, 7)}`}
                  subtitle={viewQuestion}
                  accentColor="#065F46"
                >
                  <div className="bg-[#064E3B] rounded-3xl border-2 border-[#D97706] p-4 sm:p-6 space-y-4 shadow-lg">
                    <div className="text-center space-y-1">
                      <p className="text-xs font-extrabold uppercase tracking-widest text-[#FDE68A]">
                        Closest Without Going Over Wins
                      </p>
                      <h3 className="font-display text-lg sm:text-2xl font-extrabold text-white leading-snug">
                        {viewQuestion}
                      </h3>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
                      {viewSlots.map((slot) => {
                        const isWinner = viewPhase === 'revealed' && slot.slotId === viewWinningSlotId;
                        const oddsBadgeBg =
                          slot.odds === 6
                            ? '#BE123C'
                            : slot.odds === 5
                              ? '#7C3AED'
                              : slot.odds === 4
                                ? '#1D4ED8'
                                : slot.odds === 3
                                  ? '#B45309'
                                  : '#047857';
                        return (
                          <div
                            key={slot.slotId}
                            className={`rounded-2xl p-3.5 border-2 flex flex-col justify-between ${
                              isWinner
                                ? 'bg-[#FEF3C7] border-[#F59E0B]'
                                : 'bg-white border-[#D3C9B8]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1.5">
                              <span
                                className="px-2 py-0.5 rounded-full text-xs font-extrabold text-white"
                                style={{ backgroundColor: oddsBadgeBg }}
                              >
                                {slot.odds}×
                              </span>
                              {isWinner && (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-[#047857] text-white">
                                  WIN
                                </span>
                              )}
                            </div>
                            <div className="mt-2">
                              {slot.isAllTooHigh ? (
                                <div className="font-display text-lg sm:text-xl font-extrabold text-[#9F1239] leading-tight">
                                  ALL TOO HIGH
                                </div>
                              ) : (
                                <>
                                  <div className="font-display text-2xl sm:text-3xl font-extrabold text-[#1F2430] tabular-nums leading-tight">
                                    {formatNumber(slot.value!, viewUnit === 'year')}
                                  </div>
                                  <div className="text-xs font-bold text-[#525B6E] truncate mt-0.5">
                                    {slot.authorNames.join(' & ')}
                                  </div>
                                </>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </ShowTableButton>
                {sync.isHost && viewPhase === 'betting' && (
                  <SecondaryButton
                    size="sm"
                    className="whitespace-nowrap"
                    onClick={() => {
                      setPhase('guesses');
                      playClick(soundEnabled);
                    }}
                  >
                    Edit Guesses
                  </SecondaryButton>
                )}
              </div>
            </div>

            {/* CO-OP WAGER CONTROLS (Moved ABOVE Grid for immediate reachability!) */}
            {viewPhase === 'betting' && isCoop && (
              <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] p-2.5 space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-extrabold text-[#065F46]">
                    Group Investment (Fund: {viewCoopBankroll})
                  </span>
                  {viewCoopBet && (
                    <button
                      type="button"
                      onClick={() => {
                        if (sync.isGuest) sync.sendAction('clear-coop-bet');
                        else setCoopBet(null);
                        playClick(soundEnabled);
                      }}
                      className="font-bold text-[#BE123C] hover:underline"
                    >
                      Clear
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {[1, 2, 3, 5].map((amt) => {
                    const isBailoutOne = viewCoopBankroll <= 0 && amt === 1;
                    const disabled = !isBailoutOne && amt > viewCoopBankroll;
                    const activeWager = viewCoopBet?.wager ?? coopWagerDraft;
                    const active = activeWager === amt && !disabled;
                    return (
                      <button
                        key={amt}
                        type="button"
                        disabled={disabled}
                        onClick={() => selectCoopWagerAmount(amt)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-extrabold border transition disabled:opacity-40 ${
                          active
                            ? 'bg-[#047857] text-white border-[#047857]'
                            : 'bg-white text-[#1F2430] border-[#D3C9B8]'
                        }`}
                      >
                        {isBailoutOne ? '1 Free' : `${amt}`}
                      </button>
                    );
                  })}
                  {viewCoopBankroll > 0 && (
                    <>
                      <button
                        type="button"
                        onClick={() => selectCoopWagerAmount(Math.max(1, Math.round(viewCoopBankroll * 0.5)))}
                        className="px-2.5 py-1 rounded-lg text-xs font-extrabold bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]"
                      >
                        Half ({Math.max(1, Math.round(viewCoopBankroll * 0.5))})
                      </button>
                      <button
                        type="button"
                        onClick={() => selectCoopWagerAmount(viewCoopBankroll)}
                        className="px-2.5 py-1 rounded-lg text-xs font-extrabold bg-[#FEF3C7] text-[#92400E] border border-[#F59E0B]"
                      >
                        All-In ({viewCoopBankroll})
                      </button>
                    </>
                  )}
                </div>
              </div>
            )}

            {/* COMPETITIVE INVESTOR SELECTOR (Host — Moved ABOVE Grid!) */}
            {viewPhase === 'betting' && !isCoop && sync.isHost && selectedBettor && (
              <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] p-2.5 space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-extrabold text-[#1F2430]">
                    Investor → Tap 1–2 Tiles Below
                  </span>
                  <button
                    type="button"
                    onClick={() => clearPlayerBets(selectedBettor.id)}
                    className="font-bold text-[#BE123C] hover:underline whitespace-nowrap"
                  >
                    Clear {selectedBettor.name}
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {bettors.map((b) => {
                    const col = getMarkerColor(b.colorId);
                    const count = getPlayerBets(b.id, bets).length;
                    const active = b.id === selectedBettor.id;
                    return (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => {
                          setSelectedBettorId(b.id);
                          setExtraStakeInput(0);
                          playClick(soundEnabled);
                        }}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-extrabold border transition ${
                          active ? 'text-white' : 'bg-white text-[#1F2430] border-[#D3C9B8]'
                        }`}
                        style={
                          active
                            ? { backgroundColor: col.buttonBg, borderColor: col.buttonBg }
                            : undefined
                        }
                      >
                        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: active ? '#FFF' : col.hex }} />
                        {b.name} ({count}/2)
                      </button>
                    );
                  })}
                </div>

                {roundNumber >= 2 && selectedBettor.chips > 0 && (
                  <div className="flex flex-wrap items-center gap-2 pt-1.5 border-t border-[#E5DFD3] text-xs">
                    <span className="font-bold text-[#525B6E]">
                      Extra coins (Avail: {Math.max(0, selectedBettor.chips - getPlayerStakedExtra(selectedBettor.id, bets))}):
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={Math.max(0, selectedBettor.chips - getPlayerStakedExtra(selectedBettor.id, bets))}
                      value={extraStakeInput}
                      onChange={(e) => {
                        const avail = Math.max(0, selectedBettor.chips - getPlayerStakedExtra(selectedBettor.id, bets));
                        setExtraStakeInput(Math.min(avail, Math.max(0, Math.floor(Number(e.target.value) || 0))));
                      }}
                      aria-label="Extra coins"
                      className="w-16 px-2 py-1 rounded-lg border border-[#D3C9B8] bg-white text-[#1F2430] text-xs font-extrabold tabular-nums"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setExtraStakeInput(Math.max(0, selectedBettor.chips - getPlayerStakedExtra(selectedBettor.id, bets)))
                      }
                      className="px-2 py-1 rounded-lg text-xs font-extrabold bg-[#FEF3C7] text-[#92400E] border border-[#F59E0B]"
                    >
                      Max
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* COMPETITIVE INVESTOR CONTROLS (Guest — Moved ABOVE Grid!) */}
            {viewPhase === 'betting' && !isCoop && sync.isGuest && guestSelfBettor && (
              <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] p-2.5 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-extrabold text-[#1F2430]">
                    Tap Tiles to Invest ({getPlayerBets(guestSelfBettor.id, viewBets).length}/2)
                  </span>
                  <button
                    type="button"
                    onClick={() => clearPlayerBets(guestSelfBettor.id)}
                    className="font-bold text-[#BE123C] hover:underline"
                  >
                    Clear
                  </button>
                </div>
                {viewRoundNumber >= 2 && guestSelfBettor.chips > 0 && (
                  <div className="flex flex-wrap items-center gap-2 pt-1.5 border-t border-[#E5DFD3]">
                    <span className="font-bold text-[#525B6E]">
                      Extra coins ({Math.max(0, guestSelfBettor.chips - getPlayerStakedExtra(guestSelfBettor.id, viewBets))} avail):
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={Math.max(0, guestSelfBettor.chips - getPlayerStakedExtra(guestSelfBettor.id, viewBets))}
                      value={guestExtraStake}
                      onChange={(e) => {
                        const avail = Math.max(0, guestSelfBettor.chips - getPlayerStakedExtra(guestSelfBettor.id, viewBets));
                        setGuestExtraStake(Math.min(avail, Math.max(0, Math.floor(Number(e.target.value) || 0))));
                      }}
                      className="w-16 px-2 py-1 rounded-lg border border-[#D3C9B8] bg-white text-[#1F2430] text-xs font-extrabold tabular-nums"
                    />
                  </div>
                )}
              </div>
            )}

            {/* Compact Sorted Odds Slots Grid (~80-84px tiles!) */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
              {viewSlots.map((slot) => {
                const isWinner = viewPhase === 'revealed' && slot.slotId === viewWinningSlotId;
                const isCoopSelected = isCoop && viewCoopBet?.slotId === slot.slotId;
                const slotBets = viewBets.filter((b) => b.slotId === slot.slotId);
                const oddsBadgeBg =
                  slot.odds === 6
                    ? '#BE123C'
                    : slot.odds === 5
                      ? '#7C3AED'
                      : slot.odds === 4
                        ? '#1D4ED8'
                        : slot.odds === 3
                          ? '#B45309'
                          : '#047857';

                return (
                  <button
                    key={slot.slotId}
                    type="button"
                    disabled={viewPhase !== 'betting'}
                    onClick={() => toggleTokenOnSlot(slot.slotId)}
                    className={`relative rounded-xl px-2.5 py-2 text-left border-2 transition flex flex-col justify-between min-h-[78px] ${
                      isWinner
                        ? 'bg-[#FEF3C7] border-[#F59E0B] ring-2 ring-[#FDE68A]'
                        : isCoopSelected
                          ? 'bg-[#ECFDF5] border-[#059669] ring-2 ring-[#6EE7B7]'
                          : viewPhase === 'betting'
                            ? 'bg-white border-[#D3C9B8] hover:border-[#F59E0B] cursor-pointer'
                            : 'bg-white/95 border-[#D3C9B8] opacity-85'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-1">
                        {slot.isAllTooHigh ? (
                          <span className="font-display text-xs sm:text-sm font-extrabold text-[#9F1239] leading-tight">
                            ALL TOO HIGH
                          </span>
                        ) : (
                          <span className="font-display text-base sm:text-xl font-extrabold text-[#1F2430] tabular-nums leading-tight break-all">
                            {formatNumber(slot.value!, viewUnit === 'year')}
                          </span>
                        )}
                        <div className="flex items-center gap-1 shrink-0">
                          {isWinner && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[9px] font-extrabold bg-[#047857] text-white">
                              <CheckCircle2 className="w-2.5 h-2.5" /> WIN
                            </span>
                          )}
                          <span
                            className="px-1.5 py-0.5 rounded-full text-[10px] font-extrabold text-white"
                            style={{ backgroundColor: oddsBadgeBg }}
                          >
                            {slot.odds}×
                          </span>
                        </div>
                      </div>

                      {!slot.isAllTooHigh && (
                        <div className="text-[11px] font-bold text-[#525B6E] truncate leading-tight mt-0.5">
                          {slot.authorNames.join(' & ')}
                        </div>
                      )}
                    </div>

                    <div className="mt-1.5 pt-1 border-t border-[#E5DFD3] flex flex-wrap gap-1 min-h-[18px]">
                      {isCoop ? (
                        isCoopSelected && viewCoopBet ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-[#047857] text-white">
                            <Coins className="w-3 h-3 text-[#FDE047]" />
                            {viewCoopBet.wager} → +{viewCoopBet.wager * slot.odds}
                          </span>
                        ) : (
                          <span className="text-[10px] font-semibold text-[#525B6E]">
                            {viewPhase === 'betting' ? 'Tap to back' : '—'}
                          </span>
                        )
                      ) : slotBets.length === 0 ? (
                        <span className="text-[10px] font-semibold text-[#525B6E]">
                          {viewPhase === 'betting' ? 'Tap to invest' : '—'}
                        </span>
                      ) : (
                        slotBets.map((bet, idx) => {
                          const p = viewBettors.find((b) => b.id === bet.playerId);
                          const col = getMarkerColor(p?.colorId);
                          const canRemove =
                            viewPhase === 'betting' && (sync.isHost || sync.me?.id === bet.playerId);
                          return (
                            <span
                              key={`${bet.playerId}-${idx}`}
                              role={canRemove ? 'button' : undefined}
                              tabIndex={canRemove ? 0 : undefined}
                              onClick={(e) => {
                                if (!canRemove) return;
                                e.stopPropagation();
                                removeSingleBet(bet.playerId, slot.slotId);
                              }}
                              onKeyDown={(e) => {
                                if (!canRemove) return;
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  removeSingleBet(bet.playerId, slot.slotId);
                                }
                              }}
                              className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-extrabold text-white ${
                                canRemove ? 'cursor-pointer hover:brightness-90' : ''
                              }`}
                              style={{ backgroundColor: col.buttonBg }}
                            >
                              {p?.name.split(' ')[0]}
                              {bet.extraChips > 0 ? `+${bet.extraChips}` : ''}
                              {canRemove && <span className="opacity-80">×</span>}
                            </span>
                          );
                        })
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* REVEAL CTA (Host) */}
            {sync.isHost && viewPhase === 'betting' && (
              <button
                type="button"
                onClick={revealAnswer}
                className="w-full inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-extrabold text-base text-[#1F2430] bg-[#FDE047] hover:bg-[#FACC15] border-2 border-[#CA8A04] shadow-md transition active:scale-[0.985]"
              >
                <Eye className="w-5 h-5" />
                Reveal Answer &amp; Payouts
              </button>
            )}
          </div>

          {/* STEP 3: AUTO-BANKED PAYOUT LEDGER + SINGLE NEXT ROUND CTA */}
          {viewPhase === 'revealed' && !viewGameFinished && (
            <RoundEndCard
              hideHallOfFame
              eyebrow={`Round ${viewRoundNumber} Payouts Banked`}
              title={
                viewWinningSlot?.isAllTooHigh
                  ? 'ALL TOO HIGH (6×) Wins!'
                  : viewWinningSlot
                    ? `${formatNumber(viewWinningSlot.value!, viewUnit === 'year')} (${viewWinningSlot.odds}×) Wins!`
                    : 'Round Complete'
              }
              detail={
                viewWinningSlot && !viewWinningSlot.isAllTooHigh
                  ? `By ${viewWinningSlot.authorNames.join(' & ')}`
                  : undefined
              }
              tone={isCoop ? (viewCoopHit ? 'emerald' : 'coral') : 'emerald'}
              primaryAction={
                sync.isHost
                  ? {
                      label: `Next Round (${roundNumber + 1}/7)`,
                      onClick: startNextRound,
                      icon: <RefreshCw className="w-4 h-4" />,
                      tone: 'cobalt',
                    }
                  : undefined
              }
              waitingMessage={
                !sync.isHost
                  ? `Waiting for Host to start Round ${Math.min(viewRoundNumber + 1, 7)}…`
                  : undefined
              }
            >
              {isCoop ? (
                <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] px-3.5 py-2.5 flex items-center justify-between text-xs font-bold">
                  <span className="text-[#1F2430]">
                    {!viewCoopBet
                      ? 'No investment placed'
                      : viewCoopHit
                        ? `Hit at ${viewCoopChosenSlot?.odds ?? 2}×!`
                        : `Missed (${viewCoopBet.wager} coins)`}
                  </span>
                  <span
                    className={`font-display text-xl font-extrabold tabular-nums ${
                      viewCoopDelta > 0
                        ? 'text-[#047857]'
                        : viewCoopDelta < 0
                          ? 'text-[#BE123C]'
                          : 'text-[#525B6E]'
                    }`}
                  >
                    {viewCoopDelta > 0 ? `+${viewCoopDelta}` : viewCoopDelta}
                  </span>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {viewBettors.map((b) => {
                    const pay = sync.isGuest ? ps?.payoutSummary?.[b.id] : roundPayouts.get(b.id);
                    const col = getMarkerColor(b.colorId);
                    if (!pay) return null;
                    return (
                      <div
                        key={b.id}
                        className="rounded-xl px-2.5 py-2 bg-[#FAF7F2] border border-[#E5DFD3] flex items-center justify-between gap-1.5"
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: col.hex }} />
                          <span className="font-bold text-xs text-[#1F2430] truncate">{b.name}</span>
                        </div>
                        <span
                          className={`font-display text-base font-extrabold tabular-nums shrink-0 ${
                            pay.netDelta > 0
                              ? 'text-[#047857]'
                              : pay.netDelta < 0
                                ? 'text-[#BE123C]'
                                : 'text-[#525B6E]'
                          }`}
                        >
                          {pay.netDelta > 0 ? `+${pay.netDelta}` : pay.netDelta}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </RoundEndCard>
          )}
        </div>
      )}

      {/* COLLAPSIBLE CO-OP HISTORY */}
      {isCoop && viewCoopHistory.length > 0 && (
        <CollapsiblePanel
          title="Group Fund History"
          badge={`${viewCoopHistory.length}/7`}
          icon={<Coins className="w-4 h-4 text-[#D97706]" />}
        >
          <div className="space-y-1.5">
            {viewCoopHistory.map((h) => (
              <div
                key={h.round}
                className={`px-3 py-2 rounded-xl border text-xs flex items-center justify-between gap-2 ${
                  h.hit ? 'bg-[#ECFDF5] border-[#A7F3D0]' : 'bg-[#FAF7F2] border-[#E5DFD3]'
                }`}
              >
                <span className="font-bold text-[#1F2430] truncate">
                  Rd {h.round}: {h.chosenSlotLabel}
                </span>
                <span
                  className={`font-extrabold tabular-nums shrink-0 ${
                    h.netDelta < 0
                      ? 'text-[#BE123C]'
                      : h.netDelta > 0
                        ? 'text-[#047857]'
                        : 'text-[#525B6E]'
                  }`}
                >
                  {h.netDelta > 0 ? `+${h.netDelta}` : h.netDelta} ({h.bankrollAfter})
                </span>
              </div>
            ))}
          </div>
        </CollapsiblePanel>
      )}

      {/* COLLAPSED OPTIONS DISCLOSURE */}
      {sync.isHost && (
        <OptionsDisclosure
          label="Options"
          summary={[
            isCoop ? 'Co-op' : 'Classic',
            categoryFilter === 'All' ? 'All Topics' : categoryFilter,
            `${bettors.length} Players`,
          ]}
        >
          <ChoicePills
            label="Play Mode"
            options={[
              { value: 'competitive', label: 'Classic Competitive' },
              { value: 'coop', label: 'Co-op Group Fund' },
            ]}
            value={playMode}
            onChange={(m) => resetFullGame(m as WitsPlayMode)}
            accentColor="#047857"
            size="sm"
          />

          <ChoicePills
            label="Trivia Topic"
            options={CATEGORY_OPTIONS}
            value={categoryFilter}
            onChange={handleCategoryChange}
            accentColor="#047857"
            size="sm"
          />

          <div className="space-y-2 pt-2 border-t border-[#EDE7DC]">
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E]">
              Players ({bettors.length})
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {bettors.map((b) => (
                <div key={b.id} className="flex items-center gap-1.5">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: getMarkerColor(b.colorId).hex }}
                  />
                  <input
                    type="text"
                    value={b.name}
                    onChange={(e) => {
                      const val = e.target.value;
                      setBettors((prev) =>
                        prev.map((x) => (x.id === b.id ? { ...x, name: val } : x))
                      );
                    }}
                    aria-label="Player name"
                    className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-[#D3C9B8] bg-white text-[#1F2430] text-xs font-bold"
                  />
                  {bettors.length > 2 && !sync.members.some((m) => m.id === b.id) && (
                    <button
                      type="button"
                      onClick={() => removeBettor(b.id)}
                      className="p-1 text-[#64748B] hover:text-[#BE123C]"
                      aria-label={`Remove ${b.name}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
            {bettors.length < 12 && (
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={newBettorName}
                  onChange={(e) => setNewBettorName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') addBettor();
                  }}
                  placeholder="Add player (up to 12)…"
                  className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-[#D3C9B8] bg-white text-[#1F2430] text-xs font-semibold"
                />
                <PrimaryButton size="sm" tone="ink" onClick={addBettor} icon={<Plus className="w-3.5 h-3.5" />}>
                  Add
                </PrimaryButton>
              </div>
            )}
          </div>

          <div className="pt-1">
            <ConfirmButton
              label="New 7-Rd Game"
              confirmLabel="Confirm New Game?"
              onConfirm={() => resetFullGame()}
              icon={<RefreshCw className="w-3.5 h-3.5" />}
            />
          </div>
        </OptionsDisclosure>
      )}
    </div>
  );
};

export default WitsAndWagersCompanion;
