import type React from 'react';
import { useEffect, useMemo, useState } from 'react';
import {
  Shuffle,
  Lock,
  Sparkles,
  Trophy,
  Check,
  Timer,
  ArrowRight,
  Heart,
  Crown,
  Eye,
  Coins,
  Radio,
  RotateCcw,
  Users,
} from 'lucide-react';
import type { GameCompanionProps, MarkerColorId } from '../../types/game';
import { PrivacyCurtain } from '../../components/PrivacyCurtain';
import { useGameSync } from '../../hooks/useGameSync';
import { getMarkerColor } from '../../utils/colors';
import { playChime, playClick } from '../../utils/audio';
import {
  SAY_ANYTHING_PROMPTS,
  SAY_ANYTHING_VIBES,
  type SayAnythingPrompt,
  type SayAnythingVibe,
} from '../data/say-anything';

type SayAnythingPlayMode = 'competitive' | 'coop';

interface CoopSayAnythingRound {
  round: number;
  judgeName: string;
  promptText: string;
  judgePickLabel: string;
  firstPickLabel: string | null;
  secondPickLabel: string | null;
  points: 0 | 1 | 2;
  outcome: 'bullseye' | 'warm-read' | 'miss';
}

function getCoopFriendshipRank(
  score: number,
  maxScore: number
): { title: string; badge: string; subtitle: string } {
  const pct = maxScore > 0 ? score / maxScore : 0;
  if (pct >= 0.85) {
    return {
      title: 'Soulmates & Mind Readers! 💞',
      badge: 'PURE TELEPATHY',
      subtitle: `${score} / ${maxScore} Warmth Points — you practically finish each other’s thoughts!`,
    };
  }
  if (pct >= 0.65) {
    return {
      title: 'Inner Circle Besties! 🏡✨',
      badge: 'HEART-TO-HEART CREW',
      subtitle: `${score} / ${maxScore} Warmth Points — hilarious, thoughtful, and deeply in sync!`,
    };
  }
  if (pct >= 0.45) {
    return {
      title: 'Cozy Fireside Friends! ☕',
      badge: 'WARM & COZY',
      subtitle: `${score} / ${maxScore} Warmth Points — plenty of laughs and sweet moments around the table!`,
    };
  }
  return {
    title: 'Full of Surprises! 🎉',
    badge: 'WILD CARD CREW',
    subtitle: `${score} / ${maxScore} Warmth Points — everyone kept the table guessing and learned new stories tonight!`,
  };
}

interface AnswerSlot {
  slotNumber: number;
  id: string;
  label: string;
  colorId: MarkerColorId;
  playerId: string | null;
}

interface SayAnythingPublicState {
  playMode: SayAnythingPlayMode;
  round: number;
  coopTargetRounds: number;
  coopScore: number;
  coopFirstPickId: string | null;
  coopSecondPickId: string | null;
  coopHistory: CoopSayAnythingRound[];
  coopFinished: boolean;
  prompt: SayAnythingPrompt;
  judgeId: string | null;
  judgeName: string;
  phase: 'answering' | 'betting' | 'revealed';
  slots: { slotNumber: number; id: string; label: string; colorId: MarkerColorId }[];
  digitalBettorCount: number;
  /** STRICTLY null until phase === 'revealed'! */
  pickedSlot: {
    slotNumber: number;
    id: string;
    label: string;
    note: string;
  } | null;
}

interface SayAnythingPrivateState {
  isJudge: boolean;
  lockedSlotId: string | null;
  lockedSlotNumber: number | null;
  lockedSlotLabel: string | null;
  lockedNote: string;
  myDigitalBets: Record<string, number>;
}

