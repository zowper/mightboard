import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Coins,
  Eye,
  Info,
  Plus,
  Radio,
  RefreshCw,
  Send,
  Sparkles,
  Timer as TimerIcon,
  Trash2,
  Trophy,
} from 'lucide-react';
import type { GameCompanionProps, MarkerColorId } from '../../types/game';
import { useGameSync } from '../../hooks/useGameSync';
import { playBuzzer, playChime, playClick } from '../../utils/audio';
import { getMarkerColor, MARKER_COLORS } from '../../utils/colors';
import {
  WITS_AND_WAGERS_QUESTIONS,
  type WitsQuestion,
} from '../data/wits-and-wagers';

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
      title: 'House Breakers! 💎',
      badge: 'LEGENDARY TABLE',
      subtitle: `Turned 10 chips into ${bankroll} with ${roundsHit}/7 hits — the Vegas pit boss just locked the vault!`,
    };
  }
  if (bankroll >= 75) {
    return {
      title: 'Trivia Sharks! 🦈',
      badge: 'MASTER ODDS READERS',
      subtitle: `Stacked ${bankroll} chips across ${roundsHit}/7 hits — razor-sharp instincts and bold wagers!`,
    };
  }
  if (bankroll >= 35) {
    return {
      title: 'High Rollers! 🎰',
      badge: 'BIG WINNERS',
      subtitle: `Finished strong at ${bankroll} chips (${roundsHit}/7 hits) — you owned the emerald baize tonight!`,
    };
  }
  if (bankroll >= 15) {
    return {
      title: 'Vegas Regulars! 🎲',
      badge: 'PROFITABLE NIGHT',
      subtitle: `Walked away up at ${bankroll} chips (${roundsHit}/7 hits) — steady hands and smart calls!`,
    };
  }
  return {
    title: 'Penny Slot Rookies! 🪙',
    badge: 'HOUSE WINS THIS ONE',
    subtitle: `Ended at ${bankroll} chips (${roundsHit}/7 hits) — tough bounces! Shuffle up and run it back!`,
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
  odds: number; // 2, 3, 4, 5, or 6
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
  /** Populated in 'betting' & 'revealed' phases (keeps guesses secret during 'guesses' phase!) */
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
      // Official Wits & Wagers rule: with an even number of unique guesses,
      // skip the 2:1 center slot and start the two middle guesses at 3:1!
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

const WitsAndWagersCompanion: React.FC<GameCompanionProps> = ({
  game,
  players,
  awardPoints,
  openScorekeeper,
  openTimer,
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

  // Betting mat state (Competitive)
  const [selectedBettorId, setSelectedBettorId] = useState<string>(() =>
    players[0]?.id ?? 'ww-p1'
  );
  const [bets, setBets] = useState<PlayerBet[]>([]);
  const [extraStakeInput, setExtraStakeInput] = useState<number>(0);
  const [payoutsBanked, setPayoutsBanked] = useState<boolean>(false);

  // Co-op Group Bankroll state
  const [coopBankroll, setCoopBankroll] = useState<number>(COOP_STARTING_BANKROLL);
  const [coopRoundsHit, setCoopRoundsHit] = useState<number>(0);
  const [coopWagerDraft, setCoopWagerDraft] = useState<number>(2);
  const [coopBet, setCoopBet] = useState<CoopTeamBet | null>(null);
  const [coopHistory, setCoopHistory] = useState<CoopRoundHistoryEntry[]>([]);
  const [coopScoreSynced, setCoopScoreSynced] = useState<boolean>(false);

  // Guest local guess submission & bet stake controls
  const [guestGuessDraft, setGuestGuessDraft] = useState<string>('');
  const [guestSubmittedVal, setGuestSubmittedVal] = useState<string | null>(null);
  const [guestExtraStake, setGuestExtraStake] = useState<number>(0);

  // Sync connected room members into bettors when Hosting a Live Table (preserving manual players + chips + guesses!)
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
      // Preserve any custom manual players Host added
      const manualExtras = prev.filter((b) => b.id.startsWith('ww-custom-') && !memberIds.has(b.id));
      return [...syncedMembers, ...manualExtras].slice(0, 12);
    });
  }, [sync.isLiveRoom, sync.isHost, sync.members, players]);

  const categories = useMemo(
    () => [
      'All',
      'Sports & Games',
      'Science & Nature',
      'History & Firsts',
      'Pop Culture',
      'Food & Drink',
      'Geography & Records',
      'Holiday & Fun',
    ],
    []
  );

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

  // Host publishes live public table state (strictly hiding answer/fact until 'revealed'!)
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

  // Host handles Guest actions: submit-guess, toggle-bet, clear-bets, set-coop-bet!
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

  // Reset Guest local guess draft when round changes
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

  const revealAnswer = () => {
    setPhase('revealed');
    setPayoutsBanked(false);
    if (winningSlotId === 'all-too-high') {
      playBuzzer(soundEnabled);
      window.setTimeout(() => playChime(soundEnabled), 380);
    } else {
      playChime(soundEnabled);
      window.setTimeout(() => playChime(soundEnabled), 240);
    }
  };

  const bankChipsAndSync = () => {
    if (payoutsBanked) return;

    if (playMode === 'coop') {
      const nextBankroll = Math.max(0, coopBankroll + coopRoundOutcome.netDelta);
      const chosenSlot = coopRoundOutcome.chosenSlot;
      const chosenLabel = !chosenSlot
        ? 'No Bet'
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
      if (coopRoundOutcome.hit) playChime(soundEnabled);
      else playBuzzer(soundEnabled);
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
      awardPoints(playerId, delta, `Wits & Wagers Rd ${roundNumber}`);
    });
    setPayoutsBanked(true);
    playChime(soundEnabled);
  };

  const startNextRound = () => {
    if (!payoutsBanked && phase === 'revealed') {
      bankChipsAndSync();
    }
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
  const viewPayoutsBanked = sync.isGuest ? Boolean(ps?.payoutsBanked) : payoutsBanked;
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
      <div className="cardstock-card rounded-3xl p-8 text-center space-y-2">
        <Radio className="w-8 h-8 text-[#059669] mx-auto animate-pulse" />
        <h3 className="font-display text-2xl font-extrabold text-[#1F2430]">
          Syncing Wits &amp; Wagers Casino…
        </h3>
        <p className="text-sm text-[#525B6E]">
          Connected to Live Table <span className="font-mono font-bold">{sync.roomCode}</span>. Waiting for Host’s trivia question!
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Casino Header & 7-Round Progress + Mode Toggle + Chip Leaderboard / Group Bankroll */}
      <div className="cardstock-card rounded-2xl p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          {sync.isHost ? (
            <div className="flex items-center gap-1.5 bg-[#FAF7F2] p-1 rounded-xl border border-[#E5DFD3]">
              <button
                type="button"
                onClick={() => resetFullGame('competitive')}
                className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition ${
                  !isCoop
                    ? 'bg-[#047857] text-white shadow-sm'
                    : 'text-[#525B6E] hover:text-[#1F2430]'
                }`}
              >
                Classic Competitive
              </button>
              <button
                type="button"
                onClick={() => resetFullGame('coop')}
                className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition ${
                  isCoop
                    ? 'bg-[#047857] text-white shadow-sm'
                    : 'text-[#525B6E] hover:text-[#1F2430]'
                }`}
              >
                Co-op: Group Bankroll
              </button>
            </div>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
              {isCoop ? '🎰 Co-op: Group Bankroll' : '🎲 Classic Competitive'}
            </span>
          )}

          <div className="flex items-center gap-2">
            {sync.isHost && (
              <button
                type="button"
                onClick={() => openTimer(30, false)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0] hover:bg-[#D1FAE5]"
              >
                <TimerIcon className="w-3.5 h-3.5" />
                30s Bet Timer
              </button>
            )}
            <button
              type="button"
              onClick={openScorekeeper}
              className="text-xs font-bold text-[#1D4ED8] hover:underline"
            >
              Scorekeeper
            </button>
            {sync.isHost && (
              <button
                type="button"
                onClick={() => resetFullGame()}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-white border border-[#D3C9B8] text-[#1F2430] hover:bg-[#F5EFE6]"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                New 7-Rd Game
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
            Round {Math.min(viewRoundNumber, 7)} of 7
          </span>
          {sync.isLiveRoom && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-[#F0FDFA] text-[#0F766E] border border-[#99F6E4]">
              <Radio className="w-3.5 h-3.5" /> Live Table {sync.roomCode}
            </span>
          )}
          {viewRoundNumber === 7 && (
            <span className="px-2.5 py-1 rounded-full text-xs font-extrabold bg-[#FEF3C7] text-[#92400E] border border-[#F59E0B]">
              FINAL ROUND — GO ALL-IN!
            </span>
          )}
        </div>

        {/* Category Filter Pills (Host only) */}
        {sync.isHost && (
          <div className="flex flex-wrap gap-1.5">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => handleCategoryChange(cat)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition ${
                  categoryFilter === cat
                    ? 'bg-[#047857] text-white border-[#047857]'
                    : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#F5EFE6]'
                }`}
              >
                {cat === 'All' ? `All (${WITS_AND_WAGERS_QUESTIONS.length})` : cat}
              </button>
            ))}
          </div>
        )}

        {/* Live Chip Stacks Strip (Competitive) OR Group Bankroll Dashboard (Co-op) */}
        {isCoop ? (
          <div className="grid grid-cols-3 gap-2.5 text-center pt-1">
            <div className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] p-3">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#065F46]">
                Group Bankroll
              </div>
              <div className="font-display text-3xl font-extrabold text-[#1F2430] tabular-nums inline-flex items-center justify-center gap-1.5 mt-0.5">
                <Coins className="w-5 h-5 text-[#D97706]" />
                {viewCoopBankroll}
              </div>
            </div>
            <div className="rounded-xl bg-[#FFFBEB] border border-[#FDE68A] p-3">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#92400E]">
                Rounds Hit
              </div>
              <div className="font-display text-3xl font-extrabold text-[#1F2430] tabular-nums mt-0.5">
                {viewCoopRoundsHit} / 7
              </div>
            </div>
            <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] p-3">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E]">
                Net Profit
              </div>
              <div
                className={`font-display text-2xl sm:text-3xl font-extrabold tabular-nums mt-0.5 ${
                  viewCoopBankroll - COOP_STARTING_BANKROLL >= 0
                    ? 'text-[#047857]'
                    : 'text-[#BE123C]'
                }`}
              >
                {viewCoopBankroll - COOP_STARTING_BANKROLL >= 0
                  ? `+${viewCoopBankroll - COOP_STARTING_BANKROLL}`
                  : viewCoopBankroll - COOP_STARTING_BANKROLL}
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2 pt-1">
            {sortedLeaderboard.map((b, rank) => {
              const col = getMarkerColor(b.colorId);
              return (
                <div
                  key={b.id}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FAF7F2] border text-xs font-bold text-[#1F2430]"
                  style={{ borderColor: rank === 0 && b.chips > 0 ? '#D97706' : col.borderHex }}
                >
                  <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: col.hex }} />
                  <span>{b.name}</span>
                  <span className="inline-flex items-center gap-0.5 font-display text-sm font-extrabold text-[#047857] tabular-nums">
                    <Coins className="w-3.5 h-3.5 text-[#D97706]" />
                    {b.chips}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 7-Round Final Champion Banner (Competitive OR Co-op Bankroll Rank!) */}
      {viewGameFinished && isCoop && viewCoopRank && (
        <div className="rounded-3xl bg-[#ECFDF5] border-2 border-[#059669] p-6 text-center shadow-sm space-y-3">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-widest bg-[#047857] text-white">
            <Trophy className="w-3.5 h-3.5" />
            {viewCoopRank.badge} • 7 Rounds Complete
          </div>
          <h3 className="font-display text-3xl font-extrabold text-[#1F2430]">
            {viewCoopRank.title}
          </h3>
          <p className="text-sm font-semibold text-[#525B6E] max-w-lg mx-auto">
            {viewCoopRank.subtitle}
          </p>
          <div className="flex flex-wrap justify-center gap-2 pt-1">
            <span className="px-3.5 py-1.5 rounded-xl bg-white border border-[#A7F3D0] text-xs font-extrabold text-[#065F46]">
              Final Bankroll: {viewCoopBankroll} Chips
            </span>
            <span className="px-3.5 py-1.5 rounded-xl bg-white border border-[#FDE68A] text-xs font-extrabold text-[#92400E]">
              Accuracy: {viewCoopRoundsHit} / 7 Hits
            </span>
          </div>
          {sync.isHost && (
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
              {players.length > 0 && !coopScoreSynced && viewCoopBankroll > COOP_STARTING_BANKROLL && (
                <button
                  type="button"
                  onClick={() => {
                    const bonus = Math.max(1, Math.min(5, viewCoopRoundsHit));
                    players.forEach((p) =>
                      awardPoints(p.id, bonus, `Wits & Wagers Co-op (${viewCoopRank.title})`)
                    );
                    setCoopScoreSynced(true);
                    playChime(soundEnabled);
                  }}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl font-extrabold text-sm text-[#065F46] bg-white border-2 border-[#059669] hover:bg-[#D1FAE5] transition"
                >
                  <Sparkles className="w-4 h-4" />
                  Award +{Math.max(1, Math.min(5, viewCoopRoundsHit))} to All Players
                </button>
              )}
              <button
                type="button"
                onClick={() => resetFullGame('coop')}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl font-extrabold text-sm text-white bg-[#047857] hover:bg-[#065F46] transition"
              >
                <RefreshCw className="w-4 h-4" />
                Deal Another 7-Round Co-op
              </button>
            </div>
          )}
        </div>
      )}

      {viewGameFinished && !isCoop && sortedLeaderboard[0] && (
        <div className="rounded-3xl bg-[#ECFDF5] border-2 border-[#059669] p-6 text-center shadow-sm">
          <div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-widest text-[#065F46] mb-1">
            <Trophy className="w-4 h-4" />
            Vegas High-Roller Champion!
          </div>
          <h3 className="font-display text-3xl font-extrabold text-[#1F2430]">
            {sortedLeaderboard[0].name} Wins with {sortedLeaderboard[0].chips} Chips!
          </h3>
          {sync.isHost && (
            <button
              type="button"
              onClick={() => resetFullGame('competitive')}
              className="mt-4 inline-flex items-center gap-2 px-6 py-3 rounded-xl font-extrabold text-sm text-white bg-[#047857] hover:bg-[#065F46] transition"
            >
              <RefreshCw className="w-4 h-4" />
              Deal Another 7-Round Table
            </button>
          )}
        </div>
      )}

      {/* TRIVIA QUESTION CARD */}
      <div className="cardstock-card rounded-3xl overflow-hidden">
        <div className="bg-[#065F46] px-5 py-3 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-extrabold uppercase tracking-widest text-[#A7F3D0]">
            {viewCategory} • Numerical Trivia
          </span>
          {sync.isHost && phase === 'guesses' && (
            <button
              type="button"
              onClick={skipQuestion}
              className="inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-bold bg-white text-[#1F2430] hover:bg-[#F5EFE6] transition"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              New Question
            </button>
          )}
        </div>

        <div className="p-5 sm:p-7 text-center">
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1F2430] leading-snug max-w-2xl mx-auto">
            {viewQuestion}
          </h2>
          {viewUnit && viewPhase !== 'revealed' && (
            <p className="mt-2 text-xs font-bold uppercase tracking-wider text-[#525B6E]">
              Answer in: <span className="text-[#047857]">{viewUnit}</span>
            </p>
          )}

          {/* REVEALED ANSWER BANNER */}
          {viewPhase === 'revealed' && viewRevealedAnswer !== null && (
            <div className="mt-5 rounded-2xl bg-[#ECFDF5] border-2 border-[#059669] p-5 max-w-xl mx-auto">
              <span className="text-[11px] font-extrabold uppercase tracking-widest text-[#065F46]">
                Official Verified Answer
              </span>
              <div className="font-display text-4xl sm:text-5xl font-extrabold text-[#1F2430] mt-1 tabular-nums">
                {formatNumber(viewRevealedAnswer, viewUnit === 'year')}{' '}
                {viewUnit && (
                  <span className="text-lg font-sans font-bold text-[#047857]">{viewUnit}</span>
                )}
              </div>
              {viewRevealedFact && (
                <p className="mt-2 text-xs sm:text-sm text-[#1F2430] flex items-start justify-center gap-1.5">
                  <Info className="w-4 h-4 text-[#059669] shrink-0 mt-0.5" />
                  <span>{viewRevealedFact}</span>
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* PHASE 1: COLLECT WHITEBOARD GUESSES (Host full entry + Guest personal submission!) */}
      {viewPhase === 'guesses' && (
        sync.isGuest ? (
          <div className="cardstock-card rounded-2xl p-5 space-y-4">
            <div className="text-center">
              <h3 className="font-display text-xl font-extrabold text-[#1F2430]">
                Submit Your Numerical Guess!
              </h3>
              <p className="text-xs text-[#525B6E] mt-0.5">
                Write your guess on your whiteboard AND optionally send it directly to Host’s Vegas Mat below!
              </p>
            </div>

            <div className="max-w-sm mx-auto flex gap-2">
              <input
                type="number"
                step="any"
                value={guestGuessDraft}
                onChange={(e) => setGuestGuessDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') submitGuestGuess();
                }}
                placeholder={viewUnit ? `Enter ${viewUnit}…` : 'Enter number…'}
                aria-label="Your numerical trivia guess"
                className="flex-1 px-4 py-3 rounded-xl border-2 border-[#D3C9B8] bg-white text-[#1F2430] text-lg font-extrabold tabular-nums focus:outline-none focus:ring-2 focus:ring-[#059669]"
              />
              <button
                type="button"
                disabled={guestGuessDraft.trim() === ''}
                onClick={submitGuestGuess}
                className="inline-flex items-center gap-1.5 px-5 py-3 rounded-xl font-extrabold text-sm text-white bg-[#047857] hover:bg-[#065F46] disabled:bg-[#94A3B8] transition"
              >
                <Send className="w-4 h-4" />
                Send
              </button>
            </div>

            {guestSubmittedVal !== null && (
              <div className="text-center">
                <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-extrabold bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
                  <CheckCircle2 className="w-4 h-4" />
                  Guess Sent to Host: {guestSubmittedVal} (you can update it until betting starts!)
                </span>
              </div>
            )}

            {/* Who has submitted so far */}
            <div className="pt-3 border-t border-[#E5DFD3] flex flex-wrap justify-center gap-1.5">
              {(ps?.bettors ?? []).map((b) => (
                <span
                  key={b.id}
                  className={`px-2.5 py-1 rounded-full text-xs font-bold border ${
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
          <div className="cardstock-card rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-xl font-extrabold text-[#1F2430]">
                  1. Enter Everyone’s Whiteboard Guess
                </h3>
                <p className="text-xs text-[#525B6E]">
                  {sync.isLiveRoom
                    ? 'Connected Guests can send their numbers right from their phones — or enter/edit any player’s guess here!'
                    : 'Everyone writes a number secretly, flips simultaneously, then enter them below to auto-sort the Vegas mat!'}
                </p>
              </div>
              <span className="px-3 py-1 rounded-full text-xs font-extrabold bg-[#FAF7F2] text-[#1F2430] border border-[#E5DFD3]">
                {numericGuessCount} Unique Guess{numericGuessCount === 1 ? '' : 'es'} Ready
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {bettors.map((b) => {
                const col = getMarkerColor(b.colorId);
                return (
                  <div
                    key={b.id}
                    className="flex items-center gap-2 p-2.5 rounded-xl bg-[#FAF7F2] border border-[#E5DFD3]"
                  >
                    <span
                      className="w-3.5 h-3.5 rounded-full shrink-0"
                      style={{ backgroundColor: col.hex }}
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
                      className="w-28 sm:w-32 px-2.5 py-2 rounded-lg border border-[#D3C9B8] bg-white text-[#1F2430] text-xs font-bold focus:outline-none focus:ring-2 focus:ring-[#059669]"
                    />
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
                      placeholder="Number guess…"
                      aria-label={`${b.name}'s numeric guess`}
                      className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-extrabold tabular-nums focus:outline-none focus:ring-2 focus:ring-[#059669]"
                    />
                    {bettors.length > 2 && !sync.members.some((m) => m.id === b.id) && (
                      <button
                        type="button"
                        onClick={() => removeBettor(b.id)}
                        className="p-1.5 rounded-lg text-[#64748B] hover:text-[#BE123C] hover:bg-white"
                        title="Remove player"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {bettors.length < 12 && (
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newBettorName}
                  onChange={(e) => setNewBettorName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') addBettor();
                  }}
                  placeholder="Add another player / team (up to 12)…"
                  className="flex-1 px-3.5 py-2 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#059669]"
                />
                <button
                  type="button"
                  onClick={addBettor}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl font-bold text-xs text-white bg-[#1F2430] hover:bg-[#11151D] transition"
                >
                  <Plus className="w-4 h-4" />
                  Add
                </button>
              </div>
            )}

            <button
              type="button"
              disabled={numericGuessCount === 0}
              onClick={lockGuessesAndBuildMat}
              className="w-full inline-flex items-center justify-center gap-2.5 px-6 py-4 rounded-2xl font-extrabold text-base text-white bg-[#047857] hover:bg-[#065F46] disabled:bg-[#94A3B8] shadow-md transition"
            >
              <Sparkles className="w-5 h-5" />
              Sort Guesses &amp; Open Vegas Betting Mat!
            </button>
          </div>
        )
      )}

      {/* PHASE 2 & 3: LIVE SORTED VEGAS ODDS MAT */}
      {viewPhase !== 'guesses' && (
        <div className="space-y-4">
          {/* Interactive Emerald Casino Baize Mat */}
          <div className="rounded-3xl bg-[#064E3B] border-4 border-[#D97706] p-4 sm:p-6 shadow-lg space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-white">
              <div>
                <span className="text-[11px] font-extrabold uppercase tracking-widest text-[#FDE68A]">
                  Sorted Lowest → Highest • Closest Without Going Over Wins!
                </span>
                <h3 className="font-display text-2xl font-extrabold text-white">
                  Vegas Betting Mat
                </h3>
                <p className="text-[11px] font-semibold text-[#A7F3D0] mt-0.5">
                  {isCoop
                    ? 'Debate as a group! Choose your shared wager below and tap ONE slot (or ALL TOO HIGH) to back together!'
                    : `${
                        (viewSlots.length - 1) % 2 === 0 && viewSlots.length > 1
                          ? 'Even unique guesses: middle guesses start at 3:1 (official Wits & Wagers rule!).'
                          : 'Odd unique guesses: middle guess pays 2:1, stepping out to 3:1–5:1.'
                      } Tap a slot to add a token (you can stack both tokens on the same slot!).`}
                </p>
              </div>
              {sync.isHost && viewPhase === 'betting' && (
                <button
                  type="button"
                  onClick={() => {
                    setPhase('guesses');
                    playClick(soundEnabled);
                  }}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold bg-white text-[#1F2430] hover:bg-[#F5EFE6]"
                >
                  Edit Guesses
                </button>
              )}
            </div>

            {/* Sorted Odds Slots Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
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
                    className={`relative rounded-2xl p-4 text-left border-2 transition flex flex-col justify-between min-h-[144px] ${
                      isWinner
                        ? 'bg-[#FEF3C7] border-[#F59E0B] ring-4 ring-[#FDE68A]/70 scale-[1.02] shadow-xl'
                        : isCoopSelected
                          ? 'bg-[#ECFDF5] border-[#059669] ring-4 ring-[#6EE7B7]/80 shadow-lg'
                          : viewPhase === 'betting'
                            ? 'bg-white border-[#D3C9B8] hover:border-[#F59E0B] hover:-translate-y-0.5 cursor-pointer'
                            : 'bg-white/95 border-[#D3C9B8] opacity-80'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-1 mb-2">
                        <span
                          className="px-2.5 py-0.5 rounded-full text-xs font-extrabold text-white"
                          style={{ backgroundColor: oddsBadgeBg }}
                        >
                          Pays {slot.odds}:1
                        </span>
                        {isWinner && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-[#047857] text-white">
                            <CheckCircle2 className="w-3 h-3" /> WINNER!
                          </span>
                        )}
                      </div>

                      {slot.isAllTooHigh ? (
                        <div>
                          <div className="font-display text-lg font-extrabold text-[#9F1239] leading-tight">
                            ALL TOO HIGH
                          </div>
                          <p className="text-[11px] font-semibold text-[#525B6E] mt-1">
                            Wins if the real answer is smaller than every guess!
                          </p>
                        </div>
                      ) : (
                        <div>
                          <div className="font-display text-2xl sm:text-3xl font-extrabold text-[#1F2430] tabular-nums">
                            {formatNumber(slot.value!, viewUnit === 'year')}
                          </div>
                          <div className="text-xs font-bold text-[#525B6E] mt-0.5 truncate">
                            {slot.authorNames.join(' & ')}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Placed Betting Tokens (Competitive) OR Shared Team Bet Badge (Co-op) */}
                    <div className="mt-3 pt-2 border-t border-[#E5DFD3] flex flex-wrap gap-1 min-h-[26px]">
                      {isCoop ? (
                        isCoopSelected && viewCoopBet ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-[#047857] text-white">
                            <Coins className="w-3 h-3 text-[#FDE047]" />
                            TEAM BET: {viewCoopBet.wager} → +{viewCoopBet.wager * slot.odds}
                          </span>
                        ) : (
                          <span className="text-[10px] font-semibold text-[#525B6E]">
                            {viewPhase === 'betting' ? 'Tap to back as Team Bet' : 'Not backed'}
                          </span>
                        )
                      ) : slotBets.length === 0 ? (
                        <span className="text-[10px] font-semibold text-[#525B6E]">
                          {viewPhase === 'betting' ? 'Tap to place token' : 'No bets'}
                        </span>
                      ) : (
                        slotBets.map((bet, idx) => {
                          const p = viewBettors.find((b) => b.id === bet.playerId);
                          const col = getMarkerColor(p?.colorId);
                          const canRemove =
                            viewPhase === 'betting' &&
                            (sync.isHost || sync.me?.id === bet.playerId);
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
                              title={canRemove ? 'Tap to remove this token' : undefined}
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold text-white ${
                                canRemove ? 'hover:brightness-90 cursor-pointer' : ''
                              }`}
                              style={{ backgroundColor: col.buttonBg }}
                            >
                              {p?.name.split(' ')[0]}
                              {bet.extraChips > 0 ? ` +${bet.extraChips}` : ''}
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

            {/* CO-OP SHARED TEAM WAGER BAR (Host & Guests collaborate!) */}
            {viewPhase === 'betting' && isCoop && (
              <div className="rounded-2xl bg-[#FAF7F2] border border-[#E5DFD3] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-extrabold uppercase tracking-wider text-[#065F46]">
                      Shared Group Wager • Bankroll: {viewCoopBankroll} Chips
                    </span>
                    <p className="text-[11px] font-semibold text-[#525B6E]">
                      {viewCoopBankroll <= 0
                        ? 'Bankroll is 0 — you get a FREE 1-Chip House Bailout bet to stay in the game!'
                        : 'Pick a wager size below, then tap the single board slot (or ALL TOO HIGH) to back together.'}
                    </p>
                  </div>
                  {viewCoopBet && (
                    <button
                      type="button"
                      onClick={() => {
                        if (sync.isGuest) sync.sendAction('clear-coop-bet');
                        else setCoopBet(null);
                        playClick(soundEnabled);
                      }}
                      className="text-xs font-bold text-[#BE123C] hover:underline"
                    >
                      Clear Team Bet
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((amt) => {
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
                        className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border-2 transition disabled:opacity-40 ${
                          active
                            ? 'bg-[#047857] text-white border-[#047857] shadow-xs'
                            : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#ECFDF5]'
                        }`}
                      >
                        {isBailoutOne ? '1 Free Chip' : `${amt} Chip${amt > 1 ? 's' : ''}`}
                      </button>
                    );
                  })}

                  {viewCoopBankroll > 0 && (
                    <>
                      <span className="text-[#D3C9B8] mx-0.5">|</span>
                      <button
                        type="button"
                        onClick={() => selectCoopWagerAmount(Math.max(1, Math.round(viewCoopBankroll * 0.25)))}
                        className="px-3 py-1.5 rounded-xl text-xs font-extrabold bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0] hover:bg-[#D1FAE5] transition"
                      >
                        Safe ({Math.max(1, Math.round(viewCoopBankroll * 0.25))})
                      </button>
                      <button
                        type="button"
                        onClick={() => selectCoopWagerAmount(Math.max(1, Math.round(viewCoopBankroll * 0.5)))}
                        className="px-3 py-1.5 rounded-xl text-xs font-extrabold bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A] hover:bg-[#FEF3C7] transition"
                      >
                        Bold ({Math.max(1, Math.round(viewCoopBankroll * 0.5))})
                      </button>
                      <button
                        type="button"
                        onClick={() => selectCoopWagerAmount(viewCoopBankroll)}
                        className="px-3 py-1.5 rounded-xl text-xs font-extrabold bg-[#FEF3C7] text-[#92400E] border border-[#F59E0B] hover:bg-[#FDE68A] transition"
                      >
                        ALL-IN! ({viewCoopBankroll})
                      </button>
                    </>
                  )}
                </div>

                {viewCoopBet && viewCoopChosenSlot ? (
                  <div className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-[#065F46]">
                      Backing{' '}
                      <strong>
                        {viewCoopChosenSlot.isAllTooHigh
                          ? 'ALL TOO HIGH'
                          : formatNumber(viewCoopChosenSlot.value!, viewUnit === 'year')}
                      </strong>{' '}
                      at <strong>{viewCoopChosenSlot.odds}:1</strong> with{' '}
                      <strong>
                        {viewCoopBet.wager} {viewCoopBet.isHouseBailout ? 'free ' : ''}chip
                        {viewCoopBet.wager === 1 ? '' : 's'}
                      </strong>
                    </span>
                    <span className="font-extrabold text-[#047857]">
                      Hit: +{viewCoopBet.wager * viewCoopChosenSlot.odds} · Miss:{' '}
                      {viewCoopBet.isHouseBailout ? '0' : `−${viewCoopBet.wager}`}
                    </span>
                  </div>
                ) : (
                  <p className="text-xs font-bold text-[#92400E]">
                    👆 Tap any odds card on the green mat above to lock in the table&apos;s single Team Bet!
                  </p>
                )}
              </div>
            )}

            {/* Interactive Player Wager Selector Bar (Competitive Only) */}
            {viewPhase === 'betting' && !isCoop && sync.isHost && selectedBettor && (
              <div className="rounded-2xl bg-[#FAF7F2] border border-[#E5DFD3] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[#1F2430]">
                    Optional Digital Wager Tracker: Select Player, Then Tap 1 or 2 Odds Cards Above
                  </span>
                  <button
                    type="button"
                    onClick={() => clearPlayerBets(selectedBettor.id)}
                    className="text-xs font-bold text-[#BE123C] hover:underline"
                  >
                    Clear {selectedBettor.name}’s Bets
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
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold border-2 transition ${
                          active ? 'shadow-sm' : 'bg-white text-[#1F2430] border-[#D3C9B8]'
                        }`}
                        style={
                          active
                            ? {
                                backgroundColor: col.buttonBg,
                                borderColor: col.buttonBg,
                                color: '#FFFFFF',
                              }
                            : undefined
                        }
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full border border-white/60"
                          style={{ backgroundColor: col.hex }}
                        />
                        {b.name} ({count}/2)
                      </button>
                    );
                  })}
                </div>

                {roundNumber >= 2 && selectedBettor.chips > 0 && (
                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E5DFD3]">
                    <span className="text-xs font-bold text-[#525B6E]">
                      Stack extra chips on {selectedBettor.name}’s next token (Available:{' '}
                      <strong>
                        {Math.max(
                          0,
                          selectedBettor.chips - getPlayerStakedExtra(selectedBettor.id, bets)
                        )}
                      </strong>
                      ):
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={Math.max(
                        0,
                        selectedBettor.chips - getPlayerStakedExtra(selectedBettor.id, bets)
                      )}
                      value={extraStakeInput}
                      onChange={(e) => {
                        const avail = Math.max(
                          0,
                          selectedBettor.chips - getPlayerStakedExtra(selectedBettor.id, bets)
                        );
                        setExtraStakeInput(Math.min(avail, Math.max(0, Math.floor(Number(e.target.value) || 0))));
                      }}
                      aria-label="Extra chips to wager"
                      className="w-20 px-2.5 py-1 rounded-lg border border-[#D3C9B8] bg-white text-[#1F2430] text-xs font-extrabold tabular-nums"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setExtraStakeInput(
                          Math.max(
                            0,
                            selectedBettor.chips - getPlayerStakedExtra(selectedBettor.id, bets)
                          )
                        )
                      }
                      className="px-2.5 py-1 rounded-lg text-xs font-extrabold bg-[#FEF3C7] text-[#92400E] border border-[#F59E0B] hover:bg-[#FDE68A]"
                    >
                      ALL-IN!
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Guest Personal Betting Controls during Betting Phase (Competitive Only) */}
            {viewPhase === 'betting' && !isCoop && sync.isGuest && guestSelfBettor && (
              <div className="rounded-2xl bg-[#FAF7F2] border border-[#E5DFD3] p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[#1F2430]">
                    Tap 1 or 2 Odds Cards Above to Place Your Tokens ({getPlayerBets(guestSelfBettor.id, viewBets).length}/2 placed)
                  </span>
                  <button
                    type="button"
                    onClick={() => clearPlayerBets(guestSelfBettor.id)}
                    className="text-xs font-bold text-[#BE123C] hover:underline"
                  >
                    Clear My Bets
                  </button>
                </div>

                {viewRoundNumber >= 2 && guestSelfBettor.chips > 0 && (
                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E5DFD3]">
                    <span className="text-xs font-bold text-[#525B6E]">
                      Stack extra chips on your next token (Available:{' '}
                      <strong>
                        {Math.max(
                          0,
                          guestSelfBettor.chips - getPlayerStakedExtra(guestSelfBettor.id, viewBets)
                        )}
                      </strong>
                      ):
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={Math.max(
                        0,
                        guestSelfBettor.chips - getPlayerStakedExtra(guestSelfBettor.id, viewBets)
                      )}
                      value={guestExtraStake}
                      onChange={(e) => {
                        const avail = Math.max(
                          0,
                          guestSelfBettor.chips - getPlayerStakedExtra(guestSelfBettor.id, viewBets)
                        );
                        setGuestExtraStake(Math.min(avail, Math.max(0, Math.floor(Number(e.target.value) || 0))));
                      }}
                      aria-label="Extra chips to wager"
                      className="w-20 px-2.5 py-1 rounded-lg border border-[#D3C9B8] bg-white text-[#1F2430] text-xs font-extrabold tabular-nums"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setGuestExtraStake(
                          Math.max(
                            0,
                            guestSelfBettor.chips - getPlayerStakedExtra(guestSelfBettor.id, viewBets)
                          )
                        )
                      }
                      className="px-2.5 py-1 rounded-lg text-xs font-extrabold bg-[#FEF3C7] text-[#92400E] border border-[#F59E0B] hover:bg-[#FDE68A]"
                    >
                      ALL-IN!
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* DRAMATIC REVEAL ANSWER BUTTON (Host) */}
            {sync.isHost && viewPhase === 'betting' && (
              <div className="text-center pt-1">
                <button
                  type="button"
                  onClick={revealAnswer}
                  className="inline-flex items-center justify-center gap-2.5 px-8 py-4 rounded-2xl font-extrabold text-base text-[#1F2430] bg-[#FDE047] hover:bg-[#FACC15] border-2 border-[#CA8A04] shadow-lg transition active:scale-[0.98]"
                >
                  <Eye className="w-5 h-5" />
                  REVEAL ANSWER &amp; WINNING GUESS!
                </button>
              </div>
            )}
          </div>

          {/* PHASE 3: AUTOMATIC PAYOUT LEDGER */}
          {viewPhase === 'revealed' && (
            <div className="cardstock-card rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="font-display text-xl font-extrabold text-[#1F2430]">
                    Round {viewRoundNumber} {isCoop ? 'Group Bankroll Result' : 'Payout Summary'}
                  </h4>
                  <p className="text-xs text-[#525B6E]">
                    {viewWinningSlot?.isAllTooHigh
                      ? 'Every guess went over! The 6:1 ALL TOO HIGH spot wins!'
                      : viewWinningSlot
                        ? isCoop
                          ? `Winning Slot: ${formatNumber(viewWinningSlot.value!, viewUnit === 'year')} by ${viewWinningSlot.authorNames.join(' & ')} (${viewWinningSlot.odds}:1 odds)`
                          : `Winning Guess: ${formatNumber(viewWinningSlot.value!, viewUnit === 'year')} by ${viewWinningSlot.authorNames.join(' & ')} (+3 Author Bonus + ${viewWinningSlot.odds}:1 bets!)`
                        : 'Answer revealed!'}
                  </p>
                </div>

                {sync.isHost && (
                  !viewPayoutsBanked ? (
                    <button
                      type="button"
                      onClick={bankChipsAndSync}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-extrabold text-sm text-white bg-[#047857] hover:bg-[#065F46] shadow-sm transition"
                    >
                      <Coins className="w-4 h-4" />
                      {isCoop ? 'Bank Group Result' : 'Bank Chips & Sync Scores'}
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
                      <CheckCircle2 className="w-4 h-4" /> {isCoop ? 'Bankroll Updated!' : 'Chips Banked!'}
                    </span>
                  )
                )}
              </div>

              {isCoop ? (
                <div
                  className={`rounded-2xl p-4 border-2 flex flex-wrap items-center justify-between gap-3 ${
                    viewCoopHit
                      ? 'bg-[#ECFDF5] border-[#059669]'
                      : 'bg-[#FFF1F2] border-[#FDA4AF]'
                  }`}
                >
                  <div>
                    <div
                      className={`font-display text-xl font-extrabold ${
                        viewCoopHit ? 'text-[#065F46]' : 'text-[#9F1239]'
                      }`}
                    >
                      {!viewCoopBet
                        ? 'No Group Bet Placed This Round'
                        : viewCoopHit
                          ? `🎯 HIT! Backed ${
                              viewCoopChosenSlot?.isAllTooHigh
                                ? 'ALL TOO HIGH'
                                : formatNumber(viewCoopChosenSlot?.value ?? 0, viewUnit === 'year')
                            } at ${viewCoopChosenSlot?.odds ?? 2}:1!`
                          : `💥 MISSED! Backed ${
                              viewCoopChosenSlot?.isAllTooHigh
                                ? 'ALL TOO HIGH'
                                : formatNumber(viewCoopChosenSlot?.value ?? 0, viewUnit === 'year')
                            } (${viewCoopBet.wager} chip${viewCoopBet.wager === 1 ? '' : 's'})`}
                    </div>
                    <p className="text-xs font-semibold text-[#525B6E] mt-0.5">
                      {viewPayoutsBanked
                        ? `Group Bankroll is now ${viewCoopBankroll} chips (${viewCoopRoundsHit}/${Math.min(viewRoundNumber, 7)} hits).`
                        : `Projected Bankroll: ${Math.max(0, viewCoopBankroll + viewCoopDelta)} chips`}
                    </p>
                  </div>
                  <span
                    className={`font-display text-3xl font-extrabold tabular-nums ${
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
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {viewBettors.map((b) => {
                    const pay = sync.isGuest
                      ? ps?.payoutSummary?.[b.id]
                      : roundPayouts.get(b.id);
                    const col = getMarkerColor(b.colorId);
                    if (!pay) return null;
                    return (
                      <div
                        key={b.id}
                        className="rounded-xl p-3 bg-[#FAF7F2] border border-[#E5DFD3] flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 font-extrabold text-sm text-[#1F2430]">
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: col.hex }}
                            />
                            <span className="truncate">{b.name}</span>
                          </div>
                          <div className="text-[11px] font-semibold text-[#525B6E]">
                            {pay.authorBonus > 0 && `+${pay.authorBonus} author `}
                            {pay.betWinnings > 0 && `+${pay.betWinnings} bets `}
                            {pay.lostChips > 0 && `−${pay.lostChips} risked`}
                            {pay.authorBonus === 0 &&
                              pay.betWinnings === 0 &&
                              pay.lostChips === 0 &&
                              'No change'}
                          </div>
                        </div>
                        <span
                          className={`font-display text-xl font-extrabold tabular-nums ${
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

              {sync.isHost && !viewGameFinished && (
                <div className="text-center pt-1">
                  {roundNumber === 7 && !payoutsBanked ? (
                    <button
                      type="button"
                      onClick={bankChipsAndSync}
                      className="inline-flex items-center gap-2 px-7 py-3.5 rounded-2xl font-extrabold text-sm text-white bg-[#047857] hover:bg-[#065F46] shadow-md transition"
                    >
                      <Trophy className="w-4 h-4" />
                      {isCoop ? 'Bank Final Bet & See Team Rank!' : 'Bank Final Chips & Crown Champion!'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={startNextRound}
                      className="inline-flex items-center gap-2 px-7 py-3.5 rounded-2xl font-extrabold text-sm text-white bg-[#1D4ED8] hover:bg-[#1E40AF] shadow-sm transition"
                    >
                      <RefreshCw className="w-4 h-4" />
                      {roundNumber < 7
                        ? `Bank & Start Round ${roundNumber + 1} of 7`
                        : 'Bank & Continue Bonus Round'}
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* CO-OP ROUND-BY-ROUND HISTORY LEDGER */}
        </div>
      )}

      {isCoop && viewCoopHistory.length > 0 && (
        <div className="cardstock-card rounded-2xl p-4 sm:p-5 space-y-2.5">
          <div className="flex items-center justify-between">
            <h4 className="font-display text-base font-extrabold text-[#1F2430]">
              Group Bankroll History ({viewCoopHistory.length} / 7 Rounds)
            </h4>
            <span className="text-xs font-extrabold text-[#047857]">
              {viewCoopRoundsHit} Hit{viewCoopRoundsHit === 1 ? '' : 's'}
            </span>
          </div>
          <div className="space-y-1.5">
            {viewCoopHistory.map((h) => (
              <div
                key={h.round}
                className={`px-3 py-2 rounded-xl border text-xs flex flex-wrap items-center justify-between gap-2 ${
                  h.hit
                    ? 'bg-[#ECFDF5] border-[#A7F3D0]'
                    : 'bg-[#FAF7F2] border-[#E5DFD3]'
                }`}
              >
                <div className="min-w-0">
                  <span className="font-extrabold text-[#1F2430]">Rd {h.round}:</span>{' '}
                  <span className="font-semibold text-[#525B6E]">
                    Backed <strong>{h.chosenSlotLabel}</strong>
                    {h.odds > 0 ? ` (${h.odds}:1)` : ''} · Wagered {h.wager}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`font-extrabold tabular-nums ${
                      h.netDelta > 0
                        ? 'text-[#047857]'
                        : h.netDelta < 0
                          ? 'text-[#BE123C]'
                          : 'text-[#525B6E]'
                    }`}
                  >
                    {h.netDelta > 0 ? `+${h.netDelta}` : h.netDelta}
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-white border border-[#E5DFD3] font-extrabold text-[#1F2430] tabular-nums">
                    {h.bankrollAfter} chips
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default WitsAndWagersCompanion;
