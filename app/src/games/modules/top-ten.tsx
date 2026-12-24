import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Shuffle,
  RefreshCw,
  Eye,
  EyeOff,
  Users,
  Sparkles,
  RotateCcw,
  CheckCircle2,
  AlertTriangle,
  Trophy,
  ArrowRight,
  Radio,
  Crown,
} from 'lucide-react';
import type { GameCompanionProps } from '../../types/game';
import { PrivacyCurtain } from '../../components/PrivacyCurtain';
import { useGameSync } from '../../hooks/useGameSync';
import {
  TOP_TEN_SCENARIOS,
  type TopTenCategory,
  type TopTenScenario,
} from '../data/top-ten';
import { MARKER_COLORS, getMarkerColor } from '../../utils/colors';
import { playBuzzer, playChime, playClick } from '../../utils/audio';

function shuffle<T>(list: T[]): T[] {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const CATEGORIES: ('All' | TopTenCategory)[] = [
  'All',
  'Everyday Chaos',
  'Wild Adventures',
  'Work & School',
  'Pop & Fantasy',
  'Food & Home',
  'Social Comedy',
];

function getIntensityStyle(num: number): { bg: string; border: string; text: string; label: string } {
  if (num <= 2) {
    return { bg: '#ECFDF5', border: '#059669', text: '#065F46', label: 'Very Mild (Green)' };
  }
  if (num <= 4) {
    return { bg: '#F0FDFA', border: '#0D9488', text: '#115E59', label: 'Low-Key' };
  }
  if (num <= 6) {
    return { bg: '#FFFBEB', border: '#D97706', text: '#92400E', label: 'Medium Spice' };
  }
  if (num <= 8) {
    return { bg: '#FFF7ED', border: '#EA580C', text: '#9A3412', label: 'Getting Wild!' };
  }
  return { bg: '#FFF1F2', border: '#E11D48', text: '#9F1239', label: 'Maximum Chaos (Red!)' };
}

interface DealtPlayer {
  slotIndex: number;
  memberId?: string;
  name: string;
  secretNumber: number;
  viewed: boolean;
  revealedOrder: number | null;
  causedDip: boolean;
}

interface TopTenPublicSlot {
  memberId: string;
  name: string;
  /** STRICTLY null until individually revealed OR publicState.revealed === true! */
  secretNumber: number | null;
  revealedOrder: number | null;
  causedDip: boolean;
}

interface TopTenPublicState {
  round: number;
  maxRounds: number;
  scenario: TopTenScenario;
  capnMemberId: string;
  capnName: string;
  maxTokens: number;
  poopCount: number;
  gameCompleted: boolean;
  dealt: boolean;
  revealed: boolean;
  /** Populated ONLY when revealed === true for quick inspection */
  revealedNumbers: Record<string, number> | null;
  slots: TopTenPublicSlot[];
  revealSequence: number[];
  dipAlert: string | null;
}

interface TopTenPrivateState {
  isCapn: boolean;
  secretNumber: number | null;
}

type DealerPhase = 'setup' | 'dealing' | 'ordering';

const MAX_ROUNDS = 5;

const TopTenCompanion: React.FC<GameCompanionProps> = ({
  game,
  players,
  awardPoints,
  openScorekeeper,
  soundEnabled,
}) => {
  const sync = useGameSync<TopTenPublicState, TopTenPrivateState>(game.id);
  const soundRef = useRef(soundEnabled);
  soundRef.current = soundEnabled;

  // Scenario Deck State
  const [selectedCategory, setSelectedCategory] = useState<'All' | TopTenCategory>('All');
  const [scenarioDeck, setScenarioDeck] = useState<TopTenScenario[]>(() =>
    shuffle(TOP_TEN_SCENARIOS)
  );
  const [scenarioIndex, setScenarioIndex] = useState(0);

  // 5-Round & Unicorn / Poop Token State
  const [playerCount, setPlayerCount] = useState<number>(() =>
    Math.min(9, Math.max(3, players.length >= 3 ? players.length : 5))
  );
  const [customNames, setCustomNames] = useState<string[]>(() => {
    const names: string[] = [];
    for (let i = 0; i < 9; i++) {
      names.push(players[i]?.name || `Player ${i + 1}`);
    }
    return names;
  });

  // Live Multi-Phone Cap'n & Secret Deal State
  const [capnMemberId, setCapnMemberId] = useState<string>('');
  const [liveDealtSlots, setLiveDealtSlots] = useState<DealtPlayer[]>([]);
  const [hideMyNumber, setHideMyNumber] = useState(false);

  const effectivePlayerCount = sync.isLiveRoom
    ? Math.max(2, sync.members.length)
    : playerCount;
  const maxTokens = Math.min(8, Math.max(3, effectivePlayerCount));

  const [round, setRound] = useState(1);
  const [poopCount, setPoopCount] = useState(0);
  const [gameCompleted, setGameCompleted] = useState(false);

  // Solo Pass-the-Phone Secret Number Dealer State
  const [phase, setPhase] = useState<DealerPhase>('setup');
  const [dealtPlayers, setDealtPlayers] = useState<DealtPlayer[]>([]);
  const [currentDealSlot, setCurrentDealSlot] = useState(0);
  const [revealSequence, setRevealSequence] = useState<number[]>([]);
  const [allRevealed, setAllRevealed] = useState(false);
  const [dipAlert, setDipAlert] = useState<string | null>(null);

  const filteredScenarios = useMemo(() => {
    if (selectedCategory === 'All') return scenarioDeck;
    const subset = scenarioDeck.filter((s) => s.category === selectedCategory);
    return subset.length > 0 ? subset : scenarioDeck;
  }, [scenarioDeck, selectedCategory]);

  const currentScenario = filteredScenarios[scenarioIndex % filteredScenarios.length];

  // Keep valid Cap'n selected in Live Table mode
  useEffect(() => {
    if (!sync.isLiveRoom || !sync.isHost) return;
    if (sync.members.length > 0 && !sync.members.some((m) => m.id === capnMemberId)) {
      setCapnMemberId(sync.members[0].id);
    }
  }, [sync.isLiveRoom, sync.isHost, sync.members, capnMemberId]);

  const revealLiveMemberInOrder = useCallback(
    (memberId: string) => {
      const target = liveDealtSlots.find((s) => s.memberId === memberId);
      if (!target || target.revealedOrder !== null) return;

      const prevNumber =
        revealSequence.length > 0 ? revealSequence[revealSequence.length - 1] : null;
      const dipped = prevNumber !== null && target.secretNumber < prevNumber;
      const nextOrder = revealSequence.length + 1;

      setLiveDealtSlots((prev) =>
        prev.map((p) =>
          p.memberId === memberId
            ? { ...p, revealedOrder: nextOrder, causedDip: dipped }
            : p
        )
      );
      setRevealSequence((prev) => [...prev, target.secretNumber]);

      if (dipped) {
        setPoopCount((c) => Math.min(maxTokens, c + 1));
        setDipAlert(
          `Uh oh! ${target.name} was #${target.secretNumber} (lower than #${prevNumber}) — 1 Unicorn flipped to Poop!`
        );
        playBuzzer(soundRef.current);
      } else {
        setDipAlert(null);
        playChime(soundRef.current);
      }
    },
    [liveDealtSlots, revealSequence, maxTokens]
  );

  // Host handles Guest Cap'n actions (`reveal-player`, `reveal-all`, `next-scenario`)
  useEffect(() => {
    if (!sync.isHost) return;
    sync.onAction((from, type, payload) => {
      if (from.id !== capnMemberId) return;
      const data = (payload ?? {}) as Record<string, unknown>;
      if (type === 'reveal-player' && typeof data.memberId === 'string') {
        revealLiveMemberInOrder(data.memberId);
      } else if (type === 'reveal-all') {
        setAllRevealed(true);
        playChime(soundRef.current);
      } else if (type === 'next-scenario') {
        setScenarioIndex((i) => (i + 1) % filteredScenarios.length);
        playClick(soundRef.current);
      }
    });
  }, [sync, capnMemberId, revealLiveMemberInOrder, filteredScenarios.length]);

  // Host publishes strictly zero-leak publicState + privateByMemberId
  useEffect(() => {
    if (!sync.isLiveRoom || !sync.isHost) return;

    const capnName =
      sync.members.find((m) => m.id === capnMemberId)?.name ?? sync.me?.name ?? "Cap'n";

    const publicSlots: TopTenPublicSlot[] = liveDealtSlots.map((slot) => {
      const canShowNumber = allRevealed || slot.revealedOrder !== null;
      return {
        memberId: slot.memberId ?? String(slot.slotIndex),
        name: slot.name,
        secretNumber: canShowNumber ? slot.secretNumber : null,
        revealedOrder: slot.revealedOrder,
        causedDip: slot.causedDip,
      };
    });

    const revealedNumbers: Record<string, number> | null = allRevealed
      ? liveDealtSlots.reduce(
          (acc, slot) => {
            acc[slot.memberId ?? String(slot.slotIndex)] = slot.secretNumber;
            return acc;
          },
          {} as Record<string, number>
        )
      : null;

    const publicPayload: TopTenPublicState = {
      round,
      maxRounds: MAX_ROUNDS,
      scenario: currentScenario,
      capnMemberId,
      capnName,
      maxTokens,
      poopCount,
      gameCompleted,
      dealt: liveDealtSlots.length > 0,
      revealed: allRevealed,
      revealedNumbers,
      slots: publicSlots,
      revealSequence,
      dipAlert,
    };

    const privateMap: Record<string, TopTenPrivateState> = {};
    sync.members.forEach((m) => {
      if (m.id === capnMemberId) {
        privateMap[m.id] = { isCapn: true, secretNumber: null };
      } else {
        const slot = liveDealtSlots.find((s) => s.memberId === m.id);
        privateMap[m.id] = {
          isCapn: false,
          secretNumber: slot ? slot.secretNumber : null,
        };
      }
    });

    sync.publishState(publicPayload, privateMap);
  }, [
    sync.isLiveRoom,
    sync.isHost,
    sync.members,
    sync.me,
    sync.publishState,
    round,
    currentScenario,
    capnMemberId,
    maxTokens,
    poopCount,
    gameCompleted,
    liveDealtSlots,
    allRevealed,
    revealSequence,
    dipAlert,
  ]);

  const unicornCount = Math.max(0, maxTokens - poopCount);
  const isDefeat = poopCount >= maxTokens;

  const nextScenario = () => {
    setScenarioIndex((i) => (i + 1) % filteredScenarios.length);
    playClick(soundEnabled);
  };

  const shuffleScenarios = () => {
    setScenarioDeck(shuffle(TOP_TEN_SCENARIOS));
    setScenarioIndex(0);
    playChime(soundEnabled);
  };

  const dealLiveSecretNumbers = () => {
    const nonCapnMembers = sync.members.filter((m) => m.id !== capnMemberId);
    const numbers = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]).slice(0, nonCapnMembers.length);
    const dealt: DealtPlayer[] = nonCapnMembers.map((m, idx) => ({
      slotIndex: idx,
      memberId: m.id,
      name: m.name,
      secretNumber: numbers[idx],
      viewed: true,
      revealedOrder: null,
      causedDip: false,
    }));
    setLiveDealtSlots(dealt);
    setRevealSequence([]);
    setAllRevealed(false);
    setDipAlert(null);
    setHideMyNumber(false);
    playChime(soundEnabled);
  };

  const rotateCapn = () => {
    if (sync.members.length < 2) return;
    const idx = sync.members.findIndex((m) => m.id === capnMemberId);
    const next = sync.members[(idx + 1) % sync.members.length];
    setCapnMemberId(next.id);
    setLiveDealtSlots([]);
    setRevealSequence([]);
    setAllRevealed(false);
    setDipAlert(null);
    playClick(soundEnabled);
  };

  const dealSecretNumbers = () => {
    const numbers = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]).slice(0, playerCount);
    const dealt: DealtPlayer[] = numbers.map((num, idx) => ({
      slotIndex: idx,
      name: customNames[idx]?.trim() || `Player ${idx + 1}`,
      secretNumber: num,
      viewed: false,
      revealedOrder: null,
      causedDip: false,
    }));
    setDealtPlayers(dealt);
    setCurrentDealSlot(0);
    setRevealSequence([]);
    setAllRevealed(false);
    setDipAlert(null);
    setPhase('dealing');
    playChime(soundEnabled);
  };

  const handlePlayerDoneViewing = () => {
    setDealtPlayers((prev) =>
      prev.map((dp, idx) => (idx === currentDealSlot ? { ...dp, viewed: true } : dp))
    );
    playClick(soundEnabled);

    if (currentDealSlot + 1 < dealtPlayers.length) {
      setCurrentDealSlot((i) => i + 1);
    } else {
      setPhase('ordering');
      playChime(soundEnabled);
    }
  };

  const revealPlayerInOrder = (slotIndex: number) => {
    const target = dealtPlayers.find((p) => p.slotIndex === slotIndex);
    if (!target || target.revealedOrder !== null) return;

    const prevNumber = revealSequence.length > 0 ? revealSequence[revealSequence.length - 1] : null;
    const dipped = prevNumber !== null && target.secretNumber < prevNumber;
    const nextOrder = revealSequence.length + 1;

    setDealtPlayers((prev) =>
      prev.map((p) =>
        p.slotIndex === slotIndex
          ? { ...p, revealedOrder: nextOrder, causedDip: dipped }
          : p
      )
    );
    setRevealSequence((prev) => [...prev, target.secretNumber]);

    if (dipped) {
      setPoopCount((c) => Math.min(maxTokens, c + 1));
      setDipAlert(
        `Uh oh! ${target.name} was #${target.secretNumber} (lower than #${prevNumber}) — 1 Unicorn flipped to Poop!`
      );
      playBuzzer(soundEnabled);
    } else {
      setDipAlert(null);
      playChime(soundEnabled);
    }
  };

  const revealAllNumbersNow = () => {
    setAllRevealed(true);
    setPhase('ordering');
    playChime(soundEnabled);
  };

  const advanceToNextRound = () => {
    if (round >= MAX_ROUNDS) {
      setGameCompleted(true);
      playChime(soundEnabled);
      return;
    }
    setRound((r) => r + 1);
    setScenarioIndex((i) => (i + 1) % filteredScenarios.length);
    setPhase('setup');
    setDealtPlayers([]);
    setLiveDealtSlots([]);
    setRevealSequence([]);
    setAllRevealed(false);
    setDipAlert(null);
    if (sync.isLiveRoom && sync.members.length >= 2) {
      const idx = sync.members.findIndex((m) => m.id === capnMemberId);
      setCapnMemberId(sync.members[(idx + 1) % sync.members.length].id);
    }
    playClick(soundEnabled);
  };

  const resetFullGame = () => {
    setRound(1);
    setPoopCount(0);
    setGameCompleted(false);
    setPhase('setup');
    setDealtPlayers([]);
    setLiveDealtSlots([]);
    setRevealSequence([]);
    setAllRevealed(false);
    setDipAlert(null);
    playChime(soundEnabled);
  };

  const getRankSummary = (poops: number, totalToks: number) => {
    const unis = Math.max(0, totalToks - poops);
    if (poops >= totalToks) {
      return {
        title: 'Total Flop… Warm-Up Round!',
        subtitle: 'Every Unicorn turned to Poop! Shake it off and deal a fresh 5-round run.',
        bg: '#FFF1F2',
        border: '#E11D48',
        text: '#9F1239',
      };
    }
    if (poops === 0) {
      return {
        title: '🦄 Legendary Top Ten Champions!',
        subtitle: 'Not a single Unicorn lost across all 5 rounds—pure comedic telepathy!',
        bg: '#ECFDF5',
        border: '#059669',
        text: '#065F46',
      };
    }
    if (unis >= poops) {
      return {
        title: '✨ Certified Professionals!',
        subtitle: `${unis} Unicorns survived vs. ${poops} Poop tokens. Brilliant team synergy!`,
        bg: '#FFFBEB',
        border: '#D97706',
        text: '#92400E',
      };
    }
    return {
      title: '👍 Respectable Survivors!',
      subtitle: `You made it through Round 5 with ${unis} Unicorn${unis === 1 ? '' : 's'} still standing!`,
      bg: '#EFF6FF',
      border: '#2563EB',
      text: '#1E40AF',
    };
  };

  // ============================================================================
  // LIVE MULTI-PHONE TABLE MODE (Zero phone passing! Fair-play for Host & Guests!)
  // ============================================================================
  if (sync.isLiveRoom) {
    const pub = sync.isGuest
      ? sync.publicState
      : ({
          round,
          maxRounds: MAX_ROUNDS,
          scenario: currentScenario,
          capnMemberId,
          capnName:
            sync.members.find((m) => m.id === capnMemberId)?.name ?? sync.me?.name ?? "Cap'n",
          maxTokens,
          poopCount,
          gameCompleted,
          dealt: liveDealtSlots.length > 0,
          revealed: allRevealed,
          revealedNumbers: allRevealed
            ? liveDealtSlots.reduce(
                (acc, s) => {
                  acc[s.memberId ?? String(s.slotIndex)] = s.secretNumber;
                  return acc;
                },
                {} as Record<string, number>
              )
            : null,
          slots: liveDealtSlots.map((slot) => ({
            memberId: slot.memberId ?? String(slot.slotIndex),
            name: slot.name,
            secretNumber: allRevealed || slot.revealedOrder !== null ? slot.secretNumber : null,
            revealedOrder: slot.revealedOrder,
            causedDip: slot.causedDip,
          })),
          revealSequence,
          dipAlert,
        } satisfies TopTenPublicState);

    if (!pub) {
      return (
        <div className="cardstock-card rounded-2xl p-8 text-center space-y-2">
          <Radio className="w-8 h-8 text-[#D97706] mx-auto animate-pulse" />
          <h3 className="font-display text-xl font-bold text-[#1F2430]">
            Connected to Room {sync.roomCode}
          </h3>
          <p className="text-sm text-[#525B6E]">Waiting for Host to deal Top Ten numbers…</p>
        </div>
      );
    }

    const myPriv = sync.myPrivate;
    const amCapn = sync.me?.id === pub.capnMemberId || !!myPriv?.isCapn;
    const canOrderReveal = amCapn || sync.isHost;
    const liveUnicorns = Math.max(0, pub.maxTokens - pub.poopCount);
    const liveDefeat = pub.poopCount >= pub.maxTokens;
    const rank = getRankSummary(pub.poopCount, pub.maxTokens);

    return (
      <div className="space-y-5">
        {/* Top 5-Round Unicorn / Poop Tracker */}
        <div className="cardstock-card rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]">
                <Radio className="w-3 h-3" />
                Live • Round {pub.round} of {pub.maxRounds}
              </span>
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-[#FAF7F2] text-[#1F2430] border border-[#E5DFD3]">
                <Crown className="w-3.5 h-3.5 text-[#D97706]" />
                Cap&apos;n: {pub.capnName}
              </span>
              <span className="text-xs font-bold text-[#047857]">🦄 {liveUnicorns}</span>
              <span className="text-xs font-bold text-[#9F1239]">💩 {pub.poopCount}</span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={openScorekeeper}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-white text-[#1F2430] border border-[#D3C9B8] hover:bg-[#F5EFE6]"
              >
                <Trophy className="w-3.5 h-3.5 text-[#D97706]" />
                Scores
              </button>
              {sync.isHost && (
                <button
                  type="button"
                  onClick={resetFullGame}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-white text-[#1F2430] border border-[#D3C9B8] hover:bg-[#F5EFE6]"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset 5 Rounds
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
            {Array.from({ length: pub.maxTokens }, (_, idx) => {
              const isPoop = idx >= liveUnicorns;
              return (
                <button
                  key={idx}
                  type="button"
                  disabled={!sync.isHost}
                  onClick={() => {
                    if (!sync.isHost) return;
                    if (isPoop) {
                      setPoopCount((c) => Math.max(0, c - 1));
                      playChime(soundEnabled);
                    } else {
                      setPoopCount((c) => Math.min(pub.maxTokens, c + 1));
                      playBuzzer(soundEnabled);
                    }
                  }}
                  className={`py-2.5 px-2 rounded-xl border-2 text-center transition ${
                    isPoop
                      ? 'bg-[#FFF1F2] border-[#E11D48] text-[#9F1239]'
                      : 'bg-[#ECFDF5] border-[#059669] text-[#065F46]'
                  }`}
                >
                  <div className="text-2xl leading-none">{isPoop ? '💩' : '🦄'}</div>
                  <div className="text-[10px] font-extrabold uppercase mt-1">
                    {isPoop ? 'Poop' : 'Unicorn'}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Host Cap'n Selector & Deal Bar */}
        {sync.isHost && (
          <div className="cardstock-card rounded-2xl p-4 sm:p-5 border-2 border-[#D97706]/35 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-extrabold uppercase tracking-wider text-[#525B6E] mr-1">
                  Cap&apos;n:
                </span>
                {sync.members.map((m) => {
                  const color = getMarkerColor(m.colorId);
                  const active = m.id === capnMemberId;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        setCapnMemberId(m.id);
                        setLiveDealtSlots([]);
                        setRevealSequence([]);
                        setAllRevealed(false);
                        setDipAlert(null);
                        playClick(soundEnabled);
                      }}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border-2 transition ${
                        active
                          ? 'bg-[#B45309] text-white border-[#B45309]'
                          : 'bg-white text-[#1F2430] border-[#E5DFD3] hover:bg-[#FAF7F2]'
                      }`}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: color.hex }}
                      />
                      {m.name}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {sync.members.length >= 2 && (
                  <button
                    type="button"
                    onClick={rotateCapn}
                    className="px-3 py-2 rounded-xl text-xs font-bold bg-[#FAF7F2] text-[#1F2430] border border-[#D3C9B8] hover:bg-[#F5EFE6]"
                  >
                    Rotate Cap&apos;n →
                  </button>
                )}
                <button
                  type="button"
                  disabled={sync.members.length < 2}
                  onClick={dealLiveSecretNumbers}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-45 shadow-xs"
                >
                  <Shuffle className="w-3.5 h-3.5" />
                  Deal Secret Numbers ({Math.max(0, sync.members.length - 1)} Players)
                </button>
              </div>
            </div>
            {sync.members.length < 2 && (
              <p className="text-xs text-[#92400E] font-semibold">
                Waiting for at least 1 other phone to join Room {sync.roomCode} before dealing
                unique 1–10 numbers!
              </p>
            )}
          </div>
        )}

        {/* End-of-Game Banner */}
        {(liveDefeat || pub.gameCompleted) && (
          <div
            className="rounded-2xl border-2 p-5 space-y-3"
            style={{
              backgroundColor: rank.bg,
              borderColor: rank.border,
              color: rank.text,
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-2xl font-extrabold">{rank.title}</h3>
                <p className="text-sm font-semibold mt-0.5">{rank.subtitle}</p>
              </div>
              {sync.isHost && (
                <button
                  type="button"
                  onClick={resetFullGame}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-[#1F2430] hover:bg-[#11151D]"
                >
                  Play New 5-Round Game
                </button>
              )}
            </div>
          </div>
        )}

        {/* Split: Left = Cap'n Scenario Card | Right = MY PRIVATE NUMBER + Cap'n Ordering Board */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Scenario Card */}
          <div className="lg:col-span-6 cardstock-card rounded-2xl p-5 sm:p-6 flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]">
                <Sparkles className="w-3.5 h-3.5" />
                Cap&apos;n Scenario #{pub.scenario.id} • {pub.scenario.category}
              </span>

              <div className="whiteboard-frame rounded-2xl p-6 text-center">
                <p className="text-[11px] font-extrabold uppercase tracking-widest text-[#6B7280] mb-2">
                  {pub.capnName} Reads Aloud
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1F2430] leading-snug">
                  {pub.scenario.prompt}
                </h2>

                <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
                  <div className="rounded-xl p-3.5 bg-[#ECFDF5] border-2 border-[#059669]">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="w-6 h-6 rounded-full bg-[#047857] text-white text-xs font-extrabold flex items-center justify-center">
                        1
                      </span>
                      <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#065F46]">
                        Green • Mildest
                      </span>
                    </div>
                    <p className="text-sm font-bold text-[#065F46]">{pub.scenario.lowAnchor}</p>
                  </div>

                  <div className="rounded-xl p-3.5 bg-[#FFF1F2] border-2 border-[#E11D48]">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="w-6 h-6 rounded-full bg-[#BE123C] text-white text-xs font-extrabold flex items-center justify-center">
                        10
                      </span>
                      <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#9F1239]">
                        Red • Wildest Chaos
                      </span>
                    </div>
                    <p className="text-sm font-bold text-[#9F1239]">{pub.scenario.highAnchor}</p>
                  </div>
                </div>
              </div>
            </div>

            {(sync.isHost || amCapn) && (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#E5DFD3]">
                {sync.isHost ? (
                  <button
                    type="button"
                    onClick={shuffleScenarios}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-white text-[#1F2430] border border-[#D3C9B8] hover:bg-[#F5EFE6]"
                  >
                    <Shuffle className="w-3.5 h-3.5" />
                    Shuffle Deck
                  </button>
                ) : (
                  <span />
                )}
                <button
                  type="button"
                  onClick={() => {
                    if (sync.isHost) nextScenario();
                    else sync.sendAction('next-scenario');
                  }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white bg-[#B45309] hover:bg-[#92400E]"
                >
                  <RefreshCw className="w-4 h-4" />
                  Next Scenario
                </button>
              </div>
            )}
          </div>

          {/* RIGHT: My Private Secret Number Card + Cap'n Dramatic Ordering Board */}
          <div className="lg:col-span-6 space-y-5">
            {/* Personal Secret Card (delivered strictly via sync.myPrivate!) */}
            <div className="cardstock-card rounded-2xl p-5 sm:p-6">
              {amCapn ? (
                <div className="text-center space-y-2 py-2">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]">
                    <Crown className="w-3.5 h-3.5" />
                    You Are the Cap&apos;n!
                  </span>
                  <h3 className="font-display text-xl font-extrabold text-[#1F2430]">
                    Listen &amp; Rank Everyone from 1 (Mild) → 10 (Chaos)
                  </h3>
                  <p className="text-xs text-[#525B6E]">
                    Tap players below one-by-one in ascending order, or hit &ldquo;Reveal All
                    Numbers&rdquo; for the dramatic check!
                  </p>
                </div>
              ) : myPriv && myPriv.secretNumber !== null ? (
                (() => {
                  const style = getIntensityStyle(myPriv.secretNumber);
                  return (
                    <div className="text-center space-y-3">
                      <div className="flex items-center justify-between">
                        <span
                          className="px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider border"
                          style={{
                            backgroundColor: style.bg,
                            borderColor: style.border,
                            color: style.text,
                          }}
                        >
                          Your Private Number • {style.label}
                        </span>
                        <button
                          type="button"
                          onClick={() => setHideMyNumber((h) => !h)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-[#FAF7F2] text-[#1F2430] border border-[#D3C9B8]"
                        >
                          {hideMyNumber ? (
                            <Eye className="w-3.5 h-3.5" />
                          ) : (
                            <EyeOff className="w-3.5 h-3.5" />
                          )}
                          {hideMyNumber ? 'Show' : 'Hide'}
                        </button>
                      </div>

                      {hideMyNumber ? (
                        <div className="py-7 rounded-2xl bg-[#FAF7F2] border-2 border-dashed border-[#D3C9B8] text-sm font-bold text-[#525B6E]">
                          Secret number hidden — tap Show to peek!
                        </div>
                      ) : (
                        <div
                          className="mx-auto w-28 h-28 rounded-3xl border-4 flex items-center justify-center font-display text-6xl font-extrabold shadow-sm"
                          style={{
                            backgroundColor: style.bg,
                            borderColor: style.border,
                            color: style.text,
                          }}
                        >
                          {myPriv.secretNumber}
                        </div>
                      )}
                      <p className="text-xs text-[#525B6E]">
                        Invent or act out an answer matching intensity{' '}
                        <strong>{hideMyNumber ? '?' : myPriv.secretNumber}</strong> — never hint at
                        the number itself!
                      </p>
                    </div>
                  );
                })()
              ) : (
                <div className="text-center py-6 space-y-1.5">
                  <Sparkles className="w-7 h-7 text-[#D97706] mx-auto" />
                  <h3 className="font-display text-lg font-bold text-[#1F2430]">
                    Waiting for Secret Numbers…
                  </h3>
                  <p className="text-xs text-[#525B6E]">
                    Host taps &ldquo;Deal Secret Numbers&rdquo; to privately deliver unique 1–10
                    numbers straight to every player&apos;s phone!
                  </p>
                </div>
              )}
            </div>

            {/* Dramatic Ordering Check Board */}
            {pub.dealt && (
              <div className="cardstock-card rounded-2xl p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-lg font-bold text-[#1F2430]">
                      Cap&apos;n Ordering Check
                    </h3>
                    <p className="text-xs text-[#525B6E]">
                      {canOrderReveal
                        ? 'Tap players Lowest (1) → Highest (10)! Any dip flips a Unicorn to Poop.'
                        : `${pub.capnName} reveals players one-by-one from lowest to highest!`}
                    </p>
                  </div>
                  {canOrderReveal && (
                    <button
                      type="button"
                      onClick={() => {
                        if (sync.isHost) {
                          setAllRevealed(true);
                          playChime(soundEnabled);
                        } else {
                          sync.sendAction('reveal-all');
                        }
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-[#1F2430] hover:bg-[#11151D]"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      Reveal All Numbers
                    </button>
                  )}
                </div>

                {pub.dipAlert && (
                  <div className="rounded-xl bg-[#FFF1F2] border-2 border-[#E11D48] px-4 py-3 text-xs font-bold text-[#9F1239] flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>{pub.dipAlert}</span>
                  </div>
                )}

                {pub.revealSequence.length > 0 && (
                  <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] px-3.5 py-2.5 flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E] mr-1">
                      Order:
                    </span>
                    {pub.revealSequence.map((num, idx) => {
                      const prev = idx > 0 ? pub.revealSequence[idx - 1] : null;
                      const dipped = prev !== null && num < prev;
                      return (
                        <span key={idx} className="inline-flex items-center gap-1">
                          {idx > 0 && <span className="text-[#9CA3AF] text-xs">→</span>}
                          <span
                            className={`px-2 py-0.5 rounded-lg text-xs font-extrabold border ${
                              dipped
                                ? 'bg-[#FFF1F2] text-[#9F1239] border-[#E11D48]'
                                : 'bg-[#ECFDF5] text-[#065F46] border-[#059669]'
                            }`}
                          >
                            {num}
                          </span>
                        </span>
                      );
                    })}
                  </div>
                )}

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {pub.slots.map((slot) => {
                    const shown = slot.secretNumber !== null;
                    const style = shown ? getIntensityStyle(slot.secretNumber!) : null;
                    return (
                      <button
                        key={slot.memberId}
                        type="button"
                        disabled={!canOrderReveal || slot.revealedOrder !== null}
                        onClick={() => {
                          if (!canOrderReveal) return;
                          if (sync.isHost) revealLiveMemberInOrder(slot.memberId);
                          else sync.sendAction('reveal-player', { memberId: slot.memberId });
                        }}
                        className={`rounded-2xl p-3.5 border-2 text-center transition ${
                          shown
                            ? 'bg-white'
                            : 'bg-[#FAF7F2] border-dashed border-[#D3C9B8] hover:border-[#D97706] hover:bg-white'
                        }`}
                        style={
                          shown && style
                            ? {
                                borderColor: slot.causedDip ? '#E11D48' : style.border,
                                backgroundColor: style.bg,
                              }
                            : undefined
                        }
                      >
                        <div className="text-xs font-extrabold text-[#1F2430] truncate mb-1.5">
                          {slot.name}
                        </div>
                        {shown && style ? (
                          <div className="space-y-1">
                            <div
                              className="font-display text-4xl font-extrabold leading-none"
                              style={{ color: style.text }}
                            >
                              {slot.secretNumber}
                            </div>
                            {slot.revealedOrder !== null && (
                              <span
                                className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                                  slot.causedDip
                                    ? 'bg-[#BE123C] text-white'
                                    : 'bg-[#047857] text-white'
                                }`}
                              >
                                {slot.causedDip ? '💩 Dip!' : `#${slot.revealedOrder} Safe`}
                              </span>
                            )}
                          </div>
                        ) : (
                          <div className="py-2">
                            <div className="font-display text-2xl font-extrabold text-[#9CA3AF]">
                              ?
                            </div>
                            <span className="text-[11px] font-bold text-[#525B6E]">
                              {canOrderReveal ? 'Tap to Reveal' : 'Hidden'}
                            </span>
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>

                {sync.isHost && (
                  <div className="pt-3 border-t border-[#E5DFD3] flex justify-end">
                    <button
                      type="button"
                      onClick={advanceToNextRound}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white bg-[#047857] hover:bg-[#065F46] shadow-xs"
                    >
                      <ArrowRight className="w-4 h-4" />
                      {round >= MAX_ROUNDS
                        ? 'Finish Round 5 & See Rank'
                        : `Start Round ${round + 1}`}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ============================================================================
  // SOLO MODE (100% unchanged Pass-the-Phone experience!)
  // ============================================================================
  const activeDealingPlayer = dealtPlayers[currentDealSlot];
  const allIndividuallyRevealed =
    dealtPlayers.length > 0 && dealtPlayers.every((p) => p.revealedOrder !== null);
  const soloRank = getRankSummary(poopCount, maxTokens);

  return (
    <div className="space-y-5">
      {/* Top 5-Round Progress & Unicorn / Poop Token Tracker */}
      <div className="cardstock-card rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]">
              Round {round} of {MAX_ROUNDS}
            </span>
            <span className="text-xs font-bold text-[#047857]">
              🦄 {unicornCount} Unicorns Left
            </span>
            <span className="text-xs font-bold text-[#9F1239]">
              💩 {poopCount} Poops
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={openScorekeeper}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-white text-[#1F2430] border border-[#D3C9B8] hover:bg-[#F5EFE6]"
            >
              <Trophy className="w-3.5 h-3.5 text-[#D97706]" />
              Scores
            </button>
            <button
              type="button"
              onClick={resetFullGame}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-white text-[#1F2430] border border-[#D3C9B8] hover:bg-[#F5EFE6]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset 5 Rounds
            </button>
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-2">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E]">
              Unicorn / Poop Tokens (Auto-flips on dips, or tap any token to toggle)
            </p>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setPoopCount((c) => Math.max(0, c - 1));
                  playChime(soundEnabled);
                }}
                disabled={poopCount <= 0}
                className="px-2 py-0.5 rounded-lg text-[11px] font-bold bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0] disabled:opacity-40"
              >
                +1 🦄
              </button>
              <button
                type="button"
                onClick={() => {
                  setPoopCount((c) => Math.min(maxTokens, c + 1));
                  playBuzzer(soundEnabled);
                }}
                disabled={poopCount >= maxTokens}
                className="px-2 py-0.5 rounded-lg text-[11px] font-bold bg-[#FFF1F2] text-[#9F1239] border border-[#FECDD3] disabled:opacity-40"
              >
                Flip 💩
              </button>
            </div>
          </div>

          <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
            {Array.from({ length: maxTokens }, (_, idx) => {
              const isPoop = idx >= unicornCount;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    if (isPoop) {
                      setPoopCount((c) => Math.max(0, c - 1));
                      playChime(soundEnabled);
                    } else {
                      setPoopCount((c) => Math.min(maxTokens, c + 1));
                      playBuzzer(soundEnabled);
                    }
                  }}
                  className={`py-2.5 px-2 rounded-xl border-2 text-center transition active:scale-95 ${
                    isPoop
                      ? 'bg-[#FFF1F2] border-[#E11D48] text-[#9F1239]'
                      : 'bg-[#ECFDF5] border-[#059669] text-[#065F46]'
                  }`}
                >
                  <div className="text-2xl leading-none">{isPoop ? '💩' : '🦄'}</div>
                  <div className="text-[10px] font-extrabold uppercase mt-1">
                    {isPoop ? 'Poop' : 'Unicorn'}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* End-of-Game Victory / Defeat Rank Banner */}
      {(isDefeat || gameCompleted) && (
        <div
          className="rounded-2xl border-2 p-5 space-y-3"
          style={{
            backgroundColor: soloRank.bg,
            borderColor: soloRank.border,
            color: soloRank.text,
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-2xl font-extrabold">{soloRank.title}</h3>
              <p className="text-sm font-semibold mt-0.5">{soloRank.subtitle}</p>
            </div>
            <button
              type="button"
              onClick={resetFullGame}
              className="px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-[#1F2430] hover:bg-[#11151D]"
            >
              Play New 5-Round Game
            </button>
          </div>

          {!isDefeat && players.length > 0 && (
            <div className="pt-2 border-t border-black/10 flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold">Celebrate cooperative victory:</span>
              <button
                type="button"
                onClick={() => {
                  players.forEach((p) =>
                    awardPoints(
                      p.id,
                      unicornCount,
                      `Top Ten Co-op Victory (${unicornCount} Unicorns)`
                    )
                  );
                  playChime(soundEnabled);
                }}
                className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-white text-[#1F2430] border border-[#D3C9B8] hover:bg-[#FAF7F2]"
              >
                Award +{unicornCount} pts to All Players
              </button>
            </div>
          )}
        </div>
      )}

      {/* Main Split: Left = Cap'n Scenario Card | Right = Pass-the-Phone Secret Number Dealer */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6 cardstock-card rounded-2xl p-5 sm:p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]">
                <Sparkles className="w-3.5 h-3.5" />
                Cap&apos;n Scenario #{currentScenario.id} • {currentScenario.category}
              </span>
              <span className="text-xs font-semibold text-[#525B6E]">
                {TOP_TEN_SCENARIOS.length} scenarios
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {CATEGORIES.map((cat) => {
                const active = selectedCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setSelectedCategory(cat);
                      setScenarioIndex(0);
                      playClick(soundEnabled);
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition ${
                      active
                        ? 'bg-[#B45309] text-white border-[#B45309]'
                        : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#FAF7F2]'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>

            <div className="whiteboard-frame rounded-2xl p-6 text-center">
              <p className="text-[11px] font-extrabold uppercase tracking-widest text-[#6B7280] mb-2">
                Cap&apos;n Reads Aloud
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1F2430] leading-snug">
                {currentScenario.prompt}
              </h2>

              <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
                <div className="rounded-xl p-3.5 bg-[#ECFDF5] border-2 border-[#059669]">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="w-6 h-6 rounded-full bg-[#047857] text-white text-xs font-extrabold flex items-center justify-center">
                      1
                    </span>
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#065F46]">
                      Green • Mildest
                    </span>
                  </div>
                  <p className="text-sm font-bold text-[#065F46]">{currentScenario.lowAnchor}</p>
                </div>

                <div className="rounded-xl p-3.5 bg-[#FFF1F2] border-2 border-[#E11D48]">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="w-6 h-6 rounded-full bg-[#BE123C] text-white text-xs font-extrabold flex items-center justify-center">
                      10
                    </span>
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#9F1239]">
                      Red • Wildest Chaos
                    </span>
                  </div>
                  <p className="text-sm font-bold text-[#9F1239]">{currentScenario.highAnchor}</p>
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#E5DFD3]">
            <button
              type="button"
              onClick={shuffleScenarios}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-bold bg-white text-[#1F2430] border border-[#D3C9B8] hover:bg-[#F5EFE6]"
            >
              <Shuffle className="w-3.5 h-3.5" />
              Shuffle Deck
            </button>
            <button
              type="button"
              onClick={nextScenario}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white bg-[#B45309] hover:bg-[#92400E] shadow-xs transition"
            >
              <RefreshCw className="w-4 h-4" />
              Next Cap&apos;n Scenario
            </button>
          </div>
        </div>

        {/* RIGHT: Pass-the-Phone Secret Number Dealer (3–9 Players) + Dramatic Reveal */}
        <div className="lg:col-span-6 space-y-5">
          {phase === 'setup' && (
            <div className="cardstock-card rounded-2xl p-5 sm:p-6 space-y-4">
              <div>
                <h3 className="font-display text-lg font-bold text-[#1F2430] flex items-center gap-2">
                  <Users className="w-5 h-5 text-[#D97706]" />
                  Pass-the-Phone Secret Number Dealer
                </h3>
                <p className="text-xs text-[#525B6E]">
                  Deals unique shuffled numbers (1–10) privately to 3–9 players—no cards needed!
                </p>
              </div>

              <div>
                <p className="text-xs font-extrabold uppercase tracking-wider text-[#525B6E] mb-2">
                  Number of Players Receiving Secret Numbers (3–9)
                </p>
                <div className="grid grid-cols-7 gap-1.5">
                  {[3, 4, 5, 6, 7, 8, 9].map((cnt) => {
                    const active = playerCount === cnt;
                    return (
                      <button
                        key={cnt}
                        type="button"
                        onClick={() => {
                          setPlayerCount(cnt);
                          setPoopCount((p) => Math.min(Math.min(8, cnt), p));
                          playClick(soundEnabled);
                        }}
                        className={`py-2 rounded-xl text-sm font-extrabold border-2 transition ${
                          active
                            ? 'bg-[#B45309] text-white border-[#B45309]'
                            : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#FAF7F2]'
                        }`}
                      >
                        {cnt}
                      </button>
                    );
                  })}
                </div>
                {playerCount === 9 && (
                  <p className="text-[11px] font-semibold text-[#92400E] mt-1.5">
                    Official 9+ rule: Cap&apos;n skips getting a number and ranks the other players!
                  </p>
                )}
              </div>

              <div>
                <p className="text-xs font-extrabold uppercase tracking-wider text-[#525B6E] mb-2">
                  Player Names for Round {round}
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {Array.from({ length: playerCount }, (_, idx) => (
                    <input
                      key={idx}
                      type="text"
                      value={customNames[idx]}
                      onChange={(e) => {
                        const val = e.target.value;
                        setCustomNames((prev) => prev.map((n, i) => (i === idx ? val : n)));
                      }}
                      placeholder={`Player ${idx + 1}`}
                      className="w-full px-3 py-2 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-bold focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                    />
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={dealSecretNumbers}
                className="w-full py-3.5 px-5 rounded-xl font-bold text-base text-white bg-[#1D4ED8] hover:bg-[#1E40AF] shadow-sm transition inline-flex items-center justify-center gap-2"
              >
                <Shuffle className="w-5 h-5" />
                Deal Unique Secret Numbers (1–10)
              </button>
            </div>
          )}

          {phase === 'dealing' && activeDealingPlayer && (
            <div className="space-y-3">
              <div className="flex items-center justify-between px-1">
                <span className="text-xs font-extrabold uppercase tracking-wider text-[#525B6E]">
                  Passing Phone: {currentDealSlot + 1} of {dealtPlayers.length}
                </span>
                <button
                  type="button"
                  onClick={() => setPhase('ordering')}
                  className="text-xs font-bold text-[#1D4ED8] hover:underline"
                >
                  Skip to Cap&apos;n Ordering →
                </button>
              </div>

              <PrivacyCurtain
                mode="tap"
                playerName={activeDealingPlayer.name}
                markerColorId={MARKER_COLORS[currentDealSlot % MARKER_COLORS.length].id}
                title={`Pass Phone to ${activeDealingPlayer.name}`}
                subtitle="Tap below to privately peek at your unique intensity number (1–10)."
                revealLabel={`Reveal ${activeDealingPlayer.name}'s Number`}
                doneLabel={
                  currentDealSlot + 1 < dealtPlayers.length
                    ? `Hide & Pass to ${dealtPlayers[currentDealSlot + 1].name}`
                    : 'Hide & Start Cap’n Ordering!'
                }
                onDone={handlePlayerDoneViewing}
                resetKey={`${round}-${currentDealSlot}`}
              >
                {(() => {
                  const style = getIntensityStyle(activeDealingPlayer.secretNumber);
                  return (
                    <div className="text-center space-y-3 py-2">
                      <span
                        className="inline-block px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider border"
                        style={{
                          backgroundColor: style.bg,
                          borderColor: style.border,
                          color: style.text,
                        }}
                      >
                        {style.label}
                      </span>

                      <div
                        className="mx-auto w-28 h-28 rounded-3xl border-4 flex items-center justify-center font-display text-6xl font-extrabold shadow-sm"
                        style={{
                          backgroundColor: style.bg,
                          borderColor: style.border,
                          color: style.text,
                        }}
                      >
                        {activeDealingPlayer.secretNumber}
                      </div>

                      <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] p-3 text-xs text-[#525B6E] space-y-1">
                        <p className="font-bold text-[#1F2430]">{currentScenario.prompt}</p>
                        <p>
                          <strong className="text-[#065F46]">1:</strong> {currentScenario.lowAnchor}{' '}
                          • <strong className="text-[#9F1239]">10:</strong>{' '}
                          {currentScenario.highAnchor}
                        </p>
                      </div>
                    </div>
                  );
                })()}
              </PrivacyCurtain>
            </div>
          )}

          {phase === 'ordering' && (
            <div className="cardstock-card rounded-2xl p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-lg font-bold text-[#1F2430]">
                    Cap&apos;n Dramatic Ordering Check
                  </h3>
                  <p className="text-xs text-[#525B6E]">
                    Tap players one-by-one from <strong>Lowest (1) → Highest (10)</strong>! Any dip
                    automatically flips a Unicorn to Poop.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={revealAllNumbersNow}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-[#1F2430] hover:bg-[#11151D] transition"
                >
                  <Eye className="w-3.5 h-3.5" />
                  Reveal All Numbers
                </button>
              </div>

              {dipAlert && (
                <div className="rounded-xl bg-[#FFF1F2] border-2 border-[#E11D48] px-4 py-3 text-xs font-bold text-[#9F1239] flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{dipAlert}</span>
                </div>
              )}

              {revealSequence.length > 0 && (
                <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] px-3.5 py-2.5 flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E] mr-1">
                    Order:
                  </span>
                  {revealSequence.map((num, idx) => {
                    const prev = idx > 0 ? revealSequence[idx - 1] : null;
                    const dipped = prev !== null && num < prev;
                    return (
                      <span key={idx} className="inline-flex items-center gap-1">
                        {idx > 0 && <span className="text-[#9CA3AF] text-xs">→</span>}
                        <span
                          className={`px-2 py-0.5 rounded-lg text-xs font-extrabold border ${
                            dipped
                              ? 'bg-[#FFF1F2] text-[#9F1239] border-[#E11D48]'
                              : 'bg-[#ECFDF5] text-[#065F46] border-[#059669]'
                          }`}
                        >
                          {num}
                        </span>
                      </span>
                    );
                  })}
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {dealtPlayers.map((dp) => {
                  const shown = dp.revealedOrder !== null || allRevealed;
                  const style = getIntensityStyle(dp.secretNumber);

                  return (
                    <button
                      key={dp.slotIndex}
                      type="button"
                      disabled={dp.revealedOrder !== null}
                      onClick={() => revealPlayerInOrder(dp.slotIndex)}
                      className={`rounded-2xl p-3.5 border-2 text-center transition ${
                        shown
                          ? 'bg-white'
                          : 'bg-[#FAF7F2] border-dashed border-[#D3C9B8] hover:border-[#D97706] hover:bg-white'
                      }`}
                      style={
                        shown
                          ? {
                              borderColor: dp.causedDip ? '#E11D48' : style.border,
                              backgroundColor: style.bg,
                            }
                          : undefined
                      }
                    >
                      <div className="text-xs font-extrabold text-[#1F2430] truncate mb-1.5">
                        {dp.name}
                      </div>
                      {shown ? (
                        <div className="space-y-1">
                          <div
                            className="font-display text-4xl font-extrabold leading-none"
                            style={{ color: style.text }}
                          >
                            {dp.secretNumber}
                          </div>
                          {dp.revealedOrder !== null && (
                            <span
                              className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                                dp.causedDip
                                  ? 'bg-[#BE123C] text-white'
                                  : 'bg-[#047857] text-white'
                              }`}
                            >
                              {dp.causedDip ? '💩 Dip!' : `#${dp.revealedOrder} Safe`}
                            </span>
                          )}
                        </div>
                      ) : (
                        <div className="py-2">
                          <div className="font-display text-2xl font-extrabold text-[#9CA3AF]">
                            ?
                          </div>
                          <span className="text-[11px] font-bold text-[#525B6E]">
                            Tap to Reveal
                          </span>
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="pt-3 border-t border-[#E5DFD3] flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setPhase('setup')}
                  className="px-3.5 py-2 rounded-xl text-xs font-bold bg-white text-[#1F2430] border border-[#D3C9B8] hover:bg-[#F5EFE6]"
                >
                  Change Players / Redeal
                </button>

                <button
                  type="button"
                  onClick={advanceToNextRound}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white bg-[#047857] hover:bg-[#065F46] shadow-xs transition"
                >
                  {allIndividuallyRevealed || allRevealed ? (
                    <CheckCircle2 className="w-4 h-4" />
                  ) : (
                    <ArrowRight className="w-4 h-4" />
                  )}
                  {round >= MAX_ROUNDS
                    ? 'Finish Round 5 & See Rank'
                    : `Start Round ${round + 1}`}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default TopTenCompanion;
