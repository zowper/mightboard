import type React from 'react';
import { useEffect, useMemo, useState } from 'react';
import {
  Shuffle,
  Lock,
  Sparkles,
  Check,
  ArrowRight,
  Heart,
  Crown,
  Eye,
  Coins,
  Radio,
  RotateCcw,
  Users,
  SkipForward,
} from 'lucide-react';
import type { GameCompanionProps, MarkerColorId } from '../../types/game';
import {
  ChoicePills,
  CollapsiblePanel,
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
  const [showPickerStep, setShowPickerStep] = useState(false);
  const [showNoteInput, setShowNoteInput] = useState(false);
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
      <div className="space-y-3.5">
        {/* Guest Compact Status Strip */}
        <CompactScoreStrip
          left={`Rd ${pub.round}${isGuestCoop ? `/${pub.coopTargetRounds}` : ''}`}
          items={[
            {
              label: 'Judge',
              value: `${pub.judgeName}${amJudge ? ' (You)' : ''}`,
              tone: 'amber',
            },
            ...(isGuestCoop
              ? [
                  {
                    label: 'Warmth',
                    value: `${pub.coopScore}/${guestMaxScore}`,
                    tone: 'coral' as const,
                  },
                ]
              : []),
          ]}
          right={
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
              <Radio className="w-3 h-3" />
              Live
            </span>
          }
        />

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
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1F2430] leading-snug break-words">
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
    setShowNoteInput(false);
    setShowPickerStep(false);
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
    if (deckIdx + 1 >= filteredDeck.length) {
      setDeck(shufflePrompts(SAY_ANYTHING_PROMPTS));
      setDeckIdx(0);
    } else {
      setDeckIdx((i) => i + 1);
    }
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

  const wizardStepIdx = pickRevealed ? 3 : pickLocked ? 2 : showPickerStep ? 1 : 0;

  return (
    <div className="space-y-3">
      {/* Compact 1-Line Status Strip */}
      <CompactScoreStrip
        left={
          isCoop
            ? `Rd ${round}/${coopTargetRounds}`
            : `Round ${round}`
        }
        items={[
          ...(judgePlayer
            ? [
                {
                  label: 'Judge',
                  value: judgePlayer.name,
                  dotColor: getMarkerColor(judgePlayer.colorId).hex,
                  tone: 'amber' as const,
                },
              ]
            : []),
          ...(isCoop
            ? [
                {
                  label: 'Warmth',
                  value: `${coopScore}/${coopMaxScore}`,
                  tone: 'coral' as const,
                },
              ]
            : []),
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
        steps={[
          'Read Prompt',
          'Secret Pick',
          isCoop ? 'Consensus' : 'Star Picks',
          'Reveal & Score',
        ]}
        currentStep={wizardStepIdx}
        accentColor={game.accentColor}
        onBack={
          wizardStepIdx === 1
            ? () => setShowPickerStep(false)
            : wizardStepIdx === 2 && hostIsJudge
              ? () => {
                  setPickLocked(false);
                  setShowPickerStep(true);
                  setCurtainKey((k) => k + 1);
                }
              : undefined
        }
      />

      {/* Cozy Co-op Friendship Rank Banner (After Final Round Reveal!) */}
      {coopRank && (
        <RoundEndCard
          eyebrow={`${coopRank.badge} · Warmth ${coopScore}/${coopMaxScore}`}
          title={coopRank.title}
          detail={coopRank.subtitle}
          tone="amber"
          icon={<Heart className="w-5 h-5" />}
          primaryAction={{
            label: 'New Co-op Rotation',
            onClick: () => resetFullCoopOrMode('coop'),
            icon: <RotateCcw className="w-4 h-4" />,
            tone: 'amber',
          }}
          secondaryAction={
            players.length > 0 && !coopScoreSynced && coopScore > 0
              ? {
                  label: `Award +${Math.max(1, Math.round(coopScore / 2))} to All`,
                  onClick: () => {
                    const bonus = Math.max(1, Math.round(coopScore / 2));
                    players.forEach((p) =>
                      awardPoints(p.id, bonus, `Say Anything Co-op (${coopRank.title})`)
                    );
                    setCoopScoreSynced(true);
                    playChime(soundEnabled);
                  },
                }
              : undefined
          }
        >
          <div className="flex flex-wrap gap-1.5 text-xs font-bold">
            <span className="px-2.5 py-1 rounded-lg bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
              🎯 {coopBullseyes} Bullseye{coopBullseyes === 1 ? '' : 's'}
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]">
              💛 {coopWarmReads} Warm Read{coopWarmReads === 1 ? '' : 's'}
            </span>
          </div>
        </RoundEndCard>
      )}

      {/* STEP 1: READ PROMPT */}
      {wizardStepIdx === 0 && (
        <StageCard
          eyebrow={
            <span
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px]"
              style={{
                backgroundColor: vibeMeta.softBg,
                color: vibeMeta.softText,
                borderColor: vibeMeta.border,
              }}
            >
              <Heart className="w-3 h-3" />
              {vibeMeta.label}
            </span>
          }
          hint="Everyone writes an answer on their whiteboard before the Judge locks a pick."
          accentColor={game.accentColor}
          headerAction={
            <SecondaryButton
              size="sm"
              variant="outline"
              icon={<SkipForward className="w-3.5 h-3.5" />}
              onClick={() => nextPrompt(false)}
            >
              Skip
            </SecondaryButton>
          }
          footer={
            hostIsJudge ? (
              <PrimaryButton
                tone="amber"
                size="lg"
                fullWidth
                icon={<Lock className="w-4 h-4" />}
                onClick={() => {
                  setShowPickerStep(true);
                  playClick(soundEnabled);
                }}
              >
                Judge: Lock Secret Pick
              </PrimaryButton>
            ) : (
              <div className="w-full rounded-xl bg-[#FFF7ED] border border-[#FED7AA] px-3.5 py-2.5 text-center text-xs font-bold text-[#9A3412]">
                Waiting for <strong>{judgePlayer?.name}</strong> to lock their pick on their phone…
              </div>
            )
          }
        >
          <div className="whiteboard-frame rounded-xl p-5 sm:p-7 text-center">
            <p className="text-[11px] font-bold uppercase tracking-widest text-[#6B7280] mb-2">
              {judgePlayer ? `${judgePlayer.name} asks:` : 'Judge reads aloud:'}
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1F2430] leading-snug break-words">
              &ldquo;{currentPrompt.text}&rdquo;
            </h2>
          </div>
        </StageCard>
      )}

      {/* STEP 2: JUDGE SECRET PICK (SELECT-O-MATIC) */}
      {wizardStepIdx === 1 && (
        <PassPhoneCard
          mode="tap"
          playerName={judgePlayer?.name ?? 'Judge'}
          markerColorId={judgePlayer?.colorId ?? 'coral'}
          resetKey={curtainKey}
          title={
            judgePlayer
              ? sync.isLiveRoom
                ? `Select-O-Matic (${judgePlayer.name})`
                : `Pass to ${judgePlayer.name} (Judge)`
              : 'Select-O-Matic (Judge Only)'
          }
          hint="Tap your single favorite whiteboard privately."
          revealLabel="Open Select-O-Matic"
          doneLabel={selectedSlotId ? 'Lock Secret Pick & Hide' : 'Close'}
          onDone={() => {
            if (selectedSlotId) handleLockPick();
            else setShowPickerStep(false);
          }}
        >
          <div className="space-y-3">
            <p className="text-xs font-bold text-[#525B6E] text-center">
              &ldquo;{currentPrompt.text}&rdquo;
            </p>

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
                    className={`p-2.5 rounded-xl border-2 text-left transition flex items-center gap-2 ${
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
                      className={`w-6 h-6 rounded-md flex items-center justify-center text-[11px] font-extrabold shrink-0 ${
                        active
                          ? 'bg-white/20 text-white'
                          : 'bg-white text-[#1F2430] border border-[#D3C9B8]'
                      }`}
                    >
                      #{slot.slotNumber}
                    </span>
                    <span className="font-bold text-xs sm:text-sm truncate">{slot.label}</span>
                  </button>
                );
              })}
            </div>

            {showNoteInput ? (
              <input
                type="text"
                value={pickNote}
                onChange={(e) => setPickNote(e.target.value)}
                placeholder="Optional answer label (shown on reveal)…"
                className="w-full px-3 py-2 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-xs font-medium focus:outline-none focus:ring-2 focus:ring-[#EA580C]"
              />
            ) : (
              <div className="text-center">
                <button
                  type="button"
                  onClick={() => setShowNoteInput(true)}
                  className="text-xs font-bold text-[#525B6E] hover:text-[#1F2430] hover:underline"
                >
                  + Add Answer Note
                </button>
              </div>
            )}
          </div>
        </PassPhoneCard>
      )}

      {/* STEP 3: TABLE BETS OR CO-OP CONSENSUS */}
      {wizardStepIdx === 2 && (
        isCoop ? (
          <StageCard
            eyebrow="Select-O-Matic Locked"
            title="Lock Table Consensus Picks"
            hint="Tap 1st Pick (+2) and optional 2nd Backup (+1)."
            accentColor={game.accentColor}
            footer={
              <PrimaryButton
                tone="emerald"
                size="lg"
                fullWidth
                disabled={!coopFirstPickId}
                icon={<Eye className="w-5 h-5" />}
                onClick={handleRevealPick}
              >
                Reveal Judge&apos;s Pick
              </PrimaryButton>
            }
          >
            <div className="space-y-3">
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
                <div className="flex items-center justify-between text-xs px-1">
                  <span className="font-bold text-[#525B6E]">
                    🥇 {slots.find((s) => s.id === coopFirstPickId)?.label ?? '—'}
                    {coopSecondPickId
                      ? ` · 🥈 ${slots.find((s) => s.id === coopSecondPickId)?.label}`
                      : ''}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setCoopFirstPickId(null);
                      setCoopSecondPickId(null);
                      playClick(soundEnabled);
                    }}
                    className="font-bold text-[#BE123C] hover:underline"
                  >
                    Clear
                  </button>
                </div>
              )}
            </div>
          </StageCard>
        ) : (
          <StageCard
            eyebrow="Select-O-Matic Locked"
            title="Place Your 2 Star Tokens!"
            hint={`Everyone except ${judgePlayer?.name ?? 'the Judge'} places 2 Star Tokens on the whiteboards.`}
            accentColor={game.accentColor}
            footer={
              <PrimaryButton
                tone="emerald"
                size="lg"
                fullWidth
                icon={<Eye className="w-5 h-5" />}
                onClick={handleRevealPick}
              >
                Reveal Judge&apos;s Pick
              </PrimaryButton>
            }
          >
            <div className="py-3 text-center space-y-2">
              <div className="mx-auto w-12 h-12 rounded-2xl bg-[#FFF7ED] border border-[#FED7AA] text-[#C2410C] flex items-center justify-center">
                <Coins className="w-6 h-6" />
              </div>
              <p className="text-xs font-bold text-[#1F2430]">
                &ldquo;{currentPrompt.text}&rdquo;
              </p>
              {sync.isLiveRoom &&
                Object.values(guestBets).filter(
                  (b) => Object.values(b).reduce((s, n) => s + n, 0) > 0
                ).length > 0 && (
                  <p className="text-xs font-bold text-[#047857]">
                    {
                      Object.values(guestBets).filter(
                        (b) => Object.values(b).reduce((s, n) => s + n, 0) > 0
                      ).length
                    }{' '}
                    guest(s) locked digital tokens!
                  </p>
                )}
            </div>
          </StageCard>
        )
      )}

      {/* STEP 4: REVEAL & SCORE */}
      {wizardStepIdx === 3 && (
        <StageCard
          eyebrow={judgePlayer ? `${judgePlayer.name}'s Favorite` : "Judge's Favorite"}
          title={
            <span className="inline-flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-lg bg-[#1F2430] text-white text-base">
                #{chosenSlot?.slotNumber}
              </span>
              <span>{chosenSlot?.label}</span>
            </span>
          }
          hint={pickNote.trim() ? `“${pickNote.trim()}”` : undefined}
          accentColor="#059669"
          footer={
            <PrimaryButton
              tone="ink"
              size="lg"
              fullWidth
              trailingIcon={<ArrowRight className="w-4 h-4" />}
              onClick={() => nextPrompt(true)}
            >
              Next Round &amp; Rotate Judge
            </PrimaryButton>
          }
        >
          {isCoop ? (
            hostCoopRoundOutcome && (
              <div
                className={`rounded-xl border-2 px-4 py-3 text-center space-y-0.5 ${hostCoopRoundOutcome.tone}`}
              >
                <div className="font-display text-lg font-extrabold">
                  {hostCoopRoundOutcome.label}
                </div>
                <p className="text-xs font-semibold">{hostCoopRoundOutcome.sub}</p>
              </div>
            )
          ) : activeRoster.length >= 2 ? (
            <div className="space-y-2.5">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E]">
                Winning Star Tokens per Player
              </p>

              <div className="space-y-1.5">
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
                            className="w-2.5 h-2.5 rounded-full shrink-0"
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
                                : 'bg-white text-[#1F2430] border-[#D3C9B8]'
                            }`}
                          >
                            {val === 0 ? '0' : `+${val}`}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>

              {judgePlayer && (
                <div className="rounded-xl bg-[#FFFBEB] border border-[#FDE68A] px-3 py-2 flex items-center justify-between text-xs">
                  <span className="font-bold text-[#92400E]">
                    Judge Bonus ({judgePlayer.name}, max 3)
                  </span>
                  <span className="font-extrabold text-[#B45309]">+{judgeBonus} pts</span>
                </div>
              )}

              {!roundScored ? (
                <PrimaryButton
                  tone="emerald"
                  fullWidth
                  icon={<Check className="w-4 h-4" />}
                  onClick={commitRoundScores}
                >
                  Award Round Points
                </PrimaryButton>
              ) : (
                <div className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] px-3 py-2 text-xs font-bold text-[#065F46] flex items-center gap-1.5">
                  <Check className="w-4 h-4" />
                  Round {round} points added to Scoreboard!
                </div>
              )}
            </div>
          ) : (
            <p className="text-xs text-[#525B6E]">
              Add players in Scoreboard to auto-tally Star Tokens &amp; Judge bonuses!
            </p>
          )}
        </StageCard>
      )}

      {/* CO-OP ROUND HISTORY (Collapsed by Default) */}
      {isCoop && coopHistory.length > 0 && (
        <CollapsiblePanel
          title="Co-op History"
          badge={`${coopHistory.length}/${coopTargetRounds}`}
        >
          <div className="space-y-1.5 max-h-60 overflow-y-auto">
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
                <span className="font-extrabold shrink-0">+{h.points}</span>
              </div>
            ))}
          </div>
        </CollapsiblePanel>
      )}

      {/* OPTIONS DISCLOSURE (Collapsed by Default) */}
      <OptionsDisclosure
        label="Options"
        summary={[
          isCoop ? 'Co-op' : 'Classic',
          vibeFilter === 'all'
            ? `All (${SAY_ANYTHING_PROMPTS.length})`
            : `${vibeMeta.label} (${filteredDeck.length})`,
        ]}
      >
        <ChoicePills<SayAnythingPlayMode>
          label="Play Mode"
          value={playMode}
          onChange={(mode) => resetFullCoopOrMode(mode)}
          accentColor={game.accentColor}
          options={[
            { value: 'competitive', label: 'Classic Competitive' },
            { value: 'coop', label: 'Co-op: Know Your Friend' },
          ]}
        />

        <ChoicePills<'all' | SayAnythingVibe>
          label="Prompt Vibe"
          value={vibeFilter}
          onChange={(v) => {
            setVibeFilter(v);
            setDeckIdx(0);
            resetRoundPick();
            playClick(soundEnabled);
          }}
          size="sm"
          options={[
            { value: 'all', label: 'All Vibes' },
            ...SAY_ANYTHING_VIBES.map((v) => ({ value: v.id, label: v.label })),
          ]}
        />

        {isCoop && (
          <ChoicePills<number>
            label="Co-op Rounds"
            value={coopCustomRounds ?? 0}
            onChange={(val) => {
              setCoopCustomRounds(val === 0 ? null : val);
              playClick(soundEnabled);
            }}
            size="sm"
            options={[
              ...(activeRoster.length >= 3
                ? [{ value: 0, label: `1× Each (${activeRoster.length})` }]
                : []),
              { value: 6, label: '6 Rds' },
              { value: 8, label: '8 Rds' },
              { value: 10, label: '10 Rds' },
            ]}
          />
        )}

        {activeRoster.length > 0 && (
          <div className="pt-2 border-t border-[#EDE7DC]">
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E] mb-1.5">
              Active Judge
            </div>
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
                        : 'bg-white text-[#1F2430] border-[#D3C9B8]'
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

        {nonJudgePlayers.length < 2 && (
          <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#EDE7DC]">
            <span className="text-xs font-bold text-[#525B6E]">Whiteboard Slots:</span>
            <select
              value={fallbackSlotCount}
              onChange={(e) => setFallbackSlotCount(Number(e.target.value))}
              className="px-2.5 py-1 rounded-lg border border-[#D3C9B8] bg-white text-[#1F2430] text-xs font-bold"
            >
              {[3, 4, 5, 6, 7, 8, 9, 10, 11].map((n) => (
                <option key={n} value={n}>
                  1–{n}
                </option>
              ))}
            </select>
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
          {isCoop && (
            <ConfirmButton
              label="New Co-op"
              confirmLabel="Confirm Reset?"
              icon={<RotateCcw className="w-3.5 h-3.5" />}
              onConfirm={() => resetFullCoopOrMode('coop')}
            />
          )}
        </div>
      </OptionsDisclosure>
    </div>
  );
};

export default SayAnythingModule;