function shufflePrompts<T>(arr: readonly T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const SLOT_COLORS: MarkerColorId[] = [
  'coral',
  'cobalt',
  'emerald',
  'marigold',
  'plum',
  'teal',
  'crimson',
  'indigo',
  'cyan',
  'lime',
  'magenta',
];

const SayAnythingModule: React.FC<GameCompanionProps> = ({
  game,
  players,
  awardPoints,
  openScorekeeper,
  openTimer,
  soundEnabled,
}) => {
  const sync = useGameSync<SayAnythingPublicState, SayAnythingPrivateState>(game.id);

  const [playMode, setPlayMode] = useState<SayAnythingPlayMode>('competitive');
  const [coopCustomRounds, setCoopCustomRounds] = useState<number | null>(null);
  const [coopScore, setCoopScore] = useState(0);
  const [coopFirstPickId, setCoopFirstPickId] = useState<string | null>(null);
  const [coopSecondPickId, setCoopSecondPickId] = useState<string | null>(null);
  const [coopHistory, setCoopHistory] = useState<CoopSayAnythingRound[]>([]);
  const [coopScoreSynced, setCoopScoreSynced] = useState(false);

  const [vibeFilter, setVibeFilter] = useState<'all' | SayAnythingVibe>('all');
  const [deck, setDeck] = useState<SayAnythingPrompt[]>(() =>
    shufflePrompts(SAY_ANYTHING_PROMPTS)
  );
  const [deckIdx, setDeckIdx] = useState(0);
  const [round, setRound] = useState(1);
  const [judgeIndex, setJudgeIndex] = useState(0);
  const [fallbackSlotCount, setFallbackSlotCount] = useState(5);

  // Select-O-Matic secret state (Host authoritative)
  const [curtainKey, setCurtainKey] = useState(0);
  const [selectedSlotId, setSelectedSlotId] = useState<string | null>(null);
  const [pickNote, setPickNote] = useState('');
  const [pickLocked, setPickLocked] = useState(false);
  const [pickRevealed, setPickRevealed] = useState(false);

  // Guest Judge local draft before locking
  const [guestSelectedSlotId, setGuestSelectedSlotId] = useState<string | null>(null);
  const [guestNoteDraft, setGuestNoteDraft] = useState('');
  const [guestBetDraft, setGuestBetDraft] = useState<Record<string, number>>({});

  // Optional digital bets received from Guests in Live Table (memberId -> { slotId: 1 | 2 })
  const [guestBets, setGuestBets] = useState<Record<string, Record<string, number>>>({});

  // Betting chips on winning answer (0, 1, or 2 per non-Judge player)
  const [winningChips, setWinningChips] = useState<Record<string, 0 | 1 | 2>>({});
  const [roundScored, setRoundScored] = useState(false);

  const filteredDeck = useMemo(() => {
    if (vibeFilter === 'all') return deck;
    const subset = deck.filter((p) => p.vibe === vibeFilter);
    return subset.length > 0 ? subset : deck;
  }, [deck, vibeFilter]);

  const currentPrompt = filteredDeck[deckIdx % filteredDeck.length];
  const vibeMeta =
    SAY_ANYTHING_VIBES.find((v) => v.id === currentPrompt.vibe) ?? SAY_ANYTHING_VIBES[0];

  const activeRoster = useMemo(() => {
    if (sync.isLiveRoom && sync.members.length > 0) {
      return sync.members.map((m) => ({
        id: m.id,
        name: m.name,
        colorId: m.colorId,
      }));
    }
    return players.map((p) => ({
      id: p.id,
      name: p.name,
      colorId: p.colorId,
    }));
  }, [sync.isLiveRoom, sync.members, players]);

  const judgePlayer =
    activeRoster.length > 0 ? activeRoster[judgeIndex % activeRoster.length] : null;
  const nonJudgePlayers = useMemo(
    () => (judgePlayer ? activeRoster.filter((p) => p.id !== judgePlayer.id) : activeRoster),
    [activeRoster, judgePlayer]
  );

  const slots: AnswerSlot[] = useMemo(() => {
    if (nonJudgePlayers.length >= 2) {
      return nonJudgePlayers.map((p, idx) => ({
        slotNumber: idx + 1,
        id: p.id,
        label: p.name,
        colorId: p.colorId,
        playerId: p.id,
      }));
    }
    return Array.from({ length: fallbackSlotCount }, (_, idx) => ({
      slotNumber: idx + 1,
      id: `slot-${idx + 1}`,
      label: `Answer #${idx + 1}`,
      colorId: SLOT_COLORS[idx % SLOT_COLORS.length],
      playerId: null,
    }));
  }, [nonJudgePlayers, fallbackSlotCount]);

  const chosenSlot = slots.find((s) => s.id === selectedSlotId) ?? null;
  const coopTargetRounds = coopCustomRounds ?? (activeRoster.length >= 3 ? activeRoster.length : 6);
  const coopFinished = playMode === 'coop' && pickRevealed && round >= coopTargetRounds;

  const totalWinningChips = useMemo(
    () => Object.values(winningChips).reduce<number>((sum, n) => sum + n, 0),
    [winningChips]
  );
  const judgeBonus = Math.min(3, totalWinningChips);

  const recordCoopRevealIfNeeded = (chosenId: string) => {
    if (playMode !== 'coop') return;
    if (coopHistory.some((h) => h.round === round)) return;
    const picked = slots.find((s) => s.id === chosenId);
    const firstSlot = slots.find((s) => s.id === coopFirstPickId) ?? null;
    const secondSlot = slots.find((s) => s.id === coopSecondPickId) ?? null;
    const points: 0 | 1 | 2 =
      coopFirstPickId === chosenId ? 2 : coopSecondPickId === chosenId ? 1 : 0;
    const outcome: 'bullseye' | 'warm-read' | 'miss' =
      points === 2 ? 'bullseye' : points === 1 ? 'warm-read' : 'miss';

    setCoopScore((s) => s + points);
    setCoopHistory((prev) => [
      ...prev,
      {
        round,
        judgeName: judgePlayer?.name ?? 'Judge',
        promptText: currentPrompt.text,
        judgePickLabel: picked ? `#${picked.slotNumber} ${picked.label}` : 'Favorite',
        firstPickLabel: firstSlot ? `#${firstSlot.slotNumber} ${firstSlot.label}` : null,
        secondPickLabel: secondSlot ? `#${secondSlot.slotNumber} ${secondSlot.label}` : null,
        points,
        outcome,
      },
    ]);
  };

  // Host receives Guest Judge's private Select-O-Matic pick & reveal + optional Guest digital bets + Co-op Consensus Picks!
  useEffect(() => {
    if (!sync.isLiveRoom || !sync.isHost) return;
    sync.onAction((from, type, payload) => {
      if (
        type === 'set-coop-picks' &&
        playMode === 'coop' &&
        from.id !== judgePlayer?.id &&
        pickLocked &&
        !pickRevealed
      ) {
        const data = payload as { firstPickId?: string | null; secondPickId?: string | null } | undefined;
        const nextFirst = typeof data?.firstPickId === 'string' ? data.firstPickId : null;
        const nextSecond =
          typeof data?.secondPickId === 'string' && data.secondPickId !== nextFirst
            ? data.secondPickId
            : null;
        setCoopFirstPickId(nextFirst);
        setCoopSecondPickId(nextSecond);
        playClick(soundEnabled);
        return;
      }
      if (type === 'place-bets' && from.id !== judgePlayer?.id && pickLocked && !pickRevealed) {
        const raw = (payload as { bets?: Record<string, number> } | undefined)?.bets;
        if (!raw || typeof raw !== 'object') return;
        const sanitized: Record<string, number> = {};
        let total = 0;
        for (const [slotId, count] of Object.entries(raw)) {
          const n = Math.max(0, Math.min(2, Math.floor(Number(count) || 0)));
          if (n > 0 && total + n <= 2) {
            sanitized[slotId] = n;
            total += n;
          }
        }
        setGuestBets((prev) => ({ ...prev, [from.id]: sanitized }));
        playClick(soundEnabled);
        return;
      }
      if (from.id !== judgePlayer?.id) return;
      if (type === 'judge-pick') {
        const data = payload as { slotId?: string; slot?: string; note?: string } | undefined;
        const targetId = data?.slotId ?? data?.slot;
        if (!targetId) return;
        setSelectedSlotId(targetId);
        setPickNote((data?.note ?? '').trim());
        setPickLocked(true);
        setPickRevealed(false);
        playChime(soundEnabled);
      } else if (type === 'unlock-pick') {
        setPickLocked(false);
        setPickRevealed(false);
        playClick(soundEnabled);
      } else if (type === 'reveal-pick' && selectedSlotId) {
        if (playMode === 'coop') {
          recordCoopRevealIfNeeded(selectedSlotId);
        } else {
          // Pre-populate winningChips from any digital bets placed on the chosen slot
          const autoChips: Record<string, 0 | 1 | 2> = {};
          Object.entries(guestBets).forEach(([memberId, bets]) => {
            const onWinner = Math.max(0, Math.min(2, bets[selectedSlotId] ?? 0)) as 0 | 1 | 2;
            if (onWinner > 0) autoChips[memberId] = onWinner;
          });
          setWinningChips((prev) => ({ ...autoChips, ...prev }));
        }
        setPickRevealed(true);
        playChime(soundEnabled);
      }
    });
  });

  // Reset Guest Judge & bet drafts when round/prompt changes
  const guestPromptKey = sync.publicState
    ? `${sync.publicState.round}-${sync.publicState.prompt.id}`
    : '';
  useEffect(() => {
    if (!sync.isGuest) return;
    setGuestSelectedSlotId(null);
    setGuestNoteDraft('');
    setGuestBetDraft({});
  }, [sync.isGuest, guestPromptKey]);

  // Host publishes Live Table state with STRICT ZERO-LEAK PRIVACY!
  useEffect(() => {
    if (!sync.isLiveRoom || !sync.isHost) return;

    const currentPhase: 'answering' | 'betting' | 'revealed' = pickRevealed
      ? 'revealed'
      : pickLocked
        ? 'betting'
        : 'answering';

    const publicState: SayAnythingPublicState = {
      playMode,
      round,
      coopTargetRounds,
      coopScore,
      coopFirstPickId,
      coopSecondPickId,
      coopHistory,
      coopFinished,
      prompt: currentPrompt,
      judgeId: judgePlayer?.id ?? null,
      judgeName: judgePlayer?.name ?? 'Judge',
      phase: currentPhase,
      slots: slots.map((s) => ({
        slotNumber: s.slotNumber,
        id: s.id,
        label: s.label,
        colorId: s.colorId,
      })),
      digitalBettorCount: Object.values(guestBets).filter(
        (b) => Object.values(b).reduce((sum, n) => sum + n, 0) > 0
      ).length,
      // STRICTLY null until pickRevealed === true!
      pickedSlot:
        pickRevealed && chosenSlot
          ? {
              slotNumber: chosenSlot.slotNumber,
              id: chosenSlot.id,
              label: chosenSlot.label,
              note: pickNote.trim(),
            }
          : null,
    };

    const privateByMemberId: Record<string, SayAnythingPrivateState> = {};
    sync.members.forEach((m) => {
      const isJudge = Boolean(judgePlayer && m.id === judgePlayer.id);
      privateByMemberId[m.id] = {
        isJudge,
        lockedSlotId: isJudge && pickLocked ? selectedSlotId : null,
        lockedSlotNumber: isJudge && pickLocked ? chosenSlot?.slotNumber ?? null : null,
        lockedSlotLabel: isJudge && pickLocked ? chosenSlot?.label ?? null : null,
        lockedNote: isJudge && pickLocked ? pickNote.trim() : '',
        myDigitalBets: !isJudge ? guestBets[m.id] ?? {} : {},
      };
    });

    sync.publishState(publicState, privateByMemberId);
  }, [
    sync.isLiveRoom,
    sync.isHost,
    sync.members,
    sync.publishState,
    playMode,
    round,
    coopTargetRounds,
    coopScore,
    coopFirstPickId,
    coopSecondPickId,
    coopHistory,
    coopFinished,
    currentPrompt,
    judgePlayer?.id,
    judgePlayer?.name,
    slots,
    guestBets,
    pickLocked,
    pickRevealed,
    selectedSlotId,
    chosenSlot,
    pickNote,
  ]);

  // ==================== GUEST LIVE TABLE VIEW ====================
  if (sync.isGuest) {
    const pub = sync.publicState;
    const priv = sync.myPrivate;

    if (!pub) {
      return (
        <div className="cardstock-card rounded-2xl p-8 text-center space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#FFF7ED] text-[#9A3412] border border-[#FED7AA]">
            <Radio className="w-3.5 h-3.5 animate-pulse" />
            Live Table · Room {sync.roomCode}
          </div>
          <h3 className="font-display text-2xl font-extrabold text-[#1F2430]">
            Syncing Say Anything Prompt…
          </h3>
        </div>
      );
    }

    const vMeta =
      SAY_ANYTHING_VIBES.find((v) => v.id === pub.prompt.vibe) ?? SAY_ANYTHING_VIBES[0];
    const amJudge = Boolean(priv?.isJudge || (sync.me && pub.judgeId === sync.me.id));
    const isGuestCoop = pub.playMode === 'coop';
    const guestMaxScore = pub.coopTargetRounds * 2;
    const guestCoopRank =
      isGuestCoop && pub.coopFinished
        ? getCoopFriendshipRank(pub.coopScore, guestMaxScore)
        : null;
    const guestFirstSlot = pub.slots.find((s) => s.id === pub.coopFirstPickId) ?? null;
    const guestSecondSlot = pub.slots.find((s) => s.id === pub.coopSecondPickId) ?? null;
    const guestCoopRoundOutcome =
      isGuestCoop && pub.phase === 'revealed' && pub.pickedSlot
        ? pub.coopFirstPickId === pub.pickedSlot.id
          ? { pts: 2, label: '🎯 BULLSEYE! +2 Warmth Pts', tone: 'bg-[#ECFDF5] border-[#059669] text-[#065F46]' }
          : pub.coopSecondPickId === pub.pickedSlot.id
            ? { pts: 1, label: '💛 WARM READ! +1 Warmth Pt (Backup Pick!)', tone: 'bg-[#FFFBEB] border-[#F59E0B] text-[#92400E]' }
            : { pts: 0, label: '😮 PLOT TWIST! 0 Pts — Kept You Guessing!', tone: 'bg-[#FAF7F2] border-[#D3C9B8] text-[#525B6E]' }
        : null;

    const handleGuestToggleCoopPick = (slotId: string) => {
      let nextFirst = pub.coopFirstPickId;
      let nextSecond = pub.coopSecondPickId;
      if (nextFirst === slotId) {
        nextFirst = nextSecond;
        nextSecond = null;
      } else if (nextSecond === slotId) {
        nextSecond = null;
      } else if (!nextFirst) {
        nextFirst = slotId;
      } else {
        nextSecond = slotId;
      }
      sync.sendAction('set-coop-picks', { firstPickId: nextFirst, secondPickId: nextSecond });
      playClick(soundEnabled);
    };

    return (
      <div className="space-y-5">
        {/* Guest Status Bar */}
        <div className="cardstock-card rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
              <Radio className="w-3.5 h-3.5" />
              Live Table · Round {pub.round}
              {isGuestCoop ? ` / ${pub.coopTargetRounds}` : ''}
            </span>
            {isGuestCoop && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold bg-[#FFF7ED] text-[#9A3412] border border-[#FED7AA]">
                <Heart className="w-3.5 h-3.5 text-[#C2410C]" />
                Warmth: {pub.coopScore} / {guestMaxScore}
              </span>
            )}
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]">
              <Crown className="w-3.5 h-3.5" />
              Judge: {pub.judgeName}
              {amJudge ? ' (You!)' : ''}
            </span>
          </div>
          <button
            type="button"
            onClick={openScorekeeper}
            className="inline-flex items-center gap-1 text-xs font-bold text-[#1D4ED8] hover:underline"
          >
            <Trophy className="w-3.5 h-3.5" />
            Scoreboard
          </button>
        </div>

        {/* Guest Co-op Friendship Rank Banner */}
        {guestCoopRank && (
          <div className="rounded-3xl bg-[#FFF7ED] border-2 border-[#C2410C] p-6 text-center shadow-sm space-y-2.5">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#C2410C] text-white">
              <Heart className="w-3.5 h-3.5" />
              {guestCoopRank.badge} • Co-op Complete
            </span>
            <h3 className="font-display text-3xl font-extrabold text-[#1F2430]">
              {guestCoopRank.title}
            </h3>
            <p className="text-sm font-semibold text-[#525B6E]">{guestCoopRank.subtitle}</p>
          </div>
        )}

        {/* Public Judge Prompt */}
        <div className="cardstock-card rounded-2xl p-6 sm:p-8">
          <div className="flex items-center justify-between gap-2 mb-4">
            <span
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider border"
              style={{
                backgroundColor: vMeta.softBg,
                color: vMeta.softText,
                borderColor: vMeta.border,
              }}
            >
              <Heart className="w-3.5 h-3.5" />
              {vMeta.label}
            </span>
            <span className="text-xs font-bold text-[#525B6E] uppercase tracking-wider">
              {pub.phase === 'answering'
                ? 'Write Answers'
                : pub.phase === 'betting'
                  ? isGuestCoop
                    ? 'Consensus Picks!'
                    : 'Place 2 Picks!'
                  : 'Pick Revealed!'}
            </span>
          </div>

          <div className="whiteboard-frame rounded-2xl p-6 sm:p-9 text-center">
            <p className="text-xs font-bold uppercase tracking-widest text-[#6B7280] mb-3">
              {pub.judgeName} asks the table:
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1F2430] leading-snug">
              &ldquo;{pub.prompt.text}&rdquo;
            </h2>
          </div>
        </div>

        {/* Guest Judge's Private Select-O-Matic */}
        {amJudge && pub.phase === 'answering' && (
          <div className="cardstock-card rounded-2xl p-5 sm:p-6 border-2 border-[#EA580C] space-y-4">
            <div>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#FFF7ED] text-[#9A3412] border border-[#FED7AA] mb-1.5">
                <Crown className="w-3.5 h-3.5" />
                Your Private Select-O-Matic (Judge Only)
              </span>
              <h3 className="font-display text-xl font-extrabold text-[#1F2430]">
                Tap Your Single Favorite Whiteboard!
              </h3>
              <p className="text-xs text-[#525B6E]">
                Nobody else — not even the Host — will see your pick until you tap Reveal!
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {pub.slots.map((slot) => {
                const active = guestSelectedSlotId === slot.id;
                const color = getMarkerColor(slot.colorId);
                return (
                  <button
                    key={slot.id}
                    type="button"
                    onClick={() => {
                      setGuestSelectedSlotId(slot.id);
                      playClick(soundEnabled);
                    }}
                    className={`p-3 rounded-xl border-2 text-left transition flex items-center gap-2.5 ${
                      active
                        ? 'text-white shadow-sm'
                        : 'bg-[#FAF7F2] border-[#E5DFD3] text-[#1F2430] hover:bg-white'
                    }`}
                    style={
                      active
                        ? { backgroundColor: color.buttonBg, borderColor: color.buttonBg }
                        : undefined
                    }
                  >
                    <span
                      className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-extrabold shrink-0 ${
                        active
                          ? 'bg-white/20 text-white'
                          : 'bg-white text-[#1F2430] border border-[#D3C9B8]'
                      }`}
                    >
                      #{slot.slotNumber}
                    </span>
                    <span className="font-bold text-sm truncate">{slot.label}</span>
                  </button>
                );
              })}
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#525B6E] mb-1">
                Optional Short Answer Label (shown on reveal)
              </label>
              <input
                type="text"
                value={guestNoteDraft}
                onChange={(e) => setGuestNoteDraft(e.target.value)}
                placeholder="e.g. Teleporting to the fridge..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#EA580C]"
              />
            </div>

            <button
              type="button"
              disabled={!guestSelectedSlotId}
              onClick={() => {
                if (!guestSelectedSlotId) return;
                sync.sendAction('judge-pick', {
                  slotId: guestSelectedSlotId,
                  note: guestNoteDraft.trim(),
                });
                playChime(soundEnabled);
              }}
              className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl font-extrabold text-sm text-white bg-[#C2410C] hover:bg-[#9A3412] disabled:opacity-50 shadow-sm transition"
            >
              <Lock className="w-4 h-4" />
              Lock My Secret Pick!
            </button>
          </div>
        )}

        {/* Guest Judge Locked Confirmation + Reveal Button */}
        {amJudge && pub.phase === 'betting' && (
          <div className="cardstock-card rounded-2xl p-6 border-2 border-[#C2410C] text-center space-y-4">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#C2410C] text-white">
              <Lock className="w-3.5 h-3.5" />
              Your Pick Is Privately Locked!
            </span>
            {priv?.lockedSlotLabel && (
              <p className="text-sm font-bold text-[#1F2430]">
                Secretly chosen: <span className="text-[#C2410C]">#{priv.lockedSlotNumber} {priv.lockedSlotLabel}</span>
                {priv.lockedNote ? ` — “${priv.lockedNote}”` : ''}
              </p>
            )}
            <p className="text-xs text-[#525B6E]">
              {isGuestCoop
                ? guestFirstSlot
                  ? `Table locked 1st Pick: #${guestFirstSlot.slotNumber} ${guestFirstSlot.label}${
                      guestSecondSlot
                        ? ` · 2nd Backup: #${guestSecondSlot.slotNumber} ${guestSecondSlot.label}`
                        : ''
                    }. Ready to reveal!`
                  : 'Wait while the rest of the table discusses their 1st Consensus Pick & optional 2nd Backup Pick!'
                : 'Wait while everyone places their 2 Star Tokens on the whiteboards, then reveal!'}
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={() => sync.sendAction('reveal-pick')}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl font-extrabold text-sm text-white bg-[#047857] hover:bg-[#065F46] shadow-sm transition"
              >
                <Eye className="w-4 h-4" />
                Reveal My Pick to Everyone!
              </button>
              <button
                type="button"
                onClick={() => sync.sendAction('unlock-pick')}
                className="px-4 py-3 rounded-xl font-bold text-xs text-[#525B6E] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
              >
                Change Pick
              </button>
            </div>
          </div>
        )}

        {/* Non-Judge Guest Status Banners */}
        {!amJudge && pub.phase === 'answering' && (
          <div className="cardstock-card rounded-2xl p-5 bg-[#FAF7F2] text-center space-y-1.5">
            <p className="font-display text-lg font-bold text-[#1F2430]">
              Write Your Answer on Your Whiteboard!
            </p>
            <p className="text-xs text-[#525B6E]">
              Set it face-up in the center (no duplicates!) while <strong>{pub.judgeName}</strong>{' '}
              secretly picks their favorite.
            </p>
          </div>
        )}

        {!amJudge && pub.phase === 'betting' && (
          isGuestCoop ? (
            <div className="cardstock-card rounded-2xl p-6 border-2 border-[#C2410C] space-y-4">
              <div className="text-center space-y-1.5">
                <div className="mx-auto w-12 h-12 rounded-2xl bg-[#FFF7ED] border border-[#FED7AA] text-[#C2410C] flex items-center justify-center">
                  <Users className="w-6 h-6" />
                </div>
                <h3 className="font-display text-2xl font-extrabold text-[#1F2430]">
                  {pub.judgeName}&apos;s Pick Is LOCKED — Discuss Together!
                </h3>
                <p className="text-sm text-[#525B6E] max-w-md mx-auto">
                  Tap to lock the table&apos;s <strong>1st Consensus Pick (+2 pts)</strong> and
                  optional <strong>2nd Backup Pick (+1 pt)</strong>!
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {pub.slots.map((slot) => {
                  const isFirst = pub.coopFirstPickId === slot.id;
                  const isSecond = pub.coopSecondPickId === slot.id;
                  return (
                    <button
                      key={slot.id}
                      type="button"
                      onClick={() => handleGuestToggleCoopPick(slot.id)}
                      className={`p-3 rounded-xl border-2 text-left flex items-center justify-between gap-2 transition ${
                        isFirst
                          ? 'bg-[#C2410C] text-white border-[#9A3412] shadow-sm'
                          : isSecond
                            ? 'bg-[#FFFBEB] text-[#92400E] border-[#F59E0B]'
                            : 'bg-[#FAF7F2] text-[#1F2430] border-[#E5DFD3] hover:bg-white'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`w-6 h-6 rounded-md text-[11px] font-extrabold flex items-center justify-center shrink-0 ${
                            isFirst
                              ? 'bg-white/20 text-white'
                              : 'bg-white border border-[#D3C9B8] text-[#1F2430]'
                          }`}
                        >
                          #{slot.slotNumber}
                        </span>
                        <span className="text-sm font-bold truncate">{slot.label}</span>
                      </div>
                      {isFirst && (
                        <span className="px-2 py-0.5 rounded-full bg-white text-[#9A3412] text-[10px] font-extrabold shrink-0">
                          🥇 1st (+2)
                        </span>
                      )}
                      {isSecond && (
                        <span className="px-2 py-0.5 rounded-full bg-[#F59E0B] text-[#1F2430] text-[10px] font-extrabold shrink-0">
                          🥈 2nd (+1)
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="cardstock-card rounded-2xl p-6 border-2 border-[#C2410C] space-y-4">
              <div className="text-center space-y-2">
                <div className="mx-auto w-12 h-12 rounded-2xl bg-[#FFF7ED] border border-[#FED7AA] text-[#C2410C] flex items-center justify-center">
                  <Coins className="w-6 h-6" />
                </div>
                <h3 className="font-display text-2xl font-extrabold text-[#1F2430]">
                  {pub.judgeName}&apos;s Pick Is LOCKED — Place Your 2 Star Tokens!
                </h3>
                <p className="text-sm text-[#525B6E] max-w-md mx-auto">
                  Set 2 physical tokens on the table whiteboards — or tap below to lock your 2
                  digital Star Tokens right here!
                </p>
              </div>

              {(() => {
                const totalPlaced = Object.values(guestBetDraft).reduce((s, n) => s + n, 0);
                const adjustChip = (slotId: string, delta: 1 | -1) => {
                  const cur = guestBetDraft[slotId] ?? 0;
                  const nextVal = Math.max(0, Math.min(2, cur + delta));
                  const nextTotal = totalPlaced - cur + nextVal;
                  if (nextTotal > 2 || nextVal === cur) return;
                  const updated: Record<string, number> = { ...guestBetDraft, [slotId]: nextVal };
                  if (nextVal === 0) delete updated[slotId];
                  setGuestBetDraft(updated);
                  sync.sendAction('place-bets', { bets: updated });
                  playClick(soundEnabled);
                };
                return (
                  <div className="space-y-2.5 pt-2 border-t border-[#E5DFD3]">
                    <div className="flex items-center justify-between text-xs font-extrabold uppercase tracking-wider text-[#525B6E]">
                      <span>Optional Digital Star Tokens</span>
                      <span className="text-[#C2410C]">{totalPlaced} / 2 tokens placed</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {pub.slots.map((slot) => {
                        const count = guestBetDraft[slot.id] ?? 0;
                        return (
                          <div
                            key={slot.id}
                            className={`p-2.5 rounded-xl border-2 flex items-center justify-between gap-2 ${
                              count > 0
                                ? 'bg-[#FFF7ED] border-[#C2410C]'
                                : 'bg-[#FAF7F2] border-[#E5DFD3]'
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="w-6 h-6 rounded-md bg-white border border-[#D3C9B8] text-[11px] font-extrabold text-[#1F2430] flex items-center justify-center shrink-0">
                                #{slot.slotNumber}
                              </span>
                              <span className="text-sm font-bold text-[#1F2430] truncate">
                                {slot.label}
                              </span>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                disabled={count === 0}
                                onClick={() => adjustChip(slot.id, -1)}
                                className="w-7 h-7 rounded-lg bg-white border border-[#D3C9B8] text-xs font-extrabold text-[#1F2430] disabled:opacity-40"
                              >
                                −
                              </button>
                              <span className="w-5 text-center text-xs font-extrabold text-[#1F2430]">
                                {count}
                              </span>
                              <button
                                type="button"
                                disabled={totalPlaced >= 2}
                                onClick={() => adjustChip(slot.id, 1)}
                                className="w-7 h-7 rounded-lg bg-[#C2410C] text-white text-xs font-extrabold disabled:opacity-40"
                              >
                                +
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}
            </div>
          )
        )}

        {/* Revealed Pick Celebration on ALL Guest Phones */}
        {pub.phase === 'revealed' && pub.pickedSlot && (
          <div className="cardstock-card rounded-2xl p-6 sm:p-8 text-center border-2 border-[#059669] bg-[#ECFDF5]/60 space-y-3">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#047857] text-white">
              <Sparkles className="w-3.5 h-3.5" />
              {pub.judgeName}&apos;s Favorite Answer!
            </span>
            <div className="flex items-center justify-center gap-3 flex-wrap">
              <span className="px-3.5 py-1.5 rounded-xl bg-[#1F2430] text-white font-display text-2xl font-extrabold">
                #{pub.pickedSlot.slotNumber}
              </span>
              <h3 className="font-display text-3xl sm:text-4xl font-extrabold text-[#1F2430]">
                {pub.pickedSlot.label}
              </h3>
            </div>
            {pub.pickedSlot.note && (
              <p className="text-base font-bold text-[#065F46] italic">
                &ldquo;{pub.pickedSlot.note}&rdquo;
              </p>
            )}
            {guestCoopRoundOutcome && (
              <div
                className={`mt-2 inline-block px-4 py-2 rounded-xl border-2 text-xs font-extrabold ${guestCoopRoundOutcome.tone}`}
              >
                {guestCoopRoundOutcome.label}
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  // ==================== HOST & SOLO VIEW ====================
  const isCoop = playMode === 'coop';
  const coopMaxScore = coopTargetRounds * 2;
  const coopBullseyes = coopHistory.filter((h) => h.outcome === 'bullseye').length;
  const coopWarmReads = coopHistory.filter((h) => h.outcome === 'warm-read').length;
  const coopRank = coopFinished ? getCoopFriendshipRank(coopScore, coopMaxScore) : null;

  const resetRoundPick = () => {
    setSelectedSlotId(null);
    setPickNote('');
    setPickLocked(false);
    setPickRevealed(false);
    setGuestBets({});
    setCoopFirstPickId(null);
    setCoopSecondPickId(null);
    setWinningChips({});
    setRoundScored(false);
    setCurtainKey((k) => k + 1);
  };

  const resetFullCoopOrMode = (nextMode: SayAnythingPlayMode, nextCustomRounds?: number | null) => {
    setPlayMode(nextMode);
    if (nextCustomRounds !== undefined) {
      setCoopCustomRounds(nextCustomRounds);
    }
    setRound(1);
    setJudgeIndex(0);
    setCoopScore(0);
    setCoopHistory([]);
    setCoopScoreSynced(false);
    resetRoundPick();
    playClick(soundEnabled);
  };

  const handleToggleCoopPick = (slotId: string) => {
    if (pickRevealed) return;
    if (coopFirstPickId === slotId) {
      setCoopFirstPickId(coopSecondPickId);
      setCoopSecondPickId(null);
    } else if (coopSecondPickId === slotId) {
      setCoopSecondPickId(null);
    } else if (!coopFirstPickId) {
      setCoopFirstPickId(slotId);
    } else {
      setCoopSecondPickId(slotId);
    }
    playClick(soundEnabled);
  };

  const nextPrompt = (advanceJudge = false) => {
    setDeckIdx((i) => i + 1);
    setRound((r) => r + 1);
    if (advanceJudge && activeRoster.length > 0) {
      setJudgeIndex((j) => (j + 1) % activeRoster.length);
    }
    resetRoundPick();
    playClick(soundEnabled);
  };

  const reshuffleDeck = () => {
    setDeck(shufflePrompts(SAY_ANYTHING_PROMPTS));
    setDeckIdx(0);
    resetRoundPick();
    playChime(soundEnabled);
  };

  const handleLockPick = () => {
    if (!selectedSlotId) return;
    setPickLocked(true);
    setPickRevealed(false);
    playChime(soundEnabled);
  };

  const handleRevealPick = () => {
    if (selectedSlotId) {
      if (isCoop) {
        recordCoopRevealIfNeeded(selectedSlotId);
      } else {
        const autoChips: Record<string, 0 | 1 | 2> = {};
        Object.entries(guestBets).forEach(([memberId, bets]) => {
          const onWinner = Math.max(0, Math.min(2, bets[selectedSlotId] ?? 0)) as 0 | 1 | 2;
          if (onWinner > 0) autoChips[memberId] = onWinner;
        });
        setWinningChips((prev) => ({ ...autoChips, ...prev }));
      }
    }
    setPickRevealed(true);
    playChime(soundEnabled);
  };

  const hostCoopRoundOutcome =
    isCoop && pickRevealed && selectedSlotId
      ? coopFirstPickId === selectedSlotId
        ? {
            pts: 2,
            label: '🎯 BULLSEYE! +2 Warmth Points',
            sub: `Your 1st Consensus Pick nailed ${judgePlayer?.name ?? "the Judge"}'s #1 favorite!`,
            tone: 'bg-[#ECFDF5] border-[#059669] text-[#065F46]',
          }
        : coopSecondPickId === selectedSlotId
          ? {
              pts: 1,
              label: '💛 WARM READ! +1 Warmth Point',
              sub: `Your 2nd Backup Pick saved the round!`,
              tone: 'bg-[#FFFBEB] border-[#F59E0B] text-[#92400E]',
            }
          : {
              pts: 0,
              label: '😮 PLOT TWIST! 0 Points',
              sub: `${judgePlayer?.name ?? 'The Judge'} surprised the whole table this round!`,
              tone: 'bg-[#FAF7F2] border-[#D3C9B8] text-[#525B6E]',
            }
      : null;

  const setPlayerChips = (playerId: string, chips: 0 | 1 | 2) => {
    setWinningChips((prev) => ({ ...prev, [playerId]: chips }));
    playClick(soundEnabled);
  };

  const commitRoundScores = () => {
    if (roundScored || !chosenSlot) return;

    if (chosenSlot.playerId) {
      awardPoints(chosenSlot.playerId, 1, `Say Anything R${round}: Judge's Favorite`);
    }

    nonJudgePlayers.forEach((p) => {
      const chips = winningChips[p.id] || 0;
      if (chips > 0) {
        awardPoints(
          p.id,
          chips,
          `Say Anything R${round}: ${chips} Winning Pick${chips > 1 ? 's' : ''}`
        );
      }
    });

    if (judgePlayer && judgeBonus > 0) {
      awardPoints(judgePlayer.id, judgeBonus, `Say Anything R${round}: Judge Bonus (max 3)`);
    }

    setRoundScored(true);
    playChime(soundEnabled);
  };

  const hostIsJudge =
    !sync.isLiveRoom || Boolean(sync.me && judgePlayer && judgePlayer.id === sync.me.id);

  return (
    <div className="space-y-5">
      {/* Top Bar, Mode Toggle & Vibe Filters */}
      <div className="cardstock-card rounded-2xl p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-1.5 bg-[#FAF7F2] p-1 rounded-xl border border-[#E5DFD3]">
            <button
              type="button"
              onClick={() => resetFullCoopOrMode('competitive')}
              className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition ${
                !isCoop
                  ? 'bg-[#C2410C] text-white shadow-sm'
                  : 'text-[#525B6E] hover:text-[#1F2430]'
              }`}
            >
              Classic Competitive
            </button>
            <button
              type="button"
              onClick={() => resetFullCoopOrMode('coop')}
              className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition ${
                isCoop
                  ? 'bg-[#C2410C] text-white shadow-sm'
                  : 'text-[#525B6E] hover:text-[#1F2430]'
              }`}
            >
              Co-op: Know Your Friend
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => openTimer(45, true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
            >
              <Timer className="w-3.5 h-3.5 text-[#EA580C]" />
              45s Write Timer
            </button>
            <button
              type="button"
              onClick={reshuffleDeck}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-[#1F2430] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
            >
              <Shuffle className="w-3.5 h-3.5" />
              Shuffle {SAY_ANYTHING_PROMPTS.length}
            </button>
            {isCoop && (
              <button
                type="button"
                onClick={() => resetFullCoopOrMode('coop')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-white bg-[#C2410C] hover:bg-[#9A3412] transition"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                New Co-op
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#FFF7ED] text-[#9A3412] border border-[#FED7AA]">
              Round {round}
              {isCoop ? (
                <> / {coopTargetRounds}</>
              ) : (
                activeRoster.length >= 3 && (
                  <>
                    {' '}
                    / {activeRoster.length >= 7 ? activeRoster.length : activeRoster.length * 2}
                  </>
                )
              )}
            </span>
            {sync.isLiveRoom && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-extrabold bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
                <Radio className="w-3 h-3" />
                Live · {sync.members.length}
              </span>
            )}
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#FAF7F2] text-[#1F2430] border border-[#E5DFD3]">
              Prompt {(deckIdx % filteredDeck.length) + 1} / {filteredDeck.length}
            </span>
            {judgePlayer && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]">
                <Crown className="w-3.5 h-3.5" />
                Judge: {judgePlayer.name}
              </span>
            )}
          </div>

          {isCoop && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-bold text-[#525B6E]">Length:</span>
              {activeRoster.length >= 3 && (
                <button
                  type="button"
                  onClick={() => {
                    setCoopCustomRounds(null);
                    playClick(soundEnabled);
                  }}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition ${
                    coopCustomRounds === null
                      ? 'bg-[#1F2430] text-white border-[#1F2430]'
                      : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#F5EFE6]'
                  }`}
                >
                  1× Each ({activeRoster.length})
                </button>
              )}
              {[6, 8, 10].map((len) => (
                <button
                  key={len}
                  type="button"
                  onClick={() => {
                    setCoopCustomRounds(len);
                    playClick(soundEnabled);
                  }}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition ${
                    coopCustomRounds === len
                      ? 'bg-[#1F2430] text-white border-[#1F2430]'
                      : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#F5EFE6]'
                  }`}
                >
                  {len} Rds
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Vibe Pills */}
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => {
              setVibeFilter('all');
              setDeckIdx(0);
              resetRoundPick();
              playClick(soundEnabled);
            }}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
              vibeFilter === 'all'
                ? 'bg-[#1F2430] text-white border-[#1F2430]'
                : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#F5EFE6]'
            }`}
          >
            All Prompts ({SAY_ANYTHING_PROMPTS.length})
          </button>
          {SAY_ANYTHING_VIBES.map((v) => {
            const active = vibeFilter === v.id;
            return (
              <button
                key={v.id}
                type="button"
                onClick={() => {
                  setVibeFilter(v.id);
                  setDeckIdx(0);
                  resetRoundPick();
                  playClick(soundEnabled);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                  active
                    ? 'bg-[#C2410C] text-white border-[#C2410C]'
                    : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#F5EFE6]'
                }`}
              >
                {v.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Cozy Co-op Friendship Rank Banner (After Final Round Reveal!) */}
      {coopRank && (
        <div className="rounded-3xl bg-[#FFF7ED] border-2 border-[#C2410C] p-6 text-center shadow-sm space-y-3">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#C2410C] text-white">
            <Heart className="w-3.5 h-3.5" />
            {coopRank.badge} • {coopTargetRounds}-Round Rotation Complete
          </span>
          <h3 className="font-display text-3xl font-extrabold text-[#1F2430]">
            {coopRank.title}
          </h3>
          <p className="text-sm font-semibold text-[#525B6E] max-w-lg mx-auto">
            {coopRank.subtitle}
          </p>
          <div className="flex flex-wrap justify-center gap-2 pt-1">
            <span className="px-3.5 py-1.5 rounded-xl bg-white border border-[#FED7AA] text-xs font-extrabold text-[#9A3412]">
              Warmth Score: {coopScore} / {coopMaxScore}
            </span>
            <span className="px-3.5 py-1.5 rounded-xl bg-white border border-[#A7F3D0] text-xs font-extrabold text-[#065F46]">
              🎯 {coopBullseyes} Bullseye{coopBullseyes === 1 ? '' : 's'}
            </span>
            <span className="px-3.5 py-1.5 rounded-xl bg-white border border-[#FDE68A] text-xs font-extrabold text-[#92400E]">
              💛 {coopWarmReads} Warm Read{coopWarmReads === 1 ? '' : 's'}
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
            {players.length > 0 && !coopScoreSynced && coopScore > 0 && (
              <button
                type="button"
                onClick={() => {
                  const bonus = Math.max(1, Math.round(coopScore / 2));
                  players.forEach((p) =>
                    awardPoints(p.id, bonus, `Say Anything Co-op (${coopRank.title})`)
                  );
                  setCoopScoreSynced(true);
                  playChime(soundEnabled);
                }}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl font-extrabold text-sm text-[#9A3412] bg-white border-2 border-[#C2410C] hover:bg-[#FFEDD5] transition"
              >
                <Sparkles className="w-4 h-4" />
                Award +{Math.max(1, Math.round(coopScore / 2))} to All Players
              </button>
            )}
            <button
              type="button"
              onClick={() => resetFullCoopOrMode('coop')}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl font-extrabold text-sm text-white bg-[#C2410C] hover:bg-[#9A3412] transition"
            >
              <RotateCcw className="w-4 h-4" />
              Start Fresh Co-op Rotation
            </button>
          </div>
        </div>
      )}

      {/* Main Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Prompt Card + Secret Select-O-Matic */}
        <div className="lg:col-span-7 space-y-5">
          {/* Giant Judge Prompt */}
          <div className="cardstock-card rounded-2xl p-6 sm:p-8">
            <div className="flex items-center justify-between gap-2 mb-4">
              <span
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider border"
                style={{
                  backgroundColor: vibeMeta.softBg,
                  color: vibeMeta.softText,
                  borderColor: vibeMeta.border,
                }}
              >
                <Heart className="w-3.5 h-3.5" />
                {vibeMeta.label}
              </span>
              <button
                type="button"
                onClick={() => nextPrompt(false)}
                className="text-xs font-bold text-[#525B6E] hover:text-[#1F2430] underline"
              >
                Skip Question
              </button>
            </div>

            <div className="whiteboard-frame rounded-2xl p-6 sm:p-9 text-center">
              <p className="text-xs font-bold uppercase tracking-widest text-[#6B7280] mb-3">
                {judgePlayer ? `${judgePlayer.name} asks the table:` : 'Judge reads aloud:'}
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1F2430] leading-snug">
                &ldquo;{currentPrompt.text}&rdquo;
              </h2>
            </div>

            <p className="mt-4 text-xs text-[#525B6E] text-center">
              Everyone else writes 1 answer on their whiteboard and sets it face-up in the center
              (no duplicate answers!).
            </p>
          </div>

          {/* Secret Select-O-Matic Stage */}
          {!pickLocked ? (
            !hostIsJudge ? (
              /* Live Table where a GUEST is the Judge — Host waits fairly without peeking! */
              <div className="cardstock-card rounded-2xl p-6 sm:p-8 text-center border-2 border-[#EA580C]/40 space-y-3">
                <div className="mx-auto w-12 h-12 rounded-2xl bg-[#FFF7ED] border border-[#FED7AA] text-[#EA580C] flex items-center justify-center">
                  <Crown className="w-6 h-6" />
                </div>
                <h3 className="font-display text-2xl font-extrabold text-[#1F2430]">
                  Waiting for {judgePlayer?.name} to Lock Their Pick!
                </h3>
                <p className="text-sm text-[#525B6E] max-w-md mx-auto">
                  The Select-O-Matic is open privately on{' '}
                  <strong>{judgePlayer?.name}&apos;s phone</strong> so you can write your own
                  answer and guess fairly!
                </p>
              </div>
            ) : (
              <PrivacyCurtain
                mode="tap"
                playerName={judgePlayer?.name ?? 'Judge'}
                markerColorId={judgePlayer?.colorId ?? 'coral'}
                resetKey={curtainKey}
                title={
                  judgePlayer
                    ? sync.isLiveRoom
                      ? `Select-O-Matic: Your Secret Pick (${judgePlayer.name})`
                      : `Select-O-Matic: Hand to ${judgePlayer.name}`
                    : 'Select-O-Matic: Judge Eyes Only'
                }
                subtitle="After reading every whiteboard aloud, open this screen to secretly lock in your #1 favorite answer!"
                revealLabel="Open Secret Select-O-Matic"
                doneLabel={selectedSlotId ? 'Lock Secret Pick & Hide Screen' : 'Close Without Locking'}
                onDone={() => {
                  if (selectedSlotId) handleLockPick();
                }}
              >
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-extrabold uppercase tracking-wider text-[#525B6E]">
                      Tap Your Single Favorite Whiteboard
                    </p>
                    {nonJudgePlayers.length < 2 && (
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-semibold text-[#525B6E]">Slots:</span>
                        <select
                          value={fallbackSlotCount}
                          onChange={(e) => setFallbackSlotCount(Number(e.target.value))}
                          className="px-2 py-1 rounded-lg border border-[#D3C9B8] bg-white text-[#1F2430] text-xs font-bold"
                        >
                          {[3, 4, 5, 6, 7, 8, 9, 10, 11].map((n) => (
                            <option key={n} value={n}>
                              1–{n}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {slots.map((slot) => {
                      const active = selectedSlotId === slot.id;
                      const color = getMarkerColor(slot.colorId);
                      return (
                        <button
                          key={slot.id}
                          type="button"
                          onClick={() => {
                            setSelectedSlotId(slot.id);
                            playClick(soundEnabled);
                          }}
                          className={`p-3 rounded-xl border-2 text-left transition flex items-center gap-2.5 ${
                            active
                              ? 'text-white shadow-sm'
                              : 'bg-[#FAF7F2] border-[#E5DFD3] text-[#1F2430] hover:bg-white'
                          }`}
                          style={
                            active
                              ? { backgroundColor: color.buttonBg, borderColor: color.buttonBg }
                              : undefined
                          }
                        >
                          <span
                            className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-extrabold shrink-0 ${
                              active
                                ? 'bg-white/20 text-white'
                                : 'bg-white text-[#1F2430] border border-[#D3C9B8]'
                            }`}
                          >
                            #{slot.slotNumber}
                          </span>
                          <span className="font-bold text-sm truncate">{slot.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-[#525B6E] mb-1">
                      Optional Short Answer Label (shown on reveal)
                    </label>
                    <input
                      type="text"
                      value={pickNote}
                      onChange={(e) => setPickNote(e.target.value)}
                      placeholder="e.g. Teleporting to the fridge..."
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#EA580C]"
                    />
                  </div>
                </div>
              </PrivacyCurtain>
            )
          ) : !pickRevealed ? (
            isCoop ? (
              /* CO-OP CONSENSUS DISCUSSION & 1ST/2ND PICK BOARD */
              <div className="cardstock-card rounded-2xl p-6 sm:p-7 border-2 border-[#C2410C] space-y-4">
                <div className="text-center space-y-1.5">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#C2410C] text-white">
                    <Lock className="w-3.5 h-3.5" />
                    Select-O-Matic Locked!
                  </span>
                  <h3 className="font-display text-2xl font-extrabold text-[#1F2430]">
                    Discuss &amp; Lock the Table&apos;s Consensus Picks!
                  </h3>
                  <p className="text-xs sm:text-sm text-[#525B6E] max-w-md mx-auto">
                    Everyone except <strong>{judgePlayer?.name ?? 'the Judge'}</strong> debates
                    together: tap your <strong>1st Pick (+2 pts)</strong> and optional{' '}
                    <strong>2nd Backup Pick (+1 pt)</strong>!
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {slots.map((slot) => {
                    const isFirst = coopFirstPickId === slot.id;
                    const isSecond = coopSecondPickId === slot.id;
                    return (
                      <button
                        key={slot.id}
                        type="button"
                        onClick={() => handleToggleCoopPick(slot.id)}
                        className={`p-3 rounded-xl border-2 text-left flex items-center justify-between gap-2 transition ${
                          isFirst
                            ? 'bg-[#C2410C] text-white border-[#9A3412] shadow-sm'
                            : isSecond
                              ? 'bg-[#FFFBEB] text-[#92400E] border-[#F59E0B]'
                              : 'bg-[#FAF7F2] text-[#1F2430] border-[#E5DFD3] hover:bg-white'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`w-6 h-6 rounded-md text-[11px] font-extrabold flex items-center justify-center shrink-0 ${
                              isFirst
                                ? 'bg-white/20 text-white'
                                : 'bg-white border border-[#D3C9B8] text-[#1F2430]'
                            }`}
                          >
                            #{slot.slotNumber}
                          </span>
                          <span className="text-sm font-bold truncate">{slot.label}</span>
                        </div>
                        {isFirst && (
                          <span className="px-2 py-0.5 rounded-full bg-white text-[#9A3412] text-[10px] font-extrabold shrink-0">
                            🥇 1st (+2)
                          </span>
                        )}
                        {isSecond && (
                          <span className="px-2 py-0.5 rounded-full bg-[#F59E0B] text-[#1F2430] text-[10px] font-extrabold shrink-0">
                            🥈 2nd (+1)
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {(coopFirstPickId || coopSecondPickId) && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] px-3.5 py-2 text-xs">
                    <span className="font-bold text-[#1F2430]">
                      🥇 1st:{' '}
                      <strong className="text-[#C2410C]">
                        {slots.find((s) => s.id === coopFirstPickId)?.label ?? 'None'}
                      </strong>
                      {' · '}🥈 2nd:{' '}
                      <strong className="text-[#92400E]">
                        {slots.find((s) => s.id === coopSecondPickId)?.label ?? 'None'}
                      </strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setCoopFirstPickId(null);
                        setCoopSecondPickId(null);
                        playClick(soundEnabled);
                      }}
                      className="text-xs font-bold text-[#BE123C] hover:underline"
                    >
                      Clear Picks
                    </button>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                  <button
                    type="button"
                    disabled={!coopFirstPickId}
                    onClick={handleRevealPick}
                    className="inline-flex items-center gap-2 px-7 py-3.5 rounded-xl font-extrabold text-base text-white bg-[#047857] hover:bg-[#065F46] disabled:opacity-45 shadow-md transition"
                  >
                    <Eye className="w-5 h-5" />
                    {hostIsJudge ? "Reveal Judge's Pick!" : "Reveal Judge's Pick (Host Override)"}
                  </button>
                  {hostIsJudge && (
                    <button
                      type="button"
                      onClick={() => {
                        setPickLocked(false);
                        setCurtainKey((k) => k + 1);
                      }}
                      className="px-4 py-3.5 rounded-xl font-bold text-xs text-[#525B6E] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
                    >
                      Change Pick
                    </button>
                  )}
                </div>
              </div>
            ) : (
              /* Locked Mystery Banner While Players Place 2 Bets */
              <div className="cardstock-card rounded-2xl p-6 sm:p-8 text-center border-2 border-[#C2410C] space-y-4">
                <div className="mx-auto w-14 h-14 rounded-2xl bg-[#FFF7ED] border border-[#FED7AA] text-[#C2410C] flex items-center justify-center">
                  <Lock className="w-7 h-7" />
                </div>
                <div>
                  <span className="inline-block px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#C2410C] text-white mb-2">
                    Select-O-Matic Locked!
                  </span>
                  <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1F2430]">
                    Place Your 2 Star Tokens!
                  </h3>
                  <p className="text-sm text-[#525B6E] max-w-md mx-auto mt-1">
                    Every player (except {judgePlayer?.name ?? 'the Judge'}) places{' '}
                    <strong>2 Star Tokens</strong> on the whiteboard(s) they think the Judge picked — stack
                    both on one answer or split them across two!
                  </p>
                  {sync.isLiveRoom &&
                    Object.values(guestBets).filter(
                      (b) => Object.values(b).reduce((s, n) => s + n, 0) > 0
                    ).length > 0 && (
                      <p className="mt-2 text-xs font-bold text-[#047857]">
                        {
                          Object.values(guestBets).filter(
                            (b) => Object.values(b).reduce((s, n) => s + n, 0) > 0
                          ).length
                        }{' '}
                        guest(s) locked digital Star Tokens on their phones!
                      </p>
                    )}
                </div>

                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={handleRevealPick}
                    className="inline-flex items-center gap-2 px-7 py-3.5 rounded-xl font-extrabold text-base text-white bg-[#047857] hover:bg-[#065F46] shadow-md transition"
                  >
                    <Eye className="w-5 h-5" />
                    {hostIsJudge ? "Reveal Judge's Pick!" : "Reveal Judge's Pick (Host Override)"}
                  </button>
                  {hostIsJudge && (
                    <button
                      type="button"
                      onClick={() => {
                        setPickLocked(false);
                        setCurtainKey((k) => k + 1);
                      }}
                      className="px-4 py-3.5 rounded-xl font-bold text-xs text-[#525B6E] bg-white border border-[#D3C9B8] hover:bg-[#F5EFE6] transition"
                    >
                      Change Pick
                    </button>
                  )}
                </div>
              </div>
            )
          ) : (
            /* Revealed Favorite Celebration */
            <div className="cardstock-card rounded-2xl p-6 sm:p-8 text-center border-2 border-[#059669] bg-[#ECFDF5]/60 space-y-3">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#047857] text-white">
                <Sparkles className="w-3.5 h-3.5" />
                {judgePlayer ? `${judgePlayer.name}'s Favorite Answer!` : "Judge's Favorite!"}
              </span>
              <div className="flex items-center justify-center gap-3 flex-wrap pt-1">
                <span className="px-3.5 py-1.5 rounded-xl bg-[#1F2430] text-white font-display text-2xl font-extrabold">
                  #{chosenSlot?.slotNumber}
                </span>
                <h3 className="font-display text-3xl sm:text-4xl font-extrabold text-[#1F2430]">
                  {chosenSlot?.label}
                </h3>
              </div>
              {pickNote.trim() && (
                <p className="text-base font-bold text-[#065F46] italic">
                  &ldquo;{pickNote.trim()}&rdquo;
                </p>
              )}
              {isCoop && hostCoopRoundOutcome ? (
                <div
                  className={`mt-2 rounded-2xl border-2 px-4 py-3 text-center space-y-0.5 ${hostCoopRoundOutcome.tone}`}
                >
                  <div className="font-display text-lg font-extrabold">
                    {hostCoopRoundOutcome.label}
                  </div>
                  <p className="text-xs font-semibold">{hostCoopRoundOutcome.sub}</p>
                </div>
              ) : (
                <p className="text-xs font-semibold text-[#525B6E] pt-1">
                  Now tap how many Star Tokens each player placed on this answer →
                </p>
              )}
            </div>
          )}
        </div>

        {/* Right Sidebar: Judge Picker + Interactive Betting Tally & Scorer */}
        <div className="lg:col-span-5 cardstock-card rounded-2xl p-5 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#1F2430]">
                {isCoop ? 'Group Warmth & Rotation' : 'Judge & Pick Scorer'}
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

            {/* Co-op Group Warmth Dashboard */}
            {isCoop && (
              <div className="rounded-2xl bg-[#FFF7ED] border border-[#FED7AA] p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#9A3412]">
                    Group Warmth Score
                  </span>
                  <span className="font-display text-2xl font-extrabold text-[#C2410C] tabular-nums">
                    {coopScore}{' '}
                    <span className="text-xs font-sans font-bold text-[#9A3412]">
                      / {coopMaxScore}
                    </span>
                  </span>
                </div>
                <div className="h-2.5 rounded-full bg-white border border-[#FED7AA] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#C2410C] transition-all duration-500"
                    style={{
                      width: `${Math.min(100, coopMaxScore > 0 ? (coopScore / coopMaxScore) * 100 : 0)}%`,
                    }}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] font-bold text-[#7C2D12]">
                  <span>🎯 Bullseyes: {coopBullseyes}</span>
                  <span>💛 Warm Reads: {coopWarmReads}</span>
                  <span>Rds: {coopHistory.length}/{coopTargetRounds}</span>
                </div>
              </div>
            )}

            {/* Judge Selector */}
            {activeRoster.length > 0 && (
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E] mb-1.5">
                  Round {round} Judge
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {activeRoster.map((p, idx) => {
                    const active = idx === judgeIndex % activeRoster.length;
                    const c = getMarkerColor(p.colorId);
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setJudgeIndex(idx);
                          resetRoundPick();
                          playClick(soundEnabled);
                        }}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold border transition ${
                          active
                            ? 'text-white'
                            : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#F5EFE6]'
                        }`}
                        style={
                          active
                            ? { backgroundColor: c.buttonBg, borderColor: c.buttonBg }
                            : undefined
                        }
                      >
                        <span
                          className="w-2 h-2 rounded-full"
                          style={{ backgroundColor: active ? '#FFFFFF' : c.hex }}
                        />
                        {p.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {isCoop ? (
              <>
                <div className="rounded-xl bg-[#FFF7ED] border border-[#FED7AA] p-3 text-xs text-[#7C2D12] space-y-1">
                  <p className="font-extrabold uppercase tracking-wider text-[11px] text-[#9A3412]">
                    Know Your Friend Co-op Scoring
                  </p>
                  <p>• <strong>+2 pts (Bullseye!)</strong> — 1st Consensus Pick matches Judge&apos;s favorite</p>
                  <p>• <strong>+1 pt (Warm Read!)</strong> — 2nd Backup Pick matches Judge&apos;s favorite</p>
                  <p>• <strong>0 pts (Plot Twist)</strong> — Judge surprised the whole table!</p>
                </div>

                {coopHistory.length > 0 ? (
                  <div className="space-y-2">
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E]">
                      Co-op Round History ({coopHistory.length} / {coopTargetRounds})
                    </p>
                    <div className="space-y-1.5 max-h-60 overflow-y-auto pr-0.5">
                      {coopHistory.map((h) => (
                        <div
                          key={h.round}
                          className={`p-2.5 rounded-xl border text-xs flex items-center justify-between gap-2 ${
                            h.points === 2
                              ? 'bg-[#ECFDF5] border-[#A7F3D0]'
                              : h.points === 1
                                ? 'bg-[#FFFBEB] border-[#FDE68A]'
                                : 'bg-[#FAF7F2] border-[#E5DFD3]'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="font-bold text-[#1F2430] truncate">
                              R{h.round} · {h.judgeName} picked {h.judgePickLabel}
                            </div>
                            <div className="text-[11px] text-[#525B6E] truncate">
                              1st: {h.firstPickLabel ?? '—'}
                              {h.secondPickLabel ? ` · 2nd: ${h.secondPickLabel}` : ''}
                            </div>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded-lg font-extrabold shrink-0 ${
                              h.points === 2
                                ? 'bg-[#047857] text-white'
                                : h.points === 1
                                  ? 'bg-[#B45309] text-white'
                                  : 'bg-white text-[#525B6E] border border-[#D3C9B8]'
                            }`}
                          >
                            +{h.points}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] p-4 text-xs text-[#525B6E] text-center">
                    <Heart className="w-6 h-6 text-[#C2410C] mx-auto mb-1.5" />
                    Lock the Judge&apos;s secret pick, discuss as a group, and reveal to score your
                    first Warmth Points!
                  </div>
                )}
              </>
            ) : (
              <>
                <div className="rounded-xl bg-[#FFF7ED] border border-[#FED7AA] p-3 text-xs text-[#7C2D12] space-y-1">
                  <p className="font-extrabold uppercase tracking-wider text-[11px] text-[#9A3412]">
                    Say Anything Scoring
                  </p>
                  <p>• <strong>+1 pt</strong> — Author of the Judge&apos;s favorite answer</p>
                  <p>• <strong>+1 pt per token</strong> — Each Star Token placed on that answer (0–2)</p>
                  <p>• <strong>Judge Bonus</strong> — +1 pt per token on their favorite (<strong>max 3 pts</strong>)</p>
                </div>

                {activeRoster.length < 2 ? (
                  <p className="text-xs text-[#525B6E]">
                    Add at least 2 players in the Scorekeeper drawer to track Judge rotations and
                    auto-award winning picks + capped Judge bonuses!
                  </p>
                ) : !pickRevealed ? (
                  <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] p-4 text-xs text-[#525B6E] text-center">
                    <Coins className="w-6 h-6 text-[#D97706] mx-auto mb-1.5" />
                    Lock and reveal the Judge&apos;s secret pick to tally Star Tokens &amp; award
                    points automatically!
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E]">
                      How Many Star Tokens Did Each Player Put on This Answer?
                    </p>

                    {nonJudgePlayers.map((p) => {
                      const chips = winningChips[p.id] || 0;
                      const isAuthor = chosenSlot?.playerId === p.id;
                      const color = getMarkerColor(p.colorId);
                      return (
                        <div
                          key={p.id}
                          className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 ${
                            isAuthor
                              ? 'bg-[#ECFDF5] border-[#059669]'
                              : 'bg-[#FAF7F2] border-[#E5DFD3]'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span
                                className="w-3 h-3 rounded-full shrink-0"
                                style={{ backgroundColor: color.hex }}
                              />
                              <span className="text-sm font-bold text-[#1F2430] truncate">
                                {p.name}
                              </span>
                            </div>
                            {isAuthor && (
                              <span className="text-[10px] font-extrabold text-[#065F46] uppercase">
                                ★ Favorite Author (+1)
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            {([0, 1, 2] as const).map((val) => (
                              <button
                                key={val}
                                type="button"
                                disabled={roundScored}
                                onClick={() => setPlayerChips(p.id, val)}
                                className={`w-9 h-8 rounded-lg text-xs font-extrabold border transition ${
                                  chips === val
                                    ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                                    : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#F5EFE6]'
                                }`}
                              >
                                {val === 0 ? '0' : `+${val}`}
                              </button>
                            ))}
                          </div>
                        </div>
                      );
                    })}

                    {judgePlayer && (
                      <div className="rounded-xl bg-[#FFFBEB] border border-[#FDE68A] px-3.5 py-2.5 flex items-center justify-between text-xs">
                        <span className="font-bold text-[#92400E]">
                          Judge Bonus ({judgePlayer.name}, max 3)
                        </span>
                        <span className="font-extrabold text-sm text-[#B45309]">+{judgeBonus} pts</span>
                      </div>
                    )}

                    {!roundScored ? (
                      <button
                        type="button"
                        onClick={commitRoundScores}
                        className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-bold text-sm text-white bg-[#047857] hover:bg-[#065F46] shadow-sm transition"
                      >
                        <Check className="w-4 h-4" />
                        Award Round Points to Scorekeeper
                      </button>
                    ) : (
                      <div className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] px-4 py-3 text-xs font-bold text-[#065F46] flex items-center gap-2">
                        <Check className="w-4 h-4" />
                        Round {round} points added to the Scorekeeper!
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>

          <div className="pt-4 border-t border-[#E5DFD3]">
            <button
              type="button"
              onClick={() => nextPrompt(true)}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl font-bold text-sm text-white bg-[#1F2430] hover:bg-[#11151D] shadow-sm transition"
            >
              Next Round &amp; Rotate Judge
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SayAnythingModule;
