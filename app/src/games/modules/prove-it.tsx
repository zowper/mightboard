import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Award,
  Check,
  CheckCircle2,
  Crown,
  Flame,
  Minus,
  Pause,
  Play,
  Plus,
  Radio,
  RotateCcw,
  Send,
  Shuffle,
  SkipForward,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  Timer,
  Trash2,
  Trophy,
  Zap,
} from 'lucide-react';
import type { GameCompanionProps, MarkerColorId } from '../../types/game';
import { useGameSync } from '../../hooks/useGameSync';
import { getMarkerColor, MARKER_COLORS } from '../../utils/colors';
import { playBuzzer, playChime, playClick, playTick } from '../../utils/audio';
import {
  WANNA_BET_STUNTS,
  type WannaBetPropTier,
  type WannaBetStunt,
} from '../data/prove-it';

type PropFilter = 'zero-whiteboard' | 'household' | 'all';
type RoundStep = 'draw' | 'bidding' | 'betting' | 'showtime';
type BetPick = 'yes' | 'no';

interface WannaBetPlayer {
  id: string;
  name: string;
  colorId: MarkerColorId;
  linkedPlayerId?: string;
  points: number;
  bidInput: string;
}

interface SideBet {
  pick: BetPick;
  doubleDown: boolean;
}

interface PayoutBreakdown {
  playerId: string;
  playerName: string;
  role: 'star' | 'bettor' | 'pass';
  betSummary: string;
  delta: number;
}

interface WannaBetPublicState {
  round: number;
  step: RoundStep;
  stunt: WannaBetStunt;
  players: {
    id: string;
    name: string;
    colorId: MarkerColorId;
    points: number;
    hasBid: boolean;
    /** Revealed once bidsRevealed === true or step !== 'bidding' */
    revealedBid: string | null;
  }[];
  bidsRevealed: boolean;
  starId: string | null;
  starName: string | null;
  starBid: string;
  sideBets: Record<string, SideBet>;
  timerDuration: 30 | 60;
  secondsLeft: number;
  timerRunning: boolean;
  repCount: number;
  outcome: 'nailed' | 'failed' | null;
  payouts: PayoutBreakdown[] | null;
  winnerName: string | null;
}

interface WannaBetPrivateState {
  myBid: string | null;
  mySideBet: SideBet | null;
}

const WIN_TARGET = 12;

