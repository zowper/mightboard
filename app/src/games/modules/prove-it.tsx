import React, { useEffect, useMemo, useState } from 'react';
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
  Trash2,
  Zap,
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
  StageCard,
} from '../../components/GameFlow';
import { useGameSync } from '../../hooks/useGameSync';
import { useSyncedTimer, type SyncedTimerSnapshot } from '../../hooks/useSyncedTimer';
import { getMarkerColor, MARKER_COLORS } from '../../utils/colors';
import { playBuzzer, playChime, playClick } from '../../utils/audio';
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
  countdownTimer: SyncedTimerSnapshot;
  elapsedSeconds: number;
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
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [timerRunning, setTimerRunning] = useState(false);
  const [repCount, setRepCount] = useState(0);
  const [outcome, setOutcome] = useState<'nailed' | 'failed' | null>(null);
  const [payouts, setPayouts] = useState<PayoutBreakdown[] | null>(null);

  const countdownTimer = useSyncedTimer({
    initialSeconds: 30,
    soundEnabled,
    isGuest: sync.isGuest,
    remoteTimer: sync.publicState?.countdownTimer,
    clockOffsetMs: sync.clockOffsetMs,
    tickMode: 'urgent-only',
    playStartChime: false,
  });

  // Guest local bid input
  const [guestBidDraft, setGuestBidDraft] = useState('');
  const [guestBidSent, setGuestBidSent] = useState(false);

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
  const isDurationStunt = currentStunt.metricUnit === 'seconds';

  const champ = useMemo(() => {
    const sorted = [...roster].sort((a, b) => b.points - a.points);
    return sorted[0] && sorted[0].points >= WIN_TARGET ? sorted[0] : null;
  }, [roster]);

  // Elapsed stopwatch effect (duration stunts only; countdown stunts use useSyncedTimer)
  useEffect(() => {
    if (!timerRunning || sync.isGuest || !isDurationStunt) return;
    const interval = window.setInterval(() => {
      setElapsedSeconds((prev) => {
        const next = prev + 1;
        if (activeStarBidNum !== null && next === activeStarBidNum) {
          playChime(soundEnabled);
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [timerRunning, isDurationStunt, activeStarBidNum, soundEnabled, sync.isGuest]);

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
      countdownTimer: countdownTimer.snapshot,
      elapsedSeconds,
      timerRunning: isDurationStunt ? timerRunning : countdownTimer.running,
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
    countdownTimer.snapshot,
    elapsedSeconds,
    timerRunning,
    isDurationStunt,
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
    countdownTimer.reset(dur);
    setElapsedSeconds(0);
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
    countdownTimer.pause();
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
    countdownTimer.reset(timerDuration);
    setElapsedSeconds(0);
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
    countdownTimer.reset(timerDuration);
    setElapsedSeconds(0);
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
        <GuestSyncCard
          title="Joining Prove It! Stage…"
          message="Waiting for the Host to share the active stunt."
        />
      );
    }

    const amStar = Boolean(myId && pub.starId === myId);
    const tier = propTierBadge(pub.stunt.propTier);
    const myBet = pub.sideBets[myId] ?? priv?.mySideBet ?? null;
    const guestIsDuration = pub.stunt.metricUnit === 'seconds';
    const guestStarBidNum = parseNumericBid(pub.starBid);
    const pct = guestIsDuration
      ? guestStarBidNum && guestStarBidNum > 0
        ? Math.max(0, Math.min(100, ((pub.elapsedSeconds ?? 0) / guestStarBidNum) * 100))
        : 0
      : countdownTimer.totalSeconds > 0
        ? Math.max(0, Math.min(100, (countdownTimer.remainingSeconds / countdownTimer.totalSeconds) * 100))
        : 0;

    return (
      <div className="space-y-3.5">
        <CompactScoreStrip
          left={`Round ${pub.round}`}
          items={[
            { label: 'Goal', value: `${WIN_TARGET} pts`, tone: 'amber' },
            { label: tier.label, value: `${pub.stunt.suggestedSeconds}s`, tone: 'emerald' },
          ]}
        />

        {/* Active Stunt Card */}
        <StageCard title={pub.stunt.title} accentColor={game.accentColor}>
          <p className="text-sm sm:text-base font-medium text-[#1F2430] leading-relaxed">
            {pub.stunt.prompt}
          </p>
          <div className="mt-2.5 flex flex-wrap gap-1.5 text-xs font-bold">
            <span className="px-2.5 py-1 rounded-lg bg-[#EFF6FF] text-[#1E40AF] border border-[#BFDBFE]">
              Metric: {pub.stunt.metricUnit}
            </span>
            {pub.stunt.propsNeeded.map((prop) => (
              <span
                key={prop}
                className="px-2.5 py-1 rounded-lg bg-[#FAF7F2] text-[#1F2430] border border-[#D3C9B8]"
              >
                Prop: {prop}
              </span>
            ))}
          </div>
        </StageCard>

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
              {guestIsDuration ? (
                <>
                  <div
                    className={`font-display text-6xl font-extrabold tabular-nums ${
                      guestStarBidNum !== null && (pub.elapsedSeconds ?? 0) >= guestStarBidNum
                        ? 'text-[#047857]'
                        : 'text-[#1F2430]'
                    }`}
                  >
                    {Math.floor((pub.elapsedSeconds ?? 0) / 60)}:
                    {String((pub.elapsedSeconds ?? 0) % 60).padStart(2, '0')}
                  </div>
                  <div className="h-3 rounded-full bg-[#F5EFE6] overflow-hidden border border-[#E5DFD3]">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${pct}%`,
                        backgroundColor:
                          guestStarBidNum !== null && (pub.elapsedSeconds ?? 0) >= guestStarBidNum
                            ? '#047857'
                            : '#1D4ED8',
                      }}
                    />
                  </div>
                  {guestStarBidNum !== null && (pub.elapsedSeconds ?? 0) >= guestStarBidNum && (
                    <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#ECFDF5] border border-[#A7F3D0] text-xs font-extrabold text-[#065F46]">
                      ✓ Target {guestStarBidNum}s Reached!
                    </span>
                  )}
                </>
              ) : (
                <>
                  <div
                    className={`font-display text-6xl font-extrabold tabular-nums ${
                      countdownTimer.remainingSeconds <= 10 && countdownTimer.remainingSeconds > 0
                        ? 'text-[#BE123C]'
                        : 'text-[#1F2430]'
                    }`}
                  >
                    0:{String(countdownTimer.remainingSeconds).padStart(2, '0')}
                  </div>
                  <div className="h-3 rounded-full bg-[#F5EFE6] overflow-hidden border border-[#E5DFD3]">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: countdownTimer.remainingSeconds <= 10 ? '#BE123C' : '#047857',
                      }}
                    />
                  </div>
                  <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] text-sm font-extrabold text-[#1F2430]">
                    Live Count: <span className="text-xl text-[#1D4ED8]">{pub.repCount}</span>
                  </div>
                </>
              )}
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
  const timerPct =
    countdownTimer.totalSeconds > 0
      ? Math.max(0, Math.min(100, (countdownTimer.remainingSeconds / countdownTimer.totalSeconds) * 100))
      : 0;
  const sortedStandings = [...roster].sort((a, b) => b.points - a.points);
  const leader = sortedStandings[0] ?? null;
  const zeroWhiteboardCount = WANNA_BET_STUNTS.filter(
    (s) => s.propTier === 'zero-prop' || s.propTier === 'whiteboard'
  ).length;
  const householdCount = WANNA_BET_STUNTS.filter((s) => s.propTier === 'household').length;
  const stepIndex = step === 'draw' ? 0 : step === 'bidding' ? 1 : step === 'betting' ? 2 : 3;
  const propSummary =
    propFilter === 'zero-whiteboard'
      ? 'Zero + Board'
      : propFilter === 'household'
        ? 'Household'
        : 'All Stunts';

  return (
    <div className="space-y-3">
      {/* Compact Leader & Round Strip */}
      <CompactScoreStrip
        left={`Rd ${round}`}
        items={[
          leader
            ? {
                label: leader.name,
                value: `${leader.points}/${WIN_TARGET}`,
                dotColor: getMarkerColor(leader.colorId).hex,
                tone: leader.points > 0 ? 'amber' : 'neutral',
              }
            : { label: 'Race to', value: `${WIN_TARGET} pts`, tone: 'amber' },
        ]}
        right={
          sync.isLiveRoom ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
              <Radio className="w-3 h-3" />
              {sync.members.length}
            </span>
          ) : undefined
        }
      />

      {/* 4-Step Wizard Bar */}
      <GameStepBar
        steps={['Stunt', 'Blind Bids', 'Back YES/NO', 'Showtime']}
        currentStep={stepIndex}
        accentColor={game.accentColor}
        onBack={
          outcome === null
            ? step === 'bidding'
              ? () => setStep('draw')
              : step === 'betting'
                ? () => setStep('bidding')
                : step === 'showtime'
                  ? () => {
                      setTimerRunning(false);
                      countdownTimer.pause();
                      setStep('betting');
                    }
                  : undefined
            : undefined
        }
      />

      {/* Victory Banner if someone hit 12 pts */}
      {champ && (
        <RoundEndCard
          eyebrow={`Race to ${WIN_TARGET} Champion`}
          title={`${champ.name} Wins (${champ.points} pts)!`}
          tone="amber"
          icon={<Crown className="w-5 h-5" />}
          primaryAction={{
            label: `New Race to ${WIN_TARGET}`,
            onClick: resetMatch,
            icon: <RotateCcw className="w-4 h-4" />,
            tone: 'ink',
          }}
        />
      )}

      {/* STEP 1: DRAW STUNT */}
      {step === 'draw' && (
        <StageCard
          eyebrow={`Stunt ${(deckIdx % filteredDeck.length) + 1} of ${filteredDeck.length}`}
          title={currentStunt.title}
          accentColor={game.accentColor}
          headerAction={
            <SecondaryButton
              size="sm"
              variant="outline"
              icon={<SkipForward className="w-3.5 h-3.5" />}
              onClick={skipStunt}
            >
              Skip
            </SecondaryButton>
          }
          footer={
            <PrimaryButton
              tone="amber"
              size="lg"
              fullWidth
              trailingIcon={<ArrowRight className="w-4 h-4" />}
              onClick={goToBidding}
            >
              Lock Stunt &amp; Open Bids
            </PrimaryButton>
          }
        >
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold border"
                style={{
                  backgroundColor: tierMeta.bg,
                  color: tierMeta.text,
                  borderColor: tierMeta.border,
                }}
              >
                {tierMeta.label}
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]">
                {currentStunt.suggestedSeconds}s
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#EFF6FF] text-[#1E40AF] border border-[#BFDBFE]">
                Metric: {currentStunt.metricUnit}
              </span>
            </div>

            <div className="whiteboard-frame rounded-xl p-4 sm:p-5">
              <p className="text-sm sm:text-base font-medium text-[#1F2430] leading-relaxed">
                {currentStunt.prompt}
              </p>
            </div>

            {currentStunt.propsNeeded.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <span className="font-extrabold uppercase tracking-wider text-[#525B6E]">Props:</span>
                {currentStunt.propsNeeded.map((prop) => (
                  <span
                    key={prop}
                    className="px-2.5 py-0.5 rounded-full font-bold bg-[#FAF7F2] text-[#1F2430] border border-[#D3C9B8]"
                  >
                    {prop}
                  </span>
                ))}
              </div>
            )}
          </div>
        </StageCard>
      )}

      {/* STEP 2: WHITEBOARD BLIND BIDDING */}
      {step === 'bidding' && (
        <StageCard
          eyebrow={currentStunt.title}
          title={`Blind Bids (${currentStunt.metricUnit})`}
          hint={
            sync.isLiveRoom
              ? 'Players bid privately on their phones, then reveal.'
              : 'Enter each player’s whiteboard bid to crown the Stunt Star.'
          }
          accentColor={game.accentColor}
          headerAction={
            sync.isLiveRoom && !bidsRevealed ? (
              <PrimaryButton
                size="sm"
                tone="cobalt"
                icon={<Sparkles className="w-3.5 h-3.5" />}
                onClick={() => {
                  setBidsRevealed(true);
                  playChime(soundEnabled);
                }}
              >
                Reveal Bids
              </PrimaryButton>
            ) : undefined
          }
          footer={
            <PrimaryButton
              tone="ink"
              size="lg"
              fullWidth
              trailingIcon={<ArrowRight className="w-4 h-4" />}
              onClick={goToBetting}
            >
              Crown {activeStar?.name ?? 'Stunt Star'} &amp; Open Backing
            </PrimaryButton>
          }
        >
          <div className="space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {roster.map((p) => {
                const col = getMarkerColor(p.colorId);
                const isStar = activeStar?.id === p.id && bidsRevealed && p.bidInput.trim() !== '';
                const hideOthersBid =
                  sync.isLiveRoom && !bidsRevealed && p.id !== sync.me?.id;
                return (
                  <div
                    key={p.id}
                    className={`p-3 rounded-xl border-2 transition ${
                      isStar
                        ? 'bg-[#FFFBEB] border-[#D97706]'
                        : 'bg-[#FAF7F2] border-[#E5DFD3]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#1F2430] truncate">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: col.hex }}
                        />
                        {p.name}
                      </span>
                      {isStar && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-[#B45309] text-white shrink-0">
                          <Crown className="w-3 h-3" />
                          Star
                        </span>
                      )}
                    </div>

                    {hideOthersBid ? (
                      <div className="px-3 py-2 rounded-xl bg-white border border-[#D3C9B8] text-xs font-bold text-[#525B6E]">
                        {p.bidInput.trim() ? '✓ Hidden Bid Locked' : 'Waiting for bid…'}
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
                        placeholder={`e.g. ${currentStunt.exampleBid}`}
                        className="w-full px-3 py-2 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-bold focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                      />
                    )}
                  </div>
                );
              })}
            </div>

            {bidsRevealed && (
              <div className="rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] p-3 space-y-2">
                <span className="block text-[11px] font-extrabold uppercase tracking-wider text-[#1E40AF]">
                  {highestBidAnalysis.isTie
                    ? `Tie at ${highestBidAnalysis.maxVal} — Pick Tiebreaker Star:`
                    : 'Stunt Star (Tap to Override):'}
                </span>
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
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold border transition ${
                          selected
                            ? 'text-white shadow-xs'
                            : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#F5EFE6]'
                        }`}
                        style={
                          selected
                            ? { backgroundColor: col.buttonBg, borderColor: col.buttonBg }
                            : undefined
                        }
                      >
                        {selected && <Crown className="w-3 h-3" />}
                        {p.name} {p.bidInput.trim() ? `(${p.bidInput.trim()})` : ''}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </StageCard>
      )}

      {/* STEP 3: YES / NO / ×2 SIDE-BETS */}
      {step === 'betting' && activeStar && (
        <StageCard
          eyebrow={currentStunt.title}
          title={`${activeStar.name} claims ${activeStar.bidInput.trim() || '?'} ${currentStunt.metricUnit}`}
          hint="Back YES or NO (+1 right). Toggle ×2 for +2 right / −1 wrong."
          accentColor={game.accentColor}
          footer={
            <PrimaryButton
              tone="emerald"
              size="lg"
              fullWidth
              icon={<Flame className="w-4 h-4" />}
              onClick={goToShowtime}
            >
              Launch Showtime Clock
            </PrimaryButton>
          }
        >
          <div className="space-y-2">
            {roster
              .filter((p) => p.id !== activeStar.id)
              .map((p) => {
                const bet = sideBets[p.id];
                const col = getMarkerColor(p.colorId);
                return (
                  <div
                    key={p.id}
                    className="p-2.5 rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] flex flex-wrap items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: col.hex }}
                      />
                      <span className="text-sm font-bold text-[#1F2430] truncate">{p.name}</span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => toggleSideBet(p.id, 'yes')}
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-extrabold border transition ${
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
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-extrabold border transition ${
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
        </StageCard>
      )}

      {/* STEP 4: SHOWTIME CLOCK, LIVE REP COUNTER & PAYOUT */}
      {step === 'showtime' && activeStar && (
        outcome === null ? (
          <StageCard
            eyebrow={currentStunt.title}
            title={`${activeStar.name} needs ${activeStar.bidInput.trim() || '?'} ${currentStunt.metricUnit}`}
            accentColor={game.accentColor}
          >
            <div className="space-y-4">
              {/* Duration Stopwatch OR Countdown + Live Rep Counter */}
              {isDurationStunt ? (
                <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] p-5 text-center space-y-3">
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E]">
                    Elapsed Stopwatch · Target {activeStarBidNum ?? '?'}s
                  </p>
                  <div
                    className={`font-display text-6xl font-extrabold tabular-nums ${
                      activeStarBidNum !== null && elapsedSeconds >= activeStarBidNum
                        ? 'text-[#047857]'
                        : 'text-[#1F2430]'
                    }`}
                  >
                    {Math.floor(elapsedSeconds / 60)}:
                    {String(elapsedSeconds % 60).padStart(2, '0')}
                  </div>
                  {activeStarBidNum !== null && activeStarBidNum > 0 && (
                    <>
                      <div className="h-3 rounded-full bg-white overflow-hidden border border-[#D3C9B8]">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${Math.min(100, (elapsedSeconds / activeStarBidNum) * 100)}%`,
                            backgroundColor:
                              elapsedSeconds >= activeStarBidNum ? '#047857' : '#1D4ED8',
                          }}
                        />
                      </div>
                      <p
                        className={`text-xs font-extrabold ${
                          elapsedSeconds >= activeStarBidNum ? 'text-[#047857]' : 'text-[#525B6E]'
                        }`}
                      >
                        {elapsedSeconds >= activeStarBidNum
                          ? `✓ Target ${activeStarBidNum}s Reached!`
                          : `${Math.max(0, activeStarBidNum - elapsedSeconds)}s left to beat target`}
                      </p>
                    </>
                  )}
                  <div className="flex justify-center gap-2">
                    <PrimaryButton
                      size="md"
                      tone={timerRunning ? 'amber' : 'emerald'}
                      icon={timerRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                      onClick={() => {
                        setTimerRunning((r) => !r);
                        playClick(soundEnabled);
                      }}
                    >
                      {timerRunning ? 'Pause' : elapsedSeconds > 0 ? 'Resume' : 'Start Stopwatch'}
                    </PrimaryButton>
                    <SecondaryButton
                      size="md"
                      variant="outline"
                      icon={<RotateCcw className="w-4 h-4" />}
                      onClick={() => {
                        setTimerRunning(false);
                        setElapsedSeconds(0);
                        playClick(soundEnabled);
                      }}
                    >
                      Reset
                    </SecondaryButton>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] p-4 text-center space-y-2.5">
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E]">
                      {timerDuration}s Clock
                    </p>
                    <div
                      className={`font-display text-5xl font-extrabold tabular-nums ${
                        countdownTimer.remainingSeconds <= 10 && countdownTimer.remainingSeconds > 0
                          ? 'text-[#BE123C]'
                          : 'text-[#1F2430]'
                      }`}
                    >
                      0:{String(countdownTimer.remainingSeconds).padStart(2, '0')}
                    </div>
                    <div className="h-2.5 rounded-full bg-white overflow-hidden border border-[#D3C9B8]">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${timerPct}%`,
                          backgroundColor: countdownTimer.remainingSeconds <= 10 ? '#BE123C' : '#047857',
                        }}
                      />
                    </div>
                    <div className="flex justify-center gap-2">
                      <PrimaryButton
                        size="sm"
                        tone={countdownTimer.running ? 'amber' : 'emerald'}
                        icon={countdownTimer.running ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                        onClick={() => {
                          if (countdownTimer.running) {
                            countdownTimer.pause();
                          } else {
                            countdownTimer.start();
                            playClick(soundEnabled);
                          }
                        }}
                      >
                        {countdownTimer.running ? 'Pause' : 'Start'}
                      </PrimaryButton>
                      <SecondaryButton
                        size="sm"
                        variant="outline"
                        icon={<RotateCcw className="w-3.5 h-3.5" />}
                        onClick={() => {
                          countdownTimer.reset(timerDuration);
                          playClick(soundEnabled);
                        }}
                      >
                        Reset
                      </SecondaryButton>
                    </div>
                  </div>

                  {/* Live Rep Counter */}
                  <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] p-4 text-center space-y-2.5 flex flex-col justify-between">
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E]">
                      Live Count
                    </p>
                    <div className="font-display text-5xl font-extrabold text-[#1D4ED8] tabular-nums">
                      {repCount}
                    </div>
                    {activeStarBidNum !== null && (
                      <p
                        className={`text-xs font-extrabold ${
                          repCount >= activeStarBidNum ? 'text-[#047857]' : 'text-[#525B6E]'
                        }`}
                      >
                        {repCount >= activeStarBidNum
                          ? `✓ Target ${activeStarBidNum} Reached!`
                          : `${Math.max(0, activeStarBidNum - repCount)} to go`}
                      </p>
                    )}
                    <div className="flex items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setRepCount((c) => Math.max(0, c - 1));
                          playClick(soundEnabled);
                        }}
                        className="w-10 h-10 rounded-xl bg-white border border-[#D3C9B8] text-[#1F2430] hover:bg-[#F5EFE6] flex items-center justify-center font-bold"
                        aria-label="Decrease count"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <PrimaryButton
                        size="sm"
                        tone="cobalt"
                        className="flex-1 h-10"
                        icon={<Plus className="w-4 h-4" />}
                        onClick={() => {
                          setRepCount((c) => {
                            const next = c + 1;
                            if (activeStarBidNum !== null && next === activeStarBidNum) {
                              playChime(soundEnabled);
                            } else {
                              playClick(soundEnabled);
                            }
                            return next;
                          });
                        }}
                      >
                        Count +1
                      </PrimaryButton>
                    </div>
                  </div>
                </div>
              )}

              {/* Outcome Verdict Buttons */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-[#EDE7DC]">
                <PrimaryButton
                  tone="emerald"
                  size="lg"
                  fullWidth
                  icon={<CheckCircle2 className="w-5 h-5" />}
                  onClick={() => resolveShowtime('nailed')}
                >
                  Stunt Nailed! (+3)
                </PrimaryButton>
                <PrimaryButton
                  tone="coral"
                  size="lg"
                  fullWidth
                  icon={<ThumbsDown className="w-5 h-5" />}
                  onClick={() => resolveShowtime('failed')}
                >
                  Fell Short!
                </PrimaryButton>
              </div>
            </div>
          </StageCard>
        ) : (
          <RoundEndCard
            eyebrow={`Round ${round} Payout`}
            title={
              outcome === 'nailed'
                ? `🎉 ${activeStar.name} Nailed It!`
                : `💥 ${activeStar.name} Fell Short!`
            }
            detail="Points banked to standings & Scoreboard."
            tone={outcome === 'nailed' ? 'emerald' : 'coral'}
            hideHallOfFame
            primaryAction={{
              label: 'Next Round — Fresh Stunt',
              onClick: startNextRound,
              icon: <ArrowRight className="w-4 h-4" />,
              tone: 'ink',
            }}
          >
            {payouts && (
              <div className="space-y-1.5">
                {payouts.map((row) => (
                  <div
                    key={row.playerId}
                    className="px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] flex items-center justify-between text-xs font-bold"
                  >
                    <span className="text-[#1F2430] truncate pr-2">
                      <strong>{row.playerName}</strong> ·{' '}
                      <span className="text-[#525B6E]">{row.betSummary}</span>
                    </span>
                    <span
                      className={`text-sm font-extrabold tabular-nums shrink-0 ${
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
          </RoundEndCard>
        )
      )}

      {/* COLLAPSIBLE STANDINGS */}
      <CollapsiblePanel
        title={`Race to ${WIN_TARGET} Standings`}
        badge={leader ? `${leader.name}: ${leader.points}/${WIN_TARGET}` : undefined}
        icon={<Award className="w-4 h-4 text-[#D97706]" />}
      >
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
      </CollapsiblePanel>

      {/* OPTIONS DISCLOSURE (Collapsed by Default) */}
      <OptionsDisclosure
        label="Options"
        summary={[propSummary, `${roster.length} Players`, `${timerDuration}s`]}
      >
        <ChoicePills<PropFilter>
          label="Prop Filter"
          value={propFilter}
          onChange={(next) => {
            setPropFilter(next);
            setDeckIdx(0);
            playClick(soundEnabled);
          }}
          size="sm"
          options={[
            { value: 'zero-whiteboard', label: 'Zero + Board', badge: String(zeroWhiteboardCount) },
            { value: 'household', label: 'Household', badge: String(householdCount) },
            { value: 'all', label: 'All Stunts', badge: String(WANNA_BET_STUNTS.length) },
          ]}
        />

        <ChoicePills<30 | 60>
          label="Showtime Clock Override"
          value={timerDuration}
          onChange={(sec) => {
            if (timerRunning || countdownTimer.running) return;
            setTimerDuration(sec);
            countdownTimer.setDuration(sec, false);
          }}
          size="sm"
          options={[
            { value: 30, label: '30s' },
            { value: 60, label: '60s' },
          ]}
        />

        {!sync.isLiveRoom && (
          <div className="space-y-2 pt-2 border-t border-[#EDE7DC]">
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E]">
              Players ({roster.length})
            </div>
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
              <PrimaryButton
                type="submit"
                size="sm"
                tone="cobalt"
                disabled={!newName.trim() || roster.length >= 12}
                icon={<Check className="w-3.5 h-3.5" />}
              >
                Add
              </PrimaryButton>
            </form>
          </div>
        )}

        <div className="flex flex-wrap gap-2 pt-2 border-t border-[#EDE7DC]">
          <SecondaryButton
            size="sm"
            variant="outline"
            icon={<Shuffle className="w-3.5 h-3.5" />}
            onClick={reshuffleDeck}
          >
            Shuffle Deck
          </SecondaryButton>
          <ConfirmButton
            label={`Reset Race to ${WIN_TARGET}`}
            confirmLabel="Confirm Reset?"
            icon={<RotateCcw className="w-3.5 h-3.5" />}
            onConfirm={resetMatch}
          />
        </div>
      </OptionsDisclosure>
    </div>
  );
};

export default WannaBetModule;