function shuffleStunts(list: readonly WannaBetStunt[]): WannaBetStunt[] {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function parseNumericBid(raw: string): number | null {
  const match = raw.replace(/,/g, '').match(/-?\d+(\.\d+)?/);
  if (!match) return null;
  const val = Number(match[0]);
  return Number.isFinite(val) ? val : null;
}

function buildInitialPlayers(players: GameCompanionProps['players']): WannaBetPlayer[] {
  if (players.length >= 2) {
    return players.slice(0, 12).map((p) => ({
      id: p.id,
      name: p.name,
      colorId: p.colorId,
      linkedPlayerId: p.id,
      points: 0,
      bidInput: '',
    }));
  }
  return [
    { id: 'wb-p1', name: 'Player 1', colorId: 'coral', points: 0, bidInput: '' },
    { id: 'wb-p2', name: 'Player 2', colorId: 'cobalt', points: 0, bidInput: '' },
    { id: 'wb-p3', name: 'Player 3', colorId: 'emerald', points: 0, bidInput: '' },
    { id: 'wb-p4', name: 'Player 4', colorId: 'marigold', points: 0, bidInput: '' },
  ];
}

function propTierBadge(tier: WannaBetPropTier): { label: string; bg: string; text: string; border: string } {
  if (tier === 'zero-prop') {
    return { label: 'Zero Props', bg: '#ECFDF5', text: '#065F46', border: '#A7F3D0' };
  }
  if (tier === 'whiteboard') {
    return { label: 'Whiteboard / Marker', bg: '#EFF6FF', text: '#1E40AF', border: '#BFDBFE' };
  }
  return { label: 'Household Prop', bg: '#FFF7ED', text: '#9A3412', border: '#FED7AA' };
}

const WannaBetModule: React.FC<GameCompanionProps> = ({
  game,
  players,
  awardPoints,
  openScorekeeper,
  openTimer,
  soundEnabled,
}) => {
  const sync = useGameSync<WannaBetPublicState, WannaBetPrivateState>(game.id);

  const [propFilter, setPropFilter] = useState<PropFilter>('zero-whiteboard');
  const [deck, setDeck] = useState<WannaBetStunt[]>(() => shuffleStunts(WANNA_BET_STUNTS));
  const [deckIdx, setDeckIdx] = useState(0);

  const [round, setRound] = useState(1);
  const [step, setStep] = useState<RoundStep>('draw');
  const [roster, setRoster] = useState<WannaBetPlayer[]>(() => buildInitialPlayers(players));
  const [newName, setNewName] = useState('');

  // Bidding & Star selection
  const [bidsRevealed, setBidsRevealed] = useState(false);
  const [manualStarId, setManualStarId] = useState<string | null>(null);

  // Side bets
  const [sideBets, setSideBets] = useState<Record<string, SideBet>>({});

  // Showtime clock & rep counter
  const [timerDuration, setTimerDuration] = useState<30 | 60>(30);
  const [secondsLeft, setSecondsLeft] = useState<number>(30);
  const [timerRunning, setTimerRunning] = useState(false);
  const [repCount, setRepCount] = useState(0);
  const [outcome, setOutcome] = useState<'nailed' | 'failed' | null>(null);
  const [payouts, setPayouts] = useState<PayoutBreakdown[] | null>(null);

  // Guest local bid input
  const [guestBidDraft, setGuestBidDraft] = useState('');
  const [guestBidSent, setGuestBidSent] = useState(false);

  const prevSecondRef = useRef<number>(30);

  // Filtered stunt deck
  const filteredDeck = useMemo(() => {
    if (propFilter === 'all') return deck;
    if (propFilter === 'zero-whiteboard') {
      return deck.filter((s) => s.propTier === 'zero-prop' || s.propTier === 'whiteboard');
    }
    return deck.filter((s) => s.propTier === 'household');
  }, [deck, propFilter]);

  const currentStunt = filteredDeck[deckIdx % filteredDeck.length] ?? WANNA_BET_STUNTS[0];

  // Sync live room members into roster
  useEffect(() => {
    if (!sync.isLiveRoom || !sync.isHost || sync.members.length === 0) return;
    setRoster((prev) => {
      const oldMap = new Map(prev.map((p) => [p.id, p]));
      return sync.members.slice(0, 12).map((m) => {
        const old = oldMap.get(m.id);
        return {
          id: m.id,
          name: m.name,
          colorId: m.colorId,
          linkedPlayerId: players.find((p) => p.id === m.id || p.name === m.name)?.id,
          points: old?.points ?? 0,
          bidInput: old?.bidInput ?? '',
        };
      });
    });
  }, [sync.isLiveRoom, sync.isHost, sync.members, players]);

  // Auto-detect highest bidder(s)
  const highestBidAnalysis = useMemo(() => {
    let maxVal = -Infinity;
    const leaders: WannaBetPlayer[] = [];
    roster.forEach((p) => {
      const n = parseNumericBid(p.bidInput);
      if (n === null) return;
      if (n > maxVal) {
        maxVal = n;
        leaders.length = 0;
        leaders.push(p);
      } else if (n === maxVal) {
        leaders.push(p);
      }
    });
    return {
      maxVal: maxVal === -Infinity ? null : maxVal,
      leaders,
      isTie: leaders.length > 1,
    };
  }, [roster]);

  const activeStar = useMemo(() => {
    if (manualStarId) {
      const found = roster.find((p) => p.id === manualStarId);
      if (found) return found;
    }
    return highestBidAnalysis.leaders[0] ?? roster[0] ?? null;
  }, [manualStarId, roster, highestBidAnalysis.leaders]);

  const activeStarBidNum = activeStar ? parseNumericBid(activeStar.bidInput) : null;

  const champ = useMemo(() => {
    const sorted = [...roster].sort((a, b) => b.points - a.points);
    return sorted[0] && sorted[0].points >= WIN_TARGET ? sorted[0] : null;
  }, [roster]);

  // Countdown clock effect
  useEffect(() => {
    if (!timerRunning || sync.isGuest) return;
    const interval = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          playBuzzer(soundEnabled);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [timerRunning, soundEnabled, sync.isGuest]);

  // Urgent final-10s ticks
  useEffect(() => {
    if (!timerRunning || sync.isGuest) return;
    if (secondsLeft !== prevSecondRef.current) {
      prevSecondRef.current = secondsLeft;
      if (secondsLeft > 0 && secondsLeft <= 10) {
        playTick(true, soundEnabled);
      }
    }
  }, [secondsLeft, timerRunning, soundEnabled, sync.isGuest]);

  // Host receives Guest actions: submit-bid, set-side-bet
  useEffect(() => {
    if (!sync.isLiveRoom || !sync.isHost) return;
    sync.onAction((from, type, payload) => {
      const data = (payload ?? {}) as Record<string, unknown>;
      if (type === 'submit-bid' && step === 'bidding') {
        const val = String(data.bid ?? '').trim();
        if (!val) return;
        setRoster((prev) =>
          prev.map((p) => (p.id === from.id ? { ...p, bidInput: val } : p))
        );
        playClick(soundEnabled);
      } else if (type === 'set-side-bet' && step === 'betting') {
        if (activeStar && from.id === activeStar.id) return;
        const pick = data.pick === 'no' ? 'no' : 'yes';
        const doubleDown = Boolean(data.doubleDown);
        setSideBets((prev) => ({
          ...prev,
          [from.id]: { pick, doubleDown },
        }));
        playClick(soundEnabled);
      }
    });
  }, [sync, step, activeStar, soundEnabled]);

  // Reset guest bid draft on new round/stunt
  const guestRoundKey = sync.publicState
    ? `${sync.publicState.round}-${sync.publicState.stunt.id}`
    : '';
  useEffect(() => {
    if (!sync.isGuest) return;
    setGuestBidDraft('');
    setGuestBidSent(false);
  }, [sync.isGuest, guestRoundKey]);

  // Host publishes live table state (keeping blind bids hidden until revealed!)
  useEffect(() => {
    if (!sync.isLiveRoom || !sync.isHost) return;
    const showBids = bidsRevealed || step !== 'bidding';
    const publicState: WannaBetPublicState = {
      round,
      step,
      stunt: currentStunt,
      players: roster.map((p) => ({
        id: p.id,
        name: p.name,
        colorId: p.colorId,
        points: p.points,
        hasBid: p.bidInput.trim() !== '',
        revealedBid: showBids ? (p.bidInput.trim() || null) : null,
      })),
      bidsRevealed: showBids,
      starId: activeStar?.id ?? null,
      starName: activeStar?.name ?? null,
      starBid: activeStar?.bidInput.trim() || '',
      sideBets,
      timerDuration,
      secondsLeft,
      timerRunning,
      repCount,
      outcome,
      payouts,
      winnerName: champ?.name ?? null,
    };

    const privMap: Record<string, WannaBetPrivateState> = {};
    sync.members.forEach((m) => {
      const pl = roster.find((p) => p.id === m.id);
      privMap[m.id] = {
        myBid: pl?.bidInput.trim() || null,
        mySideBet: sideBets[m.id] ?? null,
      };
    });

    sync.publishState(publicState, privMap);
  }, [
    sync.isLiveRoom,
    sync.isHost,
    sync.members,
    sync.publishState,
    round,
    step,
    currentStunt,
    roster,
    bidsRevealed,
    activeStar,
    sideBets,
    timerDuration,
    secondsLeft,
    timerRunning,
    repCount,
    outcome,
    payouts,
    champ,
  ]);

  // ==================== HOST HELPERS ====================
  const skipStunt = () => {
    setDeckIdx((i) => i + 1);
    playClick(soundEnabled);
  };

  const reshuffleDeck = () => {
    setDeck(shuffleStunts(WANNA_BET_STUNTS));
    setDeckIdx(0);
    playChime(soundEnabled);
  };

  const goToBidding = () => {
    setRoster((prev) => prev.map((p) => ({ ...p, bidInput: '' })));
    setBidsRevealed(!sync.isLiveRoom);
    setManualStarId(null);
    setSideBets({});
    setOutcome(null);
    setPayouts(null);
    setStep('bidding');
    playClick(soundEnabled);
  };

  const goToBetting = () => {
    setBidsRevealed(true);
    setSideBets({});
    setStep('betting');
    playChime(soundEnabled);
  };

  const goToShowtime = () => {
    const dur = currentStunt.suggestedSeconds;
    setTimerDuration(dur);
    setSecondsLeft(dur);
    setTimerRunning(false);
    setRepCount(0);
    setOutcome(null);
    setPayouts(null);
    setStep('showtime');
    playChime(soundEnabled);
  };

  const toggleSideBet = (playerId: string, pick: BetPick) => {
    setSideBets((prev) => {
      const existing = prev[playerId];
      return {
        ...prev,
        [playerId]: {
          pick,
          doubleDown: existing?.doubleDown ?? false,
        },
      };
    });
    playClick(soundEnabled);
  };

  const toggleDoubleDown = (playerId: string) => {
    setSideBets((prev) => {
      const existing = prev[playerId] ?? { pick: 'yes' as BetPick, doubleDown: false };
      return {
        ...prev,
        [playerId]: {
          ...existing,
          doubleDown: !existing.doubleDown,
        },
      };
    });
    playClick(soundEnabled);
  };

  const resolveShowtime = (result: 'nailed' | 'failed') => {
    if (outcome !== null || !activeStar) return;
    setTimerRunning(false);
    setOutcome(result);

    const breakdown: PayoutBreakdown[] = [];
    const nextRoster = roster.map((p) => {
      if (p.id === activeStar.id) {
        const delta = result === 'nailed' ? 3 : 0;
        breakdown.push({
          playerId: p.id,
          playerName: p.name,
          role: 'star',
          betSummary: result === 'nailed' ? 'Nailed the Stunt! (+3)' : 'Fell Short (0)',
          delta,
        });
        if (delta !== 0 && p.linkedPlayerId) {
          awardPoints(p.linkedPlayerId, delta, `Prove It! Rd ${round}: Stunt Star`);
        }
        return { ...p, points: Math.max(0, p.points + delta) };
      }

      const bet = sideBets[p.id];
      if (!bet) {
        breakdown.push({
          playerId: p.id,
          playerName: p.name,
          role: 'pass',
          betSummary: 'No backing pick',
          delta: 0,
        });
        return p;
      }

      const right =
        (result === 'nailed' && bet.pick === 'yes') ||
        (result === 'failed' && bet.pick === 'no');
      const delta = right ? (bet.doubleDown ? 2 : 1) : bet.doubleDown ? -1 : 0;
      const pickText = bet.pick === 'yes' ? 'YES' : 'NO';
      const dblText = bet.doubleDown ? ' ×2' : '';

      breakdown.push({
        playerId: p.id,
        playerName: p.name,
        role: 'bettor',
        betSummary: `Backed ${pickText}${dblText} — ${right ? 'Spot On!' : bet.doubleDown ? 'Bold Miss ×2' : 'Missed'}`,
        delta,
      });

      if (delta !== 0 && p.linkedPlayerId) {
        awardPoints(p.linkedPlayerId, delta, `Prove It! Rd ${round}: ${pickText}${dblText}`);
      }
      return { ...p, points: Math.max(0, p.points + delta) };
    });

    setRoster(nextRoster);
    setPayouts(breakdown);
    if (result === 'nailed') {
      playChime(soundEnabled);
    } else {
      playBuzzer(soundEnabled);
    }
  };

  const startNextRound = () => {
    setRound((r) => r + 1);
    setDeckIdx((i) => i + 1);
    setRoster((prev) => prev.map((p) => ({ ...p, bidInput: '' })));
    setManualStarId(null);
    setSideBets({});
    setOutcome(null);
    setPayouts(null);
    setTimerRunning(false);
    setRepCount(0);
    setStep('draw');
    playClick(soundEnabled);
  };

  const resetMatch = () => {
    setRound(1);
    setDeck(shuffleStunts(WANNA_BET_STUNTS));
    setDeckIdx(0);
    setRoster((prev) => prev.map((p) => ({ ...p, points: 0, bidInput: '' })));
    setManualStarId(null);
    setSideBets({});
    setOutcome(null);
    setPayouts(null);
    setTimerRunning(false);
    setRepCount(0);
    setStep('draw');
    playChime(soundEnabled);
  };

  const addLocalPlayer = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newName.trim();
    if (!cleaned || roster.length >= 12) return;
    const used = new Set(roster.map((p) => p.colorId));
    const col =
      MARKER_COLORS.find((c) => !used.has(c.id)) ??
      MARKER_COLORS[roster.length % MARKER_COLORS.length];
    setRoster((prev) => [
      ...prev,
      { id: `wb-custom-${Date.now()}`, name: cleaned, colorId: col.id, points: 0, bidInput: '' },
    ]);
    setNewName('');
    playClick(soundEnabled);
  };

  const removeLocalPlayer = (id: string) => {
    if (roster.length <= 2) return;
    setRoster((prev) => prev.filter((p) => p.id !== id));
    playClick(soundEnabled);
  };

  // ==================== GUEST LIVE TABLE VIEW ====================
  if (sync.isGuest) {
    const pub = sync.publicState;
    const priv = sync.myPrivate;
    const myId = sync.me?.id ?? '';

    if (!pub) {
      return (
        <div className="cardstock-card rounded-2xl p-8 text-center space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#FFF7ED] text-[#9A3412] border border-[#FED7AA]">
            <Radio className="w-3.5 h-3.5 animate-pulse" />
            Live Table · Room {sync.roomCode}
          </div>
          <h3 className="font-display text-2xl font-extrabold text-[#1F2430]">
            Joining Prove It! Stage…
          </h3>
        </div>
      );
    }

    const amStar = Boolean(myId && pub.starId === myId);
    const tier = propTierBadge(pub.stunt.propTier);
    const myBet = pub.sideBets[myId] ?? priv?.mySideBet ?? null;
    const pct = Math.max(0, Math.min(100, (pub.secondsLeft / pub.timerDuration) * 100));

    return (
      <div className="space-y-5">
        <div className="cardstock-card rounded-2xl p-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
              <Radio className="w-3.5 h-3.5" />
              Round {pub.round} · Race to {WIN_TARGET}
            </span>
            <span
              className="px-2.5 py-1 rounded-full text-xs font-extrabold border"
              style={{ backgroundColor: tier.bg, color: tier.text, borderColor: tier.border }}
            >
              {tier.label}
            </span>
          </div>
          <button
            type="button"
            onClick={openScorekeeper}
            className="inline-flex items-center gap-1 text-xs font-bold text-[#1D4ED8] hover:underline"
          >
            <Trophy className="w-3.5 h-3.5" />
            Scores
          </button>
        </div>

        {/* Active Stunt Card */}
        <div className="cardstock-card rounded-2xl p-5 sm:p-6 space-y-3">
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1F2430]">
            {pub.stunt.title}
          </h2>
          <p className="text-sm sm:text-base font-medium text-[#1F2430] leading-relaxed">
            {pub.stunt.prompt}
          </p>
          <div className="flex flex-wrap gap-2 text-xs font-bold">
            <span className="px-2.5 py-1 rounded-lg bg-[#FAF7F2] text-[#1F2430] border border-[#E5DFD3]">
              Metric: {pub.stunt.metricUnit}
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]">
              Clock: {pub.stunt.suggestedSeconds}s
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-[#F5F3FF] text-[#5B21B6] border border-[#DDD6FE]">
              Example: {pub.stunt.exampleBid}
            </span>
          </div>
        </div>

        {/* Guest Step 2: Blind Bid Input */}
        {pub.step === 'bidding' && (
          <div className="cardstock-card rounded-2xl p-5 space-y-3">
            <h3 className="font-display text-lg font-bold text-[#1F2430]">
              Lock Your Blind Bid!
            </h3>
            <p className="text-xs text-[#525B6E]">
              Highest bidder becomes the <strong>Stunt Star</strong> and has to prove it for +3
              points!
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!guestBidDraft.trim()) return;
                sync.sendAction('submit-bid', { bid: guestBidDraft.trim() });
                setGuestBidSent(true);
                playClick(soundEnabled);
              }}
              className="flex flex-col sm:flex-row gap-2"
            >
              <input
                type="number"
                inputMode="decimal"
                value={guestBidDraft}
                onChange={(e) => {
                  setGuestBidDraft(e.target.value);
                  setGuestBidSent(false);
                }}
                placeholder={`How many ${pub.stunt.metricUnit}?`}
                className="flex-1 px-4 py-3 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-base font-bold focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
              />
              <button
                type="submit"
                disabled={!guestBidDraft.trim()}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-bold text-sm text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
                Lock Bid
              </button>
            </form>
            {(priv?.myBid || guestBidSent) && (
              <p className="text-xs font-bold text-[#047857]">
                ✓ Your hidden bid is locked: <strong>{priv?.myBid ?? guestBidDraft}</strong>{' '}
                {pub.stunt.metricUnit}
              </p>
            )}
          </div>
        )}

        {/* Guest Step 3: Side-Betting YES / NO / ×2 */}
        {pub.step === 'betting' && (
          <div className="cardstock-card rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="rounded-xl bg-[#FFFBEB] border border-[#FDE68A] p-4 text-center">
              <p className="text-xs font-extrabold uppercase tracking-wider text-[#92400E]">
                Stunt Star on the Hot Seat
              </p>
              <p className="font-display text-2xl font-extrabold text-[#1F2430]">
                {pub.starName} claims {pub.starBid || '?'} {pub.stunt.metricUnit}!
              </p>
            </div>

            {amStar ? (
              <div className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] p-4 text-center">
                <p className="font-bold text-sm text-[#065F46]">
                  Warm up! You&apos;re the Stunt Star — prove your claim for +3 points!
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-xs font-extrabold uppercase tracking-wider text-[#525B6E] text-center">
                  Invest Your Backing Vote!
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      sync.sendAction('set-side-bet', {
                        pick: 'yes',
                        doubleDown: myBet?.doubleDown ?? false,
                      });
                      playClick(soundEnabled);
                    }}
                    className={`py-4 rounded-xl font-extrabold text-sm border-2 transition flex flex-col items-center gap-1 ${
                      myBet?.pick === 'yes'
                        ? 'bg-[#047857] text-white border-[#047857] shadow-sm'
                        : 'bg-white text-[#065F46] border-[#A7F3D0] hover:bg-[#ECFDF5]'
                    }`}
                  >
                    <ThumbsUp className="w-5 h-5" />
                    NAIL IT (YES)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      sync.sendAction('set-side-bet', {
                        pick: 'no',
                        doubleDown: myBet?.doubleDown ?? false,
                      });
                      playClick(soundEnabled);
                    }}
                    className={`py-4 rounded-xl font-extrabold text-sm border-2 transition flex flex-col items-center gap-1 ${
                      myBet?.pick === 'no'
                        ? 'bg-[#BE123C] text-white border-[#BE123C] shadow-sm'
                        : 'bg-white text-[#9F1239] border-[#FECDD3] hover:bg-[#FFF1F2]'
                    }`}
                  >
                    <ThumbsDown className="w-5 h-5" />
                    FAIL (NO)
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    sync.sendAction('set-side-bet', {
                      pick: myBet?.pick ?? 'yes',
                      doubleDown: !(myBet?.doubleDown ?? false),
                    });
                    playClick(soundEnabled);
                  }}
                  className={`w-full py-3 rounded-xl font-extrabold text-sm border-2 transition inline-flex items-center justify-center gap-2 ${
                    myBet?.doubleDown
                      ? 'bg-[#B45309] text-white border-[#B45309] shadow-sm'
                      : 'bg-white text-[#92400E] border-[#FDE68A] hover:bg-[#FFFBEB]'
                  }`}
                >
                  <Zap className="w-4 h-4" />
                  {myBet?.doubleDown
                    ? '×2 BOLD BOOST ACTIVE (+2 Right / −1 Wrong!)'
                    : 'Toggle ×2 Bold Boost (+2 Right / −1 Wrong)'}
                </button>
              </div>
            )}
          </div>
        )}

        {/* Guest Step 4: Live Showtime Clock & Payouts */}
        {pub.step === 'showtime' && (
          <div className="space-y-4">
            <div className="cardstock-card rounded-2xl p-6 text-center space-y-3">
              <p className="text-xs font-extrabold uppercase tracking-wider text-[#92400E]">
                {pub.starName}&apos;s Target: {pub.starBid || '?'} {pub.stunt.metricUnit}
              </p>
              <div
                className={`font-display text-6xl font-extrabold tabular-nums ${
                  pub.secondsLeft <= 10 && pub.secondsLeft > 0
                    ? 'text-[#BE123C]'
                    : 'text-[#1F2430]'
                }`}
              >
                0:{String(pub.secondsLeft).padStart(2, '0')}
              </div>
              <div className="h-3 rounded-full bg-[#F5EFE6] overflow-hidden border border-[#E5DFD3]">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${pct}%`,
                    backgroundColor: pub.secondsLeft <= 10 ? '#BE123C' : '#047857',
                  }}
                />
              </div>
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] text-sm font-extrabold text-[#1F2430]">
                Live Count: <span className="text-xl text-[#1D4ED8]">{pub.repCount}</span>
              </div>
            </div>

            {pub.payouts && (
              <div className="cardstock-card rounded-2xl p-5 space-y-2">
                <p className="font-display text-lg font-extrabold text-center text-[#1F2430]">
                  {pub.outcome === 'nailed' ? '🎉 STUNT NAILED!' : '💥 FELL SHORT!'}
                </p>
                {pub.payouts.map((row) => (
                  <div
                    key={row.playerId}
                    className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] text-xs font-bold"
                  >
                    <span className="text-[#1F2430]">
                      {row.playerName} · <span className="text-[#525B6E]">{row.betSummary}</span>
                    </span>
                    <span
                      className={`font-extrabold ${
                        row.delta > 0
                          ? 'text-[#047857]'
                          : row.delta < 0
                            ? 'text-[#BE123C]'
                            : 'text-[#6B7280]'
                      }`}
                    >
                      {row.delta > 0 ? `+${row.delta}` : row.delta}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  // ==================== HOST & SOLO VIEW ====================
  const tierMeta = propTierBadge(currentStunt.propTier);
  const timerPct = Math.max(0, Math.min(100, (secondsLeft / timerDuration) * 100));
  const sortedStandings = [...roster].sort((a, b) => b.points - a.points);
  const zeroWhiteboardCount = WANNA_BET_STUNTS.filter(
    (s) => s.propTier === 'zero-prop' || s.propTier === 'whiteboard'
  ).length;
  const householdCount = WANNA_BET_STUNTS.filter((s) => s.propTier === 'household').length;

  return (
    <div className="space-y-5">
      {/* Victory Banner if someone hit 12 pts */}
      {champ && (
        <div className="cardstock-card rounded-2xl p-5 bg-[#FFFBEB] border-2 border-[#D97706] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-[#B45309] text-white flex items-center justify-center shrink-0">
              <Crown className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-[#92400E]">
                Race to {WIN_TARGET} Champion!
              </p>
              <h3 className="font-display text-2xl font-extrabold text-[#1F2430]">
                {champ.name} Wins with {champ.points} Points!
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={resetMatch}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-sm text-white bg-[#1F2430] hover:bg-[#11151D]"
          >
            <RotateCcw className="w-4 h-4" />
            New Race to {WIN_TARGET}
          </button>
        </div>
      )}

      {/* Top Controls & 1-Tap Prop Filter */}
      <div className="cardstock-card rounded-2xl p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#FFF7ED] text-[#9A3412] border border-[#FED7AA]">
              Round {round}
            </span>
            {sync.isLiveRoom && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-extrabold bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
                <Radio className="w-3 h-3" />
                Live · {sync.members.length}
              </span>
            )}
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#FAF7F2] text-[#1F2430] border border-[#E5DFD3]">
              Stunt {(deckIdx % filteredDeck.length) + 1} / {filteredDeck.length}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => openTimer(currentStunt.suggestedSeconds, true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6]"
            >
              <Timer className="w-3.5 h-3.5 text-[#C2410C]" />
              Popout {currentStunt.suggestedSeconds}s
            </button>
            <button
              type="button"
              onClick={reshuffleDeck}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6]"
            >
              <Shuffle className="w-3.5 h-3.5" />
              Shuffle
            </button>
            <button
              type="button"
              onClick={openScorekeeper}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-white bg-[#1F2430] hover:bg-[#11151D]"
            >
              <Trophy className="w-3.5 h-3.5" />
              Scoreboard
            </button>
          </div>
        </div>

        {/* 1-Tap Prop Filter */}
        <div className="flex flex-wrap gap-1.5">
          {[
            {
              id: 'zero-whiteboard' as PropFilter,
              label: `Zero Props & Whiteboards (${zeroWhiteboardCount})`,
              activeBg: '#047857',
            },
            {
              id: 'household' as PropFilter,
              label: `Everyday Household Props (${householdCount})`,
              activeBg: '#C2410C',
            },
            {
              id: 'all' as PropFilter,
              label: `All Stunts (${WANNA_BET_STUNTS.length})`,
              activeBg: '#1F2430',
            },
          ].map((f) => {
            const active = propFilter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => {
                  setPropFilter(f.id);
                  setDeckIdx(0);
                  playClick(soundEnabled);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                  active
                    ? 'text-white shadow-sm'
                    : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#F5EFE6]'
                }`}
                style={active ? { backgroundColor: f.activeBg, borderColor: f.activeBg } : undefined}
              >
                {f.label}
              </button>
            );
          })}
        </div>

        {/* 4-Step Round Progress */}
        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#E5DFD3] text-[11px] font-extrabold uppercase tracking-wider">
          {[
            { id: 'draw', label: '1. Draw Stunt' },
            { id: 'bidding', label: '2. Secret Pitch' },
            { id: 'betting', label: '3. Back YES / NO / ×2' },
            { id: 'showtime', label: '4. Showtime & Payout' },
          ].map((s) => (
            <span
              key={s.id}
              className={`px-2.5 py-1 rounded-lg border ${
                step === s.id
                  ? 'bg-[#FFF7ED] text-[#9A3412] border-[#FED7AA]'
                  : 'bg-[#FAF7F2] text-[#6B7280] border-[#E5DFD3]'
              }`}
            >
              {s.label}
            </span>
          ))}
        </div>
      </div>

      {/* Main Split Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 space-y-5">
          {/* Stunt Card (always visible for reference!) */}
          <div className="cardstock-card rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className="px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider border"
                  style={{
                    backgroundColor: tierMeta.bg,
                    color: tierMeta.text,
                    borderColor: tierMeta.border,
                  }}
                >
                  {tierMeta.label}
                </span>
                <span className="px-2.5 py-1 rounded-full text-xs font-extrabold bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]">
                  {currentStunt.suggestedSeconds}s Clock
                </span>
              </div>

              {step === 'draw' && (
                <button
                  type="button"
                  onClick={skipStunt}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6]"
                >
                  <SkipForward className="w-3.5 h-3.5" />
                  Skip / Next Stunt
                </button>
              )}
            </div>

            <div className="whiteboard-frame rounded-2xl p-5 sm:p-6 space-y-2.5">
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1F2430]">
                {currentStunt.title}
              </h2>
              <p className="text-sm sm:text-base font-medium text-[#1F2430] leading-relaxed">
                {currentStunt.prompt}
              </p>
              <div className="pt-2 flex flex-wrap items-center gap-2 text-xs font-bold">
                <span className="px-2.5 py-1 rounded-lg bg-[#EFF6FF] text-[#1E40AF] border border-[#BFDBFE]">
                  Bid Metric: {currentStunt.metricUnit}
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-[#F5F3FF] text-[#5B21B6] border border-[#DDD6FE]">
                  Example Bid: {currentStunt.exampleBid}
                </span>
              </div>
            </div>

            {/* Props Needed Row */}
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="font-extrabold uppercase tracking-wider text-[#525B6E] mr-1">
                Props Needed:
              </span>
              {currentStunt.propsNeeded.length === 0 ? (
                <span className="px-2.5 py-1 rounded-full font-bold bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
                  None — Zero Props!
                </span>
              ) : (
                currentStunt.propsNeeded.map((prop) => (
                  <span
                    key={prop}
                    className="px-2.5 py-1 rounded-full font-bold bg-[#FAF7F2] text-[#1F2430] border border-[#D3C9B8]"
                  >
                    {prop}
                  </span>
                ))
              )}
            </div>

            {step === 'draw' && (
              <div className="pt-2">
                <button
                  type="button"
                  onClick={goToBidding}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl font-bold text-sm text-white bg-[#C2410C] hover:bg-[#9A3412] shadow-sm transition"
                >
                  Lock This Stunt — Open Blind Bidding!
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          {/* STEP 2: WHITEBOARD BLIND BIDDING */}
          {step === 'bidding' && (
            <div className="cardstock-card rounded-2xl p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-xl font-extrabold text-[#1F2430]">
                    Step 2: Blind Bids ({currentStunt.metricUnit})
                  </h3>
                  <p className="text-xs text-[#525B6E]">
                    {sync.isLiveRoom
                      ? 'Players enter bids secretly on their phones (or Host enters whiteboard bids below).'
                      : 'Everyone writes their boldest bid on their whiteboard — enter bids below to crown the Stunt Star!'}
                  </p>
                </div>
                {sync.isLiveRoom && !bidsRevealed && (
                  <button
                    type="button"
                    onClick={() => {
                      setBidsRevealed(true);
                      playChime(soundEnabled);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#1D4ED8] hover:bg-[#1E40AF]"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Reveal All Bids!
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {roster.map((p) => {
                  const col = getMarkerColor(p.colorId);
                  const isStar = activeStar?.id === p.id && bidsRevealed && p.bidInput.trim() !== '';
                  const hideOthersBid =
                    sync.isLiveRoom && !bidsRevealed && p.id !== sync.me?.id;
                  return (
                    <div
                      key={p.id}
                      className={`p-3.5 rounded-xl border-2 transition ${
                        isStar
                          ? 'bg-[#FFFBEB] border-[#D97706]'
                          : 'bg-[#FAF7F2] border-[#E5DFD3]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#1F2430]">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: col.hex }}
                          />
                          {p.name}
                        </span>
                        {isStar && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-[#B45309] text-white">
                            <Crown className="w-3 h-3" />
                            Stunt Star
                          </span>
                        )}
                      </div>

                      {hideOthersBid ? (
                        <div className="px-3 py-2 rounded-xl bg-white border border-[#D3C9B8] text-xs font-bold text-[#525B6E]">
                          {p.bidInput.trim() ? '✓ Hidden Bid Locked' : 'Waiting for phone bid…'}
                        </div>
                      ) : (
                        <input
                          type="number"
                          inputMode="decimal"
                          value={p.bidInput}
                          onChange={(e) => {
                            const v = e.target.value;
                            setRoster((prev) =>
                              prev.map((x) => (x.id === p.id ? { ...x, bidInput: v } : x))
                            );
                          }}
                          placeholder={`Bid (${currentStunt.metricUnit})`}
                          className="w-full px-3 py-2 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-bold focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                        />
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Tiebreaker / Manual Star Override */}
              {bidsRevealed && (
                <div className="rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] p-4 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-[#1E40AF]">
                      {highestBidAnalysis.isTie
                        ? `Tie at ${highestBidAnalysis.maxVal}! Pick Tiebreaker Stunt Star:`
                        : 'Confirm Stunt Star (Tap to Override):'}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {roster.map((p) => {
                      const selected = activeStar?.id === p.id;
                      const col = getMarkerColor(p.colorId);
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            setManualStarId(p.id);
                            playClick(soundEnabled);
                          }}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                            selected
                              ? 'text-white shadow-sm'
                              : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#F5EFE6]'
                          }`}
                          style={
                            selected
                              ? { backgroundColor: col.buttonBg, borderColor: col.buttonBg }
                              : undefined
                          }
                        >
                          {selected && <Crown className="w-3.5 h-3.5" />}
                          {p.name} {p.bidInput.trim() ? `(${p.bidInput.trim()})` : ''}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={goToBetting}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl font-bold text-sm text-white bg-[#1F2430] hover:bg-[#11151D] shadow-sm transition"
              >
                Crown {activeStar?.name ?? 'Stunt Star'} — Open YES / NO Backing!
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* STEP 3: YES / NO / ×2 SIDE-BETS */}
          {step === 'betting' && activeStar && (
            <div className="cardstock-card rounded-2xl p-5 sm:p-6 space-y-4">
              <div className="rounded-2xl bg-[#FFFBEB] border-2 border-[#D97706] p-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="inline-flex items-center gap-1 text-xs font-extrabold uppercase tracking-wider text-[#92400E]">
                    <Crown className="w-3.5 h-3.5" />
                    Official Stunt Star
                  </span>
                  <h3 className="font-display text-2xl font-extrabold text-[#1F2430]">
                    {activeStar.name} claims {activeStar.bidInput.trim() || 'their target'}{' '}
                    {currentStunt.metricUnit}!
                  </h3>
                </div>
                <span className="px-3 py-1 rounded-full text-xs font-extrabold bg-white text-[#92400E] border border-[#FDE68A]">
                  +3 pts if Proven!
                </span>
              </div>

              <div className="space-y-2.5">
                <p className="text-xs font-extrabold uppercase tracking-wider text-[#525B6E]">
                  Crowd Backing (+1 Right · ×2 Bold Boost = +2 Right / −1 Wrong)
                </p>
                {roster
                  .filter((p) => p.id !== activeStar.id)
                  .map((p) => {
                    const bet = sideBets[p.id];
                    const col = getMarkerColor(p.colorId);
                    return (
                      <div
                        key={p.id}
                        className="p-3 rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] flex flex-wrap items-center justify-between gap-2"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-3 h-3 rounded-full shrink-0"
                            style={{ backgroundColor: col.hex }}
                          />
                          <span className="text-sm font-bold text-[#1F2430] truncate">
                            {p.name}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => toggleSideBet(p.id, 'yes')}
                            className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-extrabold border transition ${
                              bet?.pick === 'yes'
                                ? 'bg-[#047857] text-white border-[#047857]'
                                : 'bg-white text-[#065F46] border-[#A7F3D0] hover:bg-[#ECFDF5]'
                            }`}
                          >
                            <ThumbsUp className="w-3.5 h-3.5" />
                            YES
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleSideBet(p.id, 'no')}
                            className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-extrabold border transition ${
                              bet?.pick === 'no'
                                ? 'bg-[#BE123C] text-white border-[#BE123C]'
                                : 'bg-white text-[#9F1239] border-[#FECDD3] hover:bg-[#FFF1F2]'
                            }`}
                          >
                            <ThumbsDown className="w-3.5 h-3.5" />
                            NO
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleDoubleDown(p.id)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-extrabold border transition ${
                              bet?.doubleDown
                                ? 'bg-[#B45309] text-white border-[#B45309]'
                                : 'bg-white text-[#92400E] border-[#FDE68A] hover:bg-[#FFFBEB]'
                            }`}
                            title="Bold Boost: +2 if right, -1 if wrong"
                          >
                            <Zap className="w-3.5 h-3.5" />
                            ×2
                          </button>
                        </div>
                      </div>
                    );
                  })}
              </div>

              <button
                type="button"
                onClick={goToShowtime}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl font-bold text-sm text-white bg-[#047857] hover:bg-[#065F46] shadow-sm transition"
              >
                <Flame className="w-4 h-4" />
                Lock Backing Picks — Launch Showtime Clock!
              </button>
            </div>
          )}

          {/* STEP 4: SHOWTIME CLOCK, LIVE REP COUNTER & PAYOUT */}
          {step === 'showtime' && activeStar && (
            <div className="cardstock-card rounded-2xl p-5 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[#C2410C]">
                    Showtime Stage
                  </span>
                  <h3 className="font-display text-2xl font-extrabold text-[#1F2430]">
                    {activeStar.name} Needs {activeStar.bidInput.trim() || '?'}{' '}
                    {currentStunt.metricUnit}!
                  </h3>
                </div>
                <div className="flex items-center gap-1.5">
                  {([30, 60] as const).map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      disabled={timerRunning}
                      onClick={() => {
                        setTimerDuration(sec);
                        setSecondsLeft(sec);
                        playClick(soundEnabled);
                      }}
                      className={`px-3 py-1 rounded-lg text-xs font-extrabold border ${
                        timerDuration === sec
                          ? 'bg-[#1F2430] text-white border-[#1F2430]'
                          : 'bg-white text-[#1F2430] border-[#D3C9B8]'
                      }`}
                    >
                      {sec}s
                    </button>
                  ))}
                </div>
              </div>

              {/* Countdown + Live Rep Counter Side-by-Side */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="rounded-2xl bg-[#FAF7F2] border-2 border-[#E5DFD3] p-5 text-center space-y-3">
                  <p className="text-xs font-extrabold uppercase tracking-wider text-[#525B6E]">
                    Countdown Clock
                  </p>
                  <div
                    className={`font-display text-6xl font-extrabold tabular-nums ${
                      secondsLeft <= 10 && secondsLeft > 0 ? 'text-[#BE123C]' : 'text-[#1F2430]'
                    }`}
                  >
                    0:{String(secondsLeft).padStart(2, '0')}
                  </div>
                  <div className="h-3 rounded-full bg-white overflow-hidden border border-[#D3C9B8]">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${timerPct}%`,
                        backgroundColor: secondsLeft <= 10 ? '#BE123C' : '#047857',
                      }}
                    />
                  </div>
                  <div className="flex justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (secondsLeft === 0) setSecondsLeft(timerDuration);
                        setTimerRunning((r) => !r);
                        playClick(soundEnabled);
                      }}
                      className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-extrabold text-white shadow-sm ${
                        timerRunning
                          ? 'bg-[#B45309] hover:bg-[#92400E]'
                          : 'bg-[#047857] hover:bg-[#065F46]'
                      }`}
                    >
                      {timerRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                      {timerRunning ? 'Pause' : 'Start Clock'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setTimerRunning(false);
                        setSecondsLeft(timerDuration);
                        playClick(soundEnabled);
                      }}
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-bold bg-white text-[#1F2430] border border-[#D3C9B8]"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Reset
                    </button>
                  </div>
                </div>

                {/* Live Rep Counter */}
                <div className="rounded-2xl bg-[#FAF7F2] border-2 border-[#E5DFD3] p-5 text-center space-y-3 flex flex-col justify-between">
                  <p className="text-xs font-extrabold uppercase tracking-wider text-[#525B6E]">
                    Live Rep Counter
                  </p>
                  <div className="font-display text-6xl font-extrabold text-[#1D4ED8] tabular-nums">
                    {repCount}
                  </div>
                  {activeStarBidNum !== null && (
                    <p
                      className={`text-xs font-extrabold ${
                        repCount >= activeStarBidNum ? 'text-[#047857]' : 'text-[#525B6E]'
                      }`}
                    >
                      {repCount >= activeStarBidNum
                        ? `✓ TARGET OF ${activeStarBidNum} REACHED!`
                        : `${Math.max(0, activeStarBidNum - repCount)} more to hit ${activeStarBidNum}`}
                    </p>
                  )}
                  <div className="flex items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setRepCount((c) => Math.max(0, c - 1));
                        playClick(soundEnabled);
                      }}
                      className="w-11 h-11 rounded-xl bg-white border border-[#D3C9B8] text-[#1F2430] hover:bg-[#F5EFE6] flex items-center justify-center font-bold"
                      aria-label="Decrease count"
                    >
                      <Minus className="w-5 h-5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRepCount((c) => c + 1);
                        playClick(soundEnabled);
                      }}
                      className="flex-1 h-11 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white font-extrabold text-sm inline-flex items-center justify-center gap-1.5 shadow-sm"
                    >
                      <Plus className="w-5 h-5" />
                      Count +1
                    </button>
                  </div>
                </div>
              </div>

              {/* Outcome Verdict Buttons */}
              {outcome === null ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#E5DFD3]">
                  <button
                    type="button"
                    onClick={() => resolveShowtime('nailed')}
                    className="py-4 px-5 rounded-xl font-extrabold text-base text-white bg-[#047857] hover:bg-[#065F46] shadow-sm transition inline-flex items-center justify-center gap-2"
                  >
                    <CheckCircle2 className="w-5 h-5" />
                    STUNT NAILED! (+3 Star)
                  </button>
                  <button
                    type="button"
                    onClick={() => resolveShowtime('failed')}
                    className="py-4 px-5 rounded-xl font-extrabold text-base text-white bg-[#BE123C] hover:bg-[#9F1239] shadow-sm transition inline-flex items-center justify-center gap-2"
                  >
                    <ThumbsDown className="w-5 h-5" />
                    FELL SHORT!
                  </button>
                </div>
              ) : (
                <div className="space-y-4 pt-2 border-t border-[#E5DFD3]">
                  <div
                    className={`rounded-xl p-4 text-center border-2 ${
                      outcome === 'nailed'
                        ? 'bg-[#ECFDF5] border-[#059669]'
                        : 'bg-[#FFF1F2] border-[#E11D48]'
                    }`}
                  >
                    <h4 className="font-display text-2xl font-extrabold text-[#1F2430]">
                      {outcome === 'nailed'
                        ? `🎉 ${activeStar.name} NAILED IT!`
                        : `💥 ${activeStar.name} FELL SHORT!`}
                    </h4>
                    <p className="text-xs font-bold text-[#525B6E] mt-0.5">
                      Points auto-banked to Standings &amp; Global Scorekeeper!
                    </p>
                  </div>

                  {payouts && (
                    <div className="space-y-1.5">
                      {payouts.map((row) => (
                        <div
                          key={row.playerId}
                          className="px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] flex items-center justify-between text-xs font-bold"
                        >
                          <span className="text-[#1F2430]">
                            <strong>{row.playerName}</strong> ·{' '}
                            <span className="text-[#525B6E]">{row.betSummary}</span>
                          </span>
                          <span
                            className={`text-sm font-extrabold tabular-nums ${
                              row.delta > 0
                                ? 'text-[#047857]'
                                : row.delta < 0
                                  ? 'text-[#BE123C]'
                                  : 'text-[#6B7280]'
                            }`}
                          >
                            {row.delta > 0 ? `+${row.delta}` : row.delta}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={startNextRound}
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl font-bold text-sm text-white bg-[#1F2430] hover:bg-[#11151D] shadow-sm transition"
                  >
                    Next Round — Draw Fresh Stunt!
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Column: Race to 12 Standings & Local Roster */}
        <div className="lg:col-span-4 space-y-5">
          <div className="cardstock-card rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#525B6E]">
                <Award className="w-4 h-4 text-[#D97706]" />
                Race to {WIN_TARGET} Points
              </span>
              <button
                type="button"
                onClick={resetMatch}
                className="text-[11px] font-bold text-[#525B6E] hover:text-[#1F2430] underline"
              >
                Reset
              </button>
            </div>

            <div className="space-y-2.5">
              {sortedStandings.map((p) => {
                const col = getMarkerColor(p.colorId);
                const pct = Math.min(100, (p.points / WIN_TARGET) * 100);
                return (
                  <div key={p.id} className="space-y-1">
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span className="inline-flex items-center gap-1.5 text-[#1F2430]">
                        <span
                          className="w-2.5 h-2.5 rounded-full"
                          style={{ backgroundColor: col.hex }}
                        />
                        {p.name}
                        {activeStar?.id === p.id && step !== 'draw' && (
                          <Crown className="w-3.5 h-3.5 text-[#D97706]" />
                        )}
                      </span>
                      <span className="tabular-nums font-extrabold text-[#1F2430]">
                        {p.points} / {WIN_TARGET}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-[#F5EFE6] overflow-hidden border border-[#E5DFD3]">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{ width: `${pct}%`, backgroundColor: col.hex }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Quick Payout Legend */}
            <div className="pt-3 border-t border-[#E5DFD3] text-[11px] text-[#525B6E] space-y-1">
              <p>
                <strong className="text-[#1F2430]">Stunt Star:</strong> +3 pts on success (0 on fail)
              </p>
              <p>
                <strong className="text-[#1F2430]">YES / NO Backer:</strong> +1 pt if right
              </p>
              <p>
                <strong className="text-[#1F2430]">×2 Bold Boost:</strong> +2 pts if right, −1 if wrong
              </p>
            </div>
          </div>

          {!sync.isLiveRoom && (
            <div className="cardstock-card rounded-2xl p-4 space-y-3">
              <p className="text-xs font-extrabold uppercase tracking-wider text-[#525B6E]">
                Players ({roster.length})
              </p>
              <div className="flex flex-wrap gap-1.5">
                {roster.map((p) => {
                  const col = getMarkerColor(p.colorId);
                  return (
                    <span
                      key={p.id}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border"
                      style={{
                        backgroundColor: col.softBg,
                        color: col.softText,
                        borderColor: col.borderHex,
                      }}
                    >
                      {p.name}
                      {roster.length > 2 && (
                        <button
                          type="button"
                          onClick={() => removeLocalPlayer(p.id)}
                          title={`Remove ${p.name}`}
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </span>
                  );
                })}
              </div>
              <form onSubmit={addLocalPlayer} className="flex gap-2">
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Add player..."
                  className="flex-1 px-3 py-2 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                />
                <button
                  type="submit"
                  disabled={!newName.trim() || roster.length >= 12}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-bold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-50"
                >
                  <Check className="w-3.5 h-3.5" />
                  Add
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default WannaBetModule;
