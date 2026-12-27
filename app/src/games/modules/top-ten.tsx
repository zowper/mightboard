import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Shuffle,
  RefreshCw,
  Eye,
  EyeOff,
  Sparkles,
  RotateCcw,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  Crown,
  Flame,
} from 'lucide-react';
import type { GameCompanionProps } from '../../types/game';
import {
  ChoicePills,
  CompactScoreStrip,
  ConfirmButton,
  GameStepBar,
  GuestSyncCard,
  OptionsDisclosure,
  PassPhoneCard,
  PrimaryButton,
  RoundEndCard,
  SecondaryButton,
  StageCard,
} from '../../components/GameFlow';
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

const CATEGORY_OPTIONS = CATEGORIES.map((c) => ({ value: c, label: c }));
const PLAYER_COUNT_OPTIONS = [3, 4, 5, 6, 7, 8, 9, 10].map((n) => ({
  value: n,
  label: String(n),
}));

function getIntensityStyle(num: number): { bg: string; border: string; text: string; label: string } {
  if (num <= 2) {
    return { bg: '#ECFDF5', border: '#047857', text: '#065F46', label: 'Very Mild (Green)' };
  }
  if (num <= 4) {
    return { bg: '#F0FDFA', border: '#0F766E', text: '#115E59', label: 'Low-Key' };
  }
  if (num <= 6) {
    return { bg: '#FFFBEB', border: '#B45309', text: '#92400E', label: 'Medium Spice' };
  }
  if (num <= 8) {
    return { bg: '#FFF7ED', border: '#C2410C', text: '#9A3412', label: 'Getting Wild!' };
  }
  return { bg: '#FFF1F2', border: '#BE123C', text: '#9F1239', label: 'Max Chaos (Red!)' };
}

interface DealtPlayer {
  slotIndex: number;
  memberId?: string;
  name: string;
  isCapn: boolean;
  secretNumber: number;
  viewed: boolean;
  revealedOrder: number | null;
  causedDip: boolean;
  expertGuess?: number;
}

interface TopTenPublicSlot {
  memberId: string;
  name: string;
  isCapn: boolean;
  /** STRICTLY null until individually revealed OR publicState.revealed === true! */
  secretNumber: number | null;
  revealedOrder: number | null;
  causedDip: boolean;
  expertGuess?: number;
}

interface TopTenPublicState {
  round: number;
  maxRounds: number;
  expertMode: boolean;
  scenario: TopTenScenario;
  altScenario: TopTenScenario;
  capnMemberId: string;
  capnName: string;
  capnGetsNumber: boolean;
  maxTokens: number;
  poopCount: number;
  gameCompleted: boolean;
  dealt: boolean;
  revealed: boolean;
  revealedNumbers: Record<string, number> | null;
  slots: TopTenPublicSlot[];
  revealSequence: number[];
  dipAlert: string | null;
  capnBonusResolved: boolean;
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
  soundEnabled,
}) => {
  const sync = useGameSync<TopTenPublicState, TopTenPrivateState>(game.id);
  const soundRef = useRef(soundEnabled);
  soundRef.current = soundEnabled;

  const [selectedCategory, setSelectedCategory] = useState<'All' | TopTenCategory>('All');
  const [scenarioDeck, setScenarioDeck] = useState<TopTenScenario[]>(() =>
    shuffle(TOP_TEN_SCENARIOS)
  );
  const [scenarioIndex, setScenarioIndex] = useState(0);

  const [expertMode, setExpertMode] = useState(false);
  const [expertSelectedGuess, setExpertSelectedGuess] = useState<number>(5);
  const [capnBonusGuess, setCapnBonusGuess] = useState<number>(5);
  const [capnBonusResolved, setCapnBonusResolved] = useState(false);

  const [playerCount, setPlayerCount] = useState<number>(() =>
    Math.min(10, Math.max(3, players.length >= 3 ? players.length : 5))
  );
  const [soloCapnIdx, setSoloCapnIdx] = useState<number>(0);
  const [customNames, setCustomNames] = useState<string[]>(() => {
    const names: string[] = [];
    for (let i = 0; i < 10; i++) {
      names.push(players[i]?.name || `Player ${i + 1}`);
    }
    return names;
  });

  const [capnMemberId, setCapnMemberId] = useState<string>('');
  const [liveDealtSlots, setLiveDealtSlots] = useState<DealtPlayer[]>([]);
  const [hideMyNumber, setHideMyNumber] = useState(false);

  const effectivePlayerCount = sync.isLiveRoom
    ? Math.max(2, sync.members.length)
    : playerCount;
  const maxTokens = Math.min(8, Math.max(3, effectivePlayerCount));
  const soloCapnGetsNumber = playerCount <= 8;
  const liveCapnGetsNumber = sync.members.length <= 8;

  const [round, setRound] = useState(1);
  const [poopCount, setPoopCount] = useState(0);
  const [gameCompleted, setGameCompleted] = useState(false);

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
  const altOffset = Math.max(1, Math.floor(filteredScenarios.length / 2));
  const altScenario = filteredScenarios[(scenarioIndex + altOffset) % filteredScenarios.length];

  // Auto-sync party roster names & player count cleanly
  useEffect(() => {
    if (players.length === 0) return;
    setCustomNames((prev) =>
      prev.map((name, idx) => {
        const isDefault = name === `Player ${idx + 1}` || !name.trim();
        return isDefault && players[idx]?.name ? players[idx].name : name;
      })
    );
  }, [players]);

  useEffect(() => {
    setPoopCount((c) => Math.min(maxTokens, c));
  }, [maxTokens]);

  useEffect(() => {
    if (!sync.isLiveRoom || !sync.isHost) return;
    if (sync.members.length > 0 && !sync.members.some((m) => m.id === capnMemberId)) {
      setCapnMemberId(sync.members[0].id);
    }
  }, [sync.isLiveRoom, sync.isHost, sync.members, capnMemberId]);

  const revealLiveMemberInOrder = useCallback(
    (memberId: string, expertGuessVal?: number) => {
      const target = liveDealtSlots.find((s) => s.memberId === memberId);
      if (!target || target.revealedOrder !== null) return;

      const nextOrder = revealSequence.length + 1;

      if (expertMode) {
        const guessed = expertGuessVal ?? expertSelectedGuess;
        const missed = guessed !== target.secretNumber;
        setLiveDealtSlots((prev) =>
          prev.map((p) =>
            p.memberId === memberId
              ? { ...p, revealedOrder: nextOrder, causedDip: missed, expertGuess: guessed }
              : p
          )
        );
        setRevealSequence((prev) => [...prev, target.secretNumber]);
        if (missed) {
          setPoopCount((c) => Math.min(maxTokens, c + 1));
          setDipAlert(
            `Expert Miss! Guessed #${guessed}, ${target.name} was #${target.secretNumber} (💩 +1)`
          );
          playBuzzer(soundRef.current);
        } else {
          setDipAlert(`🎯 Exact Hit! ${target.name} was #${target.secretNumber}!`);
          playChime(soundRef.current);
        }
        return;
      }

      const prevNumber =
        revealSequence.length > 0 ? revealSequence[revealSequence.length - 1] : null;
      const dipped = prevNumber !== null && target.secretNumber < prevNumber;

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
          `${target.name} was #${target.secretNumber} (< #${prevNumber}) — flipped 1 Unicorn to Poop!`
        );
        playBuzzer(soundRef.current);
      } else {
        setDipAlert(null);
        playChime(soundRef.current);
      }
    },
    [liveDealtSlots, revealSequence, maxTokens, expertMode, expertSelectedGuess]
  );

  const resolveExpertCapnBonus = useCallback(
    (guessedVal: number, isLive: boolean) => {
      const list = isLive ? liveDealtSlots : dealtPlayers;
      const capnSlot = list.find((s) => s.isCapn);
      if (!capnSlot || capnBonusResolved) return;

      const hit = guessedVal === capnSlot.secretNumber;
      const nextOrder = revealSequence.length + 1;
      const updater = (prev: DealtPlayer[]) =>
        prev.map((p) =>
          p.isCapn ? { ...p, revealedOrder: nextOrder, causedDip: false, expertGuess: guessedVal } : p
        );
      if (isLive) setLiveDealtSlots(updater);
      else setDealtPlayers(updater);

      setCapnBonusResolved(true);
      if (hit) {
        setPoopCount((c) => Math.max(0, c - 1));
        setDipAlert(`🦄 Team nailed #${capnSlot.secretNumber}! Recovered +1 Unicorn!`);
        playChime(soundRef.current);
      } else {
        setDipAlert(`Guessed #${guessedVal}, Cap'ten was #${capnSlot.secretNumber} — no token lost.`);
        playClick(soundRef.current);
      }
    },
    [liveDealtSlots, dealtPlayers, capnBonusResolved, revealSequence.length]
  );

  useEffect(() => {
    if (!sync.isHost) return;
    sync.onAction((from, type, payload) => {
      if (from.id !== capnMemberId) return;
      const data = (payload ?? {}) as Record<string, unknown>;
      if (type === 'reveal-player' && typeof data.memberId === 'string') {
        const g = typeof data.guess === 'number' ? data.guess : undefined;
        revealLiveMemberInOrder(data.memberId, g);
      } else if (type === 'reveal-all') {
        setAllRevealed(true);
        playChime(soundRef.current);
      } else if (type === 'next-scenario') {
        if (scenarioIndex + 1 >= filteredScenarios.length) {
          setScenarioDeck(shuffle(TOP_TEN_SCENARIOS));
          setScenarioIndex(0);
        } else {
          setScenarioIndex((i) => i + 1);
        }
        playClick(soundRef.current);
      } else if (type === 'resolve-capn-bonus' && typeof data.guess === 'number') {
        resolveExpertCapnBonus(data.guess, true);
      }
    });
  }, [sync, capnMemberId, revealLiveMemberInOrder, resolveExpertCapnBonus, filteredScenarios.length]);

  useEffect(() => {
    if (!sync.isLiveRoom || !sync.isHost) return;

    const capnName =
      sync.members.find((m) => m.id === capnMemberId)?.name ?? sync.me?.name ?? "Cap'ten";

    const publicSlots: TopTenPublicSlot[] = liveDealtSlots.map((slot) => {
      const canShowNumber = allRevealed || slot.revealedOrder !== null;
      return {
        memberId: slot.memberId ?? String(slot.slotIndex),
        name: slot.name,
        isCapn: slot.isCapn,
        secretNumber: canShowNumber ? slot.secretNumber : null,
        revealedOrder: slot.revealedOrder,
        causedDip: slot.causedDip,
        expertGuess: slot.expertGuess,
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
      expertMode,
      scenario: currentScenario,
      altScenario,
      capnMemberId,
      capnName,
      capnGetsNumber: liveCapnGetsNumber,
      maxTokens,
      poopCount,
      gameCompleted,
      dealt: liveDealtSlots.length > 0,
      revealed: allRevealed,
      revealedNumbers,
      slots: publicSlots,
      revealSequence,
      dipAlert,
      capnBonusResolved,
    };

    const privateMap: Record<string, TopTenPrivateState> = {};
    sync.members.forEach((m) => {
      const isCapn = m.id === capnMemberId;
      const slot = liveDealtSlots.find((s) => s.memberId === m.id);
      privateMap[m.id] = {
        isCapn,
        secretNumber: slot ? slot.secretNumber : null,
      };
    });

    sync.publishState(publicPayload, privateMap);
  }, [
    sync.isLiveRoom,
    sync.isHost,
    sync.members,
    sync.me,
    sync.publishState,
    round,
    expertMode,
    currentScenario,
    altScenario,
    capnMemberId,
    liveCapnGetsNumber,
    maxTokens,
    poopCount,
    gameCompleted,
    liveDealtSlots,
    allRevealed,
    revealSequence,
    dipAlert,
    capnBonusResolved,
  ]);

  const unicornCount = Math.max(0, maxTokens - poopCount);
  const isDefeat = poopCount >= maxTokens;

  const nextScenario = () => {
    if (scenarioIndex + 1 >= filteredScenarios.length) {
      setScenarioDeck(shuffle(TOP_TEN_SCENARIOS));
      setScenarioIndex(0);
    } else {
      setScenarioIndex((i) => i + 1);
    }
    playClick(soundEnabled);
  };

  const switchToAltTheme = () => {
    setScenarioIndex((i) => (i + altOffset) % filteredScenarios.length);
    playClick(soundEnabled);
  };

  const shuffleScenarios = () => {
    setScenarioDeck(shuffle(TOP_TEN_SCENARIOS));
    setScenarioIndex(0);
    playChime(soundEnabled);
  };

  const dealLiveSecretNumbers = () => {
    const recipients = liveCapnGetsNumber
      ? sync.members
      : sync.members.filter((m) => m.id !== capnMemberId);
    const numbers = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]).slice(0, recipients.length);
    const dealt: DealtPlayer[] = recipients.map((m, idx) => ({
      slotIndex: idx,
      memberId: m.id,
      name: m.name,
      isCapn: m.id === capnMemberId,
      secretNumber: numbers[idx],
      viewed: true,
      revealedOrder: null,
      causedDip: false,
    }));
    setLiveDealtSlots(dealt);
    setRevealSequence([]);
    setAllRevealed(false);
    setDipAlert(null);
    setCapnBonusResolved(false);
    setHideMyNumber(false);
    playChime(soundEnabled);
  };

  const dealSecretNumbers = () => {
    const safeCapn = soloCapnIdx % playerCount;
    const indices = Array.from({ length: playerCount }, (_, idx) => idx).filter(
      (idx) => soloCapnGetsNumber || idx !== safeCapn
    );
    const numbers = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]).slice(0, indices.length);
    const dealt: DealtPlayer[] = indices.map((playerSlot, i) => ({
      slotIndex: playerSlot,
      name: customNames[playerSlot]?.trim() || `Player ${playerSlot + 1}`,
      isCapn: playerSlot === safeCapn,
      secretNumber: numbers[i],
      viewed: false,
      revealedOrder: null,
      causedDip: false,
    }));
    setDealtPlayers(dealt);
    setCurrentDealSlot(0);
    setRevealSequence([]);
    setAllRevealed(false);
    setDipAlert(null);
    setCapnBonusResolved(false);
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

    const nextOrder = revealSequence.length + 1;

    if (expertMode) {
      const guessed = expertSelectedGuess;
      const missed = guessed !== target.secretNumber;
      setDealtPlayers((prev) =>
        prev.map((p) =>
          p.slotIndex === slotIndex
            ? { ...p, revealedOrder: nextOrder, causedDip: missed, expertGuess: guessed }
            : p
        )
      );
      setRevealSequence((prev) => [...prev, target.secretNumber]);
      if (missed) {
        setPoopCount((c) => Math.min(maxTokens, c + 1));
        setDipAlert(
          `Expert Miss! Guessed #${guessed}, ${target.name} was #${target.secretNumber} (💩 +1)`
        );
        playBuzzer(soundEnabled);
      } else {
        setDipAlert(`🎯 Exact Hit! ${target.name} was #${target.secretNumber}!`);
        playChime(soundEnabled);
      }
      return;
    }

    const prevNumber = revealSequence.length > 0 ? revealSequence[revealSequence.length - 1] : null;
    const dipped = prevNumber !== null && target.secretNumber < prevNumber;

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
        `${target.name} was #${target.secretNumber} (< #${prevNumber}) — flipped 1 Unicorn to Poop!`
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
    if (scenarioIndex + 1 >= filteredScenarios.length) {
      setScenarioDeck(shuffle(TOP_TEN_SCENARIOS));
      setScenarioIndex(0);
    } else {
      setScenarioIndex((i) => i + 1);
    }
    setPhase('setup');
    setDealtPlayers([]);
    setLiveDealtSlots([]);
    setRevealSequence([]);
    setAllRevealed(false);
    setDipAlert(null);
    setCapnBonusResolved(false);
    setSoloCapnIdx((idx) => (idx + 1) % playerCount);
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
    setCapnBonusResolved(false);
    setSoloCapnIdx(0);
    playChime(soundEnabled);
  };

  const getRankSummary = (poops: number, totalToks: number) => {
    const unis = Math.max(0, totalToks - poops);
    if (poops >= totalToks) {
      return {
        title: 'Total Flop… Warm-Up!',
        subtitle: 'Every Unicorn turned to Poop! Deal a fresh 5-round run.',
        tone: 'coral' as const,
      };
    }
    if (poops === 0) {
      return {
        title: '🦄 Champions — Perfect!',
        subtitle: 'All Unicorns survived all 5 rounds! Ready for Expert Variant?',
        tone: 'emerald' as const,
      };
    }
    if (unis >= poops) {
      return {
        title: '✨ Professionals!',
        subtitle: `${unis} Unicorns survived vs. ${poops} Poops.`,
        tone: 'amber' as const,
      };
    }
    return {
      title: '👍 Respectable Survivors!',
      subtitle: `Finished Round 5 with ${unis} Unicorn${unis === 1 ? '' : 's'} standing.`,
      tone: 'cobalt' as const,
    };
  };

  // Reusable Unicorn/Poop visual token bar (shown in Step 3 Ordering & inside Options)
  const renderTokenBar = (
    total: number,
    unis: number,
    canToggle: boolean
  ) => (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-[11px] font-extrabold text-[#525B6E]">
        <span className="text-[#065F46]">🦄 Unicorns: {unis}</span>
        <span className="text-[#9F1239]">💩 Poops: {Math.max(0, total - unis)}</span>
      </div>
      <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
        {Array.from({ length: total }, (_, idx) => {
          const isPoop = idx >= unis;
          return (
            <button
              key={idx}
              type="button"
              disabled={!canToggle}
              onClick={() => {
                if (!canToggle) return;
                if (isPoop) {
                  setPoopCount((c) => Math.max(0, c - 1));
                  playChime(soundEnabled);
                } else {
                  setPoopCount((c) => Math.min(total, c + 1));
                  playBuzzer(soundEnabled);
                }
              }}
              className={`py-2 px-1.5 rounded-xl border-2 text-center transition active:scale-95 ${
                isPoop
                  ? 'bg-[#FFF1F2] border-[#BE123C] text-[#9F1239]'
                  : 'bg-[#ECFDF5] border-[#047857] text-[#065F46]'
              }`}
              aria-label={isPoop ? 'Poop token' : 'Unicorn token'}
            >
              <div className="text-xl leading-none">{isPoop ? '💩' : '🦄'}</div>
            </button>
          );
        })}
      </div>
    </div>
  );

  // Reusable Scenario Display Card body
  const renderScenarioBody = (scenario: TopTenScenario) => (
    <div className="space-y-3">
      <div className="whiteboard-frame rounded-xl p-4 sm:p-5 text-center">
        <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#1F2430] leading-snug break-words">
          {scenario.prompt}
        </h2>
        <div className="mt-3.5 grid grid-cols-1 sm:grid-cols-2 gap-2 text-left">
          <div className="rounded-xl px-3 py-2.5 bg-[#ECFDF5] border border-[#047857] flex items-start gap-2.5 min-w-0">
            <span className="w-6 h-6 rounded-full bg-[#047857] text-white text-xs font-extrabold flex items-center justify-center shrink-0 mt-0.5">
              1
            </span>
            <div className="min-w-0">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#047857]">
                Low End (1)
              </div>
              <p className="text-xs sm:text-sm font-bold text-[#065F46] leading-snug break-words">
                {scenario.lowAnchor}
              </p>
            </div>
          </div>
          <div className="rounded-xl px-3 py-2.5 bg-[#FFF1F2] border border-[#BE123C] flex items-start gap-2.5 min-w-0">
            <span className="w-6 h-6 rounded-full bg-[#BE123C] text-white text-xs font-extrabold flex items-center justify-center shrink-0 mt-0.5">
              10
            </span>
            <div className="min-w-0">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#BE123C]">
                High End (10)
              </div>
              <p className="text-xs sm:text-sm font-bold text-[#9F1239] leading-snug break-words">
                {scenario.highAnchor}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  // ============================================================================
  // LIVE MULTI-PHONE TABLE MODE
  // ============================================================================
  if (sync.isLiveRoom) {
    const pub = sync.isGuest
      ? sync.publicState
      : ({
          round,
          maxRounds: MAX_ROUNDS,
          expertMode,
          scenario: currentScenario,
          altScenario,
          capnMemberId,
          capnName:
            sync.members.find((m) => m.id === capnMemberId)?.name ?? sync.me?.name ?? "Cap'ten",
          capnGetsNumber: liveCapnGetsNumber,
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
            isCapn: slot.isCapn,
            secretNumber: allRevealed || slot.revealedOrder !== null ? slot.secretNumber : null,
            revealedOrder: slot.revealedOrder,
            causedDip: slot.causedDip,
            expertGuess: slot.expertGuess,
          })),
          revealSequence,
          dipAlert,
          capnBonusResolved,
        } satisfies TopTenPublicState);

    if (!pub) {
      return (
        <GuestSyncCard
          title="Syncing Top Ten…"
          message="Waiting for the Host to deal this round's scenario and secret numbers."
        />
      );
    }

    const myPriv = sync.myPrivate;
    const amCapn = sync.me?.id === pub.capnMemberId || !!myPriv?.isCapn;
    const canOrderReveal = amCapn || sync.isHost;
    const liveUnicorns = Math.max(0, pub.maxTokens - pub.poopCount);
    const liveDefeat = pub.poopCount >= pub.maxTokens;
    const rank = getRankSummary(pub.poopCount, pub.maxTokens);

    const nonCapnLiveSlots = pub.slots.filter((s) => !s.isCapn);
    const capnLiveSlot = pub.slots.find((s) => s.isCapn);
    const allTeammatesRevealedInExpert =
      pub.expertMode &&
      nonCapnLiveSlots.length > 0 &&
      nonCapnLiveSlots.every((s) => s.revealedOrder !== null) &&
      !!capnLiveSlot &&
      !pub.capnBonusResolved;

    return (
      <div className="space-y-3">
        <CompactScoreStrip
          left={`Rd ${pub.round}/${pub.maxRounds}`}
          items={[
            { label: 'Unicorns', value: `🦄 ${liveUnicorns}`, tone: 'emerald' },
            ...(pub.poopCount > 0 ? [{ label: 'Poops', value: `💩 ${pub.poopCount}`, tone: 'coral' as const }] : []),
            { label: "Cap'ten", value: pub.capnName, tone: 'amber' },
          ]}
        />

        {(liveDefeat || pub.gameCompleted) && (
          <RoundEndCard
            eyebrow={`Finished · ${liveUnicorns} Unicorns`}
            title={rank.title}
            detail={rank.subtitle}
            tone={rank.tone}
            primaryAction={
              sync.isHost
                ? { label: 'Play New 5-Round Game', onClick: resetFullGame, tone: 'ink' }
                : undefined
            }
            waitingMessage={!sync.isHost ? 'Waiting for Host to start a new 5-round game…' : undefined}
          />
        )}

        {/* Scenario Card + Primary Deal CTA */}
        <StageCard
          accentColor="#B45309"
          eyebrow={pub.scenario.category}
          title={`${pub.capnName} Reads Aloud`}
          hint="Cap'ten ranks answers from 1 to 10."
          headerAction={
            (sync.isHost || amCapn) ? (
              <SecondaryButton
                size="sm"
                onClick={() => {
                  if (sync.isHost) nextScenario();
                  else sync.sendAction('next-scenario');
                }}
                icon={<RefreshCw className="w-3.5 h-3.5" />}
              >
                Next
              </SecondaryButton>
            ) : undefined
          }
        >
          <div className="space-y-3">
            {renderScenarioBody(pub.scenario)}

            {sync.isHost && !pub.dealt && (
              <PrimaryButton
                fullWidth
                size="lg"
                tone="cobalt"
                disabled={sync.members.length < 2}
                onClick={dealLiveSecretNumbers}
                icon={<Shuffle className="w-5 h-5" />}
              >
                Deal Secret Numbers ({sync.members.length} Players)
              </PrimaryButton>
            )}
          </div>
        </StageCard>

        {/* My Private Secret Number Card */}
        {pub.dealt && myPriv && myPriv.secretNumber !== null && (
          <StageCard padding="compact">
            {(() => {
              const style = getIntensityStyle(myPriv.secretNumber);
              return (
                <div className="text-center space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span
                      className="px-2.5 py-0.5 rounded-full text-xs font-extrabold border"
                      style={{ backgroundColor: style.bg, borderColor: style.border, color: style.text }}
                    >
                      {amCapn ? "👑 Cap'ten · " : ''}Your Number
                    </span>
                    <SecondaryButton
                      size="sm"
                      onClick={() => setHideMyNumber((h) => !h)}
                      icon={hideMyNumber ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                    >
                      {hideMyNumber ? 'Show' : 'Hide'}
                    </SecondaryButton>
                  </div>

                  {hideMyNumber ? (
                    <div className="py-5 rounded-xl bg-[#FAF7F2] border-2 border-dashed border-[#D3C9B8] text-xs font-bold text-[#525B6E]">
                      Hidden — tap Show to peek
                    </div>
                  ) : (
                    <div
                      className="mx-auto w-24 h-24 rounded-2xl border-4 flex items-center justify-center font-display text-5xl font-extrabold"
                      style={{ backgroundColor: style.bg, borderColor: style.border, color: style.text }}
                    >
                      {myPriv.secretNumber}
                    </div>
                  )}
                </div>
              );
            })()}
          </StageCard>
        )}

        {/* Ordering / Expert Board */}
        {pub.dealt && (
          <StageCard
            title={pub.expertMode ? 'Expert Exact Check' : "Cap'ten Ordering"}
            hint={
              pub.expertMode
                ? 'Pick exact guess (1–10), then tap player.'
                : canOrderReveal
                  ? 'Tap players Lowest (1) → Highest (10).'
                  : `${pub.capnName} reveals players 1 → 10.`
            }
            headerAction={
              canOrderReveal ? (
                <SecondaryButton
                  size="sm"
                  onClick={() => {
                    if (sync.isHost) {
                      setAllRevealed(true);
                      playChime(soundEnabled);
                    } else {
                      sync.sendAction('reveal-all');
                    }
                  }}
                  icon={<Eye className="w-3.5 h-3.5" />}
                >
                  Reveal All
                </SecondaryButton>
              ) : undefined
            }
          >
            <div className="space-y-3">
              {renderTokenBar(pub.maxTokens, liveUnicorns, sync.isHost)}

              {pub.expertMode && canOrderReveal && !allTeammatesRevealedInExpert && (
                <div className="grid grid-cols-5 sm:grid-cols-10 gap-1">
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => {
                        setExpertSelectedGuess(n);
                        playClick(soundEnabled);
                      }}
                      className={`py-1.5 rounded-lg text-xs font-extrabold border-2 transition ${
                        expertSelectedGuess === n
                          ? 'bg-[#BE123C] text-white border-[#BE123C]'
                          : 'bg-white text-[#1F2430] border-[#D3C9B8]'
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              )}

              {allTeammatesRevealedInExpert && canOrderReveal && (
                <div className="rounded-xl bg-[#ECFDF5] border-2 border-[#047857] p-3 space-y-2">
                  <p className="text-xs font-extrabold text-[#065F46]">
                    🦄 Bonus: Guess {pub.capnName}&apos;s exact number to recover +1 Unicorn!
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={capnBonusGuess}
                      onChange={(e) => setCapnBonusGuess(Number(e.target.value))}
                      className="px-3 py-1.5 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-bold"
                    >
                      {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                        <option key={n} value={n}>
                          #{n}
                        </option>
                      ))}
                    </select>
                    <PrimaryButton
                      size="sm"
                      tone="emerald"
                      onClick={() => {
                        if (sync.isHost) resolveExpertCapnBonus(capnBonusGuess, true);
                        else sync.sendAction('resolve-capn-bonus', { guess: capnBonusGuess });
                      }}
                    >
                      Reveal Cap&apos;ten
                    </PrimaryButton>
                  </div>
                </div>
              )}

              {pub.dipAlert && (
                <div className="rounded-xl bg-[#FFF1F2] border border-[#BE123C] px-3 py-2 text-xs font-bold text-[#9F1239] flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{pub.dipAlert}</span>
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {pub.slots.map((slot) => {
                  const shown = slot.secretNumber !== null;
                  const style = shown ? getIntensityStyle(slot.secretNumber!) : null;
                  const disabledForExpertCapn = pub.expertMode && slot.isCapn;
                  return (
                    <button
                      key={slot.memberId}
                      type="button"
                      disabled={!canOrderReveal || slot.revealedOrder !== null || disabledForExpertCapn}
                      onClick={() => {
                        if (!canOrderReveal || disabledForExpertCapn) return;
                        if (sync.isHost) {
                          revealLiveMemberInOrder(
                            slot.memberId,
                            pub.expertMode ? expertSelectedGuess : undefined
                          );
                        } else {
                          sync.sendAction('reveal-player', {
                            memberId: slot.memberId,
                            guess: pub.expertMode ? expertSelectedGuess : undefined,
                          });
                        }
                      }}
                      className={`rounded-xl p-3 border-2 text-center transition ${
                        shown
                          ? 'bg-white'
                          : 'bg-[#FAF7F2] border-dashed border-[#D3C9B8] hover:border-[#B45309] hover:bg-white'
                      }`}
                      style={
                        shown && style
                          ? { borderColor: slot.causedDip ? '#BE123C' : style.border, backgroundColor: style.bg }
                          : undefined
                      }
                    >
                      <div className="text-xs font-extrabold text-[#1F2430] truncate mb-1">
                        {slot.isCapn ? `👑 ${slot.name}` : slot.name}
                      </div>
                      {shown && style ? (
                        <div className="space-y-1">
                          <div className="font-display text-3xl font-extrabold leading-none" style={{ color: style.text }}>
                            {slot.secretNumber}
                          </div>
                          {slot.revealedOrder !== null && (
                            <span
                              className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                                slot.causedDip ? 'bg-[#BE123C] text-white' : 'bg-[#047857] text-white'
                              }`}
                            >
                              {pub.expertMode
                                ? slot.causedDip
                                  ? `💩 #${slot.expertGuess}`
                                  : '🎯 Exact'
                                : slot.causedDip
                                  ? '💩 Dip!'
                                  : `#${slot.revealedOrder} Safe`}
                            </span>
                          )}
                        </div>
                      ) : (
                        <div className="py-1.5">
                          <div className="font-display text-2xl font-extrabold text-[#525B6E]">?</div>
                          <span className="text-[10px] font-bold text-[#525B6E]">
                            {disabledForExpertCapn ? 'Bonus Last' : canOrderReveal ? 'Tap Reveal' : 'Hidden'}
                          </span>
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>

              {sync.isHost && (
                <PrimaryButton
                  fullWidth
                  tone="emerald"
                  onClick={advanceToNextRound}
                  trailingIcon={<ArrowRight className="w-4 h-4" />}
                >
                  {round >= MAX_ROUNDS ? 'Finish Round 5' : `Start Round ${round + 1}`}
                </PrimaryButton>
              )}
            </div>
          </StageCard>
        )}

        {/* Host Live Options */}
        {sync.isHost && (
          <OptionsDisclosure
            label="Options"
            summary={[
              `${sync.members.length} Players`,
              selectedCategory === 'All'
                ? `All (${TOP_TEN_SCENARIOS.length})`
                : `${selectedCategory} (${filteredScenarios.length})`,
              expertMode ? 'Expert' : 'Standard',
            ]}
          >
            <div>
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E] mb-1.5">
                Cap&apos;ten
              </div>
              <div className="flex flex-wrap gap-1.5">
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
                        setCapnBonusResolved(false);
                        playClick(soundEnabled);
                      }}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold border transition ${
                        active
                          ? 'bg-[#B45309] text-white border-[#B45309]'
                          : 'bg-white text-[#1F2430] border-[#D3C9B8]'
                      }`}
                    >
                      <span className="w-2 h-2 rounded-full" style={{ backgroundColor: color.hex }} />
                      {m.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <ChoicePills
              label="Category"
              options={CATEGORY_OPTIONS}
              value={selectedCategory}
              onChange={(cat) => {
                setSelectedCategory(cat);
                setScenarioIndex(0);
                playClick(soundEnabled);
              }}
              size="sm"
            />

            <div className="flex flex-wrap gap-2">
              <SecondaryButton
                size="sm"
                onClick={() => {
                  setExpertMode((v) => !v);
                  playClick(soundEnabled);
                }}
                icon={<Flame className="w-3.5 h-3.5 text-[#BE123C]" />}
              >
                {expertMode ? 'Expert: ON' : 'Expert: OFF'}
              </SecondaryButton>
              <SecondaryButton size="sm" onClick={switchToAltTheme}>
                Flip to Theme B
              </SecondaryButton>
              <SecondaryButton size="sm" onClick={shuffleScenarios} icon={<Shuffle className="w-3.5 h-3.5" />}>
                Shuffle
              </SecondaryButton>
              <ConfirmButton
                label="Reset 5 Rounds"
                confirmLabel="Confirm Reset?"
                onConfirm={resetFullGame}
                icon={<RotateCcw className="w-3.5 h-3.5" />}
              />
            </div>
          </OptionsDisclosure>
        )}
      </div>
    );
  }

  // ============================================================================
  // SOLO MODE (3-Step Pass-the-Phone Wizard: Scenario -> Deal 1-10 -> Order)
  // ============================================================================
  const safeSoloCapn = soloCapnIdx % playerCount;
  const soloCapnName = customNames[safeSoloCapn]?.trim() || `Player ${safeSoloCapn + 1}`;
  const activeDealingPlayer = dealtPlayers[currentDealSlot];
  const allIndividuallyRevealed =
    dealtPlayers.length > 0 && dealtPlayers.every((p) => p.revealedOrder !== null);
  const soloRank = getRankSummary(poopCount, maxTokens);

  const nonCapnSoloSlots = dealtPlayers.filter((p) => !p.isCapn);
  const capnSoloSlot = dealtPlayers.find((p) => p.isCapn);
  const soloExpertBonusReady =
    expertMode &&
    nonCapnSoloSlots.length > 0 &&
    nonCapnSoloSlots.every((p) => p.revealedOrder !== null) &&
    !!capnSoloSlot &&
    !capnBonusResolved;

  const wizardStep = phase === 'setup' ? 0 : phase === 'dealing' ? 1 : 2;

  return (
    <div className="space-y-3">
      {/* Compact 1-Line Status Strip */}
      <CompactScoreStrip
        left={`Rd ${round}/${MAX_ROUNDS}`}
        items={[
          { label: 'Unicorns', value: `🦄 ${unicornCount}`, tone: 'emerald' },
          ...(poopCount > 0 ? [{ label: 'Poops', value: `💩 ${poopCount}`, tone: 'coral' as const }] : []),
          { label: "Cap'ten", value: soloCapnName, tone: 'amber' },
        ]}
      />

      {/* 3-Step Pass-the-Phone Wizard Bar */}
      <GameStepBar
        steps={['Scenario & Deal', 'Pass & Peek', 'Order 1–10']}
        currentStep={wizardStep}
        accentColor={game.accentColor}
        onBack={
          phase === 'dealing' || phase === 'ordering'
            ? () => setPhase('setup')
            : undefined
        }
      />

      {/* End-of-Game Victory / Defeat Rank Banner */}
      {(isDefeat || gameCompleted) && (
        <RoundEndCard
          eyebrow={`Round ${round} · ${unicornCount} Unicorns`}
          title={soloRank.title}
          detail={soloRank.subtitle}
          tone={soloRank.tone}
          primaryAction={{
            label: 'Play New 5-Round Game',
            onClick: resetFullGame,
            tone: 'ink',
          }}
        >
          {!isDefeat && players.length > 0 && (
            <SecondaryButton
              size="sm"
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
            >
              Award +{unicornCount} pts to All Players
            </SecondaryButton>
          )}
        </RoundEndCard>
      )}

      {/* STEP 1: SCENARIO CARD + SINGLE PRIMARY DEAL CTA */}
      {phase === 'setup' && (
        <StageCard
          accentColor="#B45309"
          eyebrow={
            <span className="inline-flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-[#B45309]" />
              {currentScenario.category}
            </span>
          }
          title={`${soloCapnName} Reads Aloud`}
          hint="Cap'ten ranks answers from 1 to 10."
          headerAction={
            <SecondaryButton
              size="sm"
              onClick={nextScenario}
              icon={<RefreshCw className="w-3.5 h-3.5" />}
            >
              Next
            </SecondaryButton>
          }
        >
          <div className="space-y-4">
            {renderScenarioBody(currentScenario)}

            <PrimaryButton
              fullWidth
              size="lg"
              tone="cobalt"
              onClick={dealSecretNumbers}
              icon={<Shuffle className="w-5 h-5" />}
            >
              Deal Secret Numbers ({playerCount} Players)
            </PrimaryButton>
          </div>
        </StageCard>
      )}

      {/* STEP 2: PASS-THE-PHONE SECRET NUMBER DEALER */}
      {phase === 'dealing' && activeDealingPlayer && (
        <div className="space-y-2.5">
          <PassPhoneCard
            mode="tap"
            playerName={
              activeDealingPlayer.isCapn
                ? `👑 ${activeDealingPlayer.name}`
                : activeDealingPlayer.name
            }
            stepBadge={`${currentDealSlot + 1} of ${dealtPlayers.length}`}
            markerColorId={MARKER_COLORS[currentDealSlot % MARKER_COLORS.length].id}
            hint={
              activeDealingPlayer.isCapn
                ? "You're Cap'ten — peek your number and answer 1st."
                : 'Tap to peek your secret 1–10 intensity.'
            }
            revealLabel={`Reveal ${activeDealingPlayer.name}'s Number`}
            doneLabel={
              currentDealSlot + 1 < dealtPlayers.length
                ? `Hide & Pass to ${dealtPlayers[currentDealSlot + 1].name}`
                : "Hide & Start Ordering"
            }
            onDone={handlePlayerDoneViewing}
            resetKey={`${round}-${currentDealSlot}`}
          >
            {(() => {
              const style = getIntensityStyle(activeDealingPlayer.secretNumber);
              return (
                <div className="text-center space-y-2.5 py-1">
                  <span
                    className="inline-block px-3 py-0.5 rounded-full text-xs font-extrabold border"
                    style={{ backgroundColor: style.bg, borderColor: style.border, color: style.text }}
                  >
                    {style.label}
                  </span>

                  <div
                    className="mx-auto w-24 h-24 rounded-2xl border-4 flex items-center justify-center font-display text-5xl font-extrabold"
                    style={{ backgroundColor: style.bg, borderColor: style.border, color: style.text }}
                  >
                    {activeDealingPlayer.secretNumber}
                  </div>

                  <p className="text-xs font-bold text-[#1F2430] leading-snug">
                    {currentScenario.prompt}
                  </p>
                  <p className="text-[11px] text-[#525B6E]">
                    <strong className="text-[#065F46]">1:</strong> {currentScenario.lowAnchor} ·{' '}
                    <strong className="text-[#9F1239]">10:</strong> {currentScenario.highAnchor}
                  </p>
                </div>
              );
            })()}
          </PassPhoneCard>

          <div className="text-center">
            <button
              type="button"
              onClick={() => setPhase('ordering')}
              className="text-xs font-bold text-[#1D4ED8] hover:underline"
            >
              Skip to Cap&apos;ten Ordering →
            </button>
          </div>
        </div>
      )}

      {/* STEP 3: CAP'TEN ORDERING + VISUAL UNICORN/POOP TOKENS */}
      {phase === 'ordering' && (
        <StageCard
          accentColor="#B45309"
          eyebrow={currentScenario.prompt}
          title={expertMode ? 'Expert Exact Check' : "Cap'ten Ordering"}
          hint={
            expertMode
              ? 'Pick exact guess (1–10), then tap player.'
              : 'Tap players Lowest (1) → Highest (10). Any dip flips a Unicorn.'
          }
          headerAction={
            <SecondaryButton
              size="sm"
              onClick={revealAllNumbersNow}
              icon={<Eye className="w-3.5 h-3.5" />}
            >
              Reveal All
            </SecondaryButton>
          }
        >
          <div className="space-y-3">
            {/* Full Visual Unicorn / Poop Tokens (only expanded here on Step 3!) */}
            {renderTokenBar(maxTokens, unicornCount, true)}

            {expertMode && !soloExpertBonusReady && (
              <div className="grid grid-cols-5 sm:grid-cols-10 gap-1">
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => {
                      setExpertSelectedGuess(n);
                      playClick(soundEnabled);
                    }}
                    className={`py-1.5 rounded-lg text-xs font-extrabold border-2 transition ${
                      expertSelectedGuess === n
                        ? 'bg-[#BE123C] text-white border-[#BE123C]'
                        : 'bg-white text-[#1F2430] border-[#D3C9B8]'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            )}

            {soloExpertBonusReady && (
              <div className="rounded-xl bg-[#ECFDF5] border-2 border-[#047857] p-3 space-y-2">
                <p className="text-xs font-extrabold text-[#065F46]">
                  🦄 Bonus: Guess {soloCapnName}&apos;s exact number to recover +1 Unicorn!
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={capnBonusGuess}
                    onChange={(e) => setCapnBonusGuess(Number(e.target.value))}
                    className="px-3 py-1.5 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-bold"
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                      <option key={n} value={n}>
                        #{n}
                      </option>
                    ))}
                  </select>
                  <PrimaryButton
                    size="sm"
                    tone="emerald"
                    onClick={() => resolveExpertCapnBonus(capnBonusGuess, false)}
                  >
                    Reveal Cap&apos;ten
                  </PrimaryButton>
                </div>
              </div>
            )}

            {dipAlert && (
              <div className="rounded-xl bg-[#FFF1F2] border border-[#BE123C] px-3 py-2 text-xs font-bold text-[#9F1239] flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{dipAlert}</span>
              </div>
            )}

            {!expertMode && revealSequence.length > 0 && (
              <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] px-3 py-2 flex flex-wrap items-center gap-1">
                <span className="text-[11px] font-extrabold uppercase text-[#525B6E] mr-1">
                  Order:
                </span>
                {revealSequence.map((num, idx) => {
                  const prev = idx > 0 ? revealSequence[idx - 1] : null;
                  const dipped = prev !== null && num < prev;
                  return (
                    <span key={idx} className="inline-flex items-center gap-1">
                      {idx > 0 && <span className="text-[#525B6E] text-xs">→</span>}
                      <span
                        className={`px-2 py-0.5 rounded-md text-xs font-extrabold border ${
                          dipped
                            ? 'bg-[#FFF1F2] text-[#9F1239] border-[#BE123C]'
                            : 'bg-[#ECFDF5] text-[#065F46] border-[#047857]'
                        }`}
                      >
                        {num}
                      </span>
                    </span>
                  );
                })}
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {dealtPlayers.map((dp) => {
                const shown = dp.revealedOrder !== null || allRevealed;
                const style = getIntensityStyle(dp.secretNumber);
                const disabledForExpertCapn = expertMode && dp.isCapn;

                return (
                  <button
                    key={dp.slotIndex}
                    type="button"
                    disabled={dp.revealedOrder !== null || disabledForExpertCapn}
                    onClick={() => revealPlayerInOrder(dp.slotIndex)}
                    className={`rounded-xl p-3 border-2 text-center transition ${
                      shown
                        ? 'bg-white'
                        : 'bg-[#FAF7F2] border-dashed border-[#D3C9B8] hover:border-[#B45309] hover:bg-white'
                    }`}
                    style={
                      shown
                        ? { borderColor: dp.causedDip ? '#BE123C' : style.border, backgroundColor: style.bg }
                        : undefined
                    }
                  >
                    <div className="text-xs font-extrabold text-[#1F2430] truncate mb-1">
                      {dp.isCapn ? `👑 ${dp.name}` : dp.name}
                    </div>
                    {shown ? (
                      <div className="space-y-1">
                        <div className="font-display text-3xl font-extrabold leading-none" style={{ color: style.text }}>
                          {dp.secretNumber}
                        </div>
                        {dp.revealedOrder !== null && (
                          <span
                            className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                              dp.causedDip ? 'bg-[#BE123C] text-white' : 'bg-[#047857] text-white'
                            }`}
                          >
                            {expertMode
                              ? dp.causedDip
                                ? `💩 #${dp.expertGuess}`
                                : '🎯 Exact'
                              : dp.causedDip
                                ? '💩 Dip!'
                                : `#${dp.revealedOrder} Safe`}
                          </span>
                        )}
                      </div>
                    ) : (
                      <div className="py-1.5">
                        <div className="font-display text-2xl font-extrabold text-[#525B6E]">?</div>
                        <span className="text-[10px] font-bold text-[#525B6E]">
                          {disabledForExpertCapn
                            ? 'Bonus Last'
                            : expertMode
                              ? `Guess #${expertSelectedGuess}`
                              : 'Tap Reveal'}
                        </span>
                      </div>
                    )}
                  </button>
                );
              })}
            </div>

            <PrimaryButton
              fullWidth
              size="lg"
              tone="emerald"
              onClick={advanceToNextRound}
              icon={allIndividuallyRevealed || allRevealed ? <CheckCircle2 className="w-4 h-4" /> : undefined}
              trailingIcon={!allIndividuallyRevealed && !allRevealed ? <ArrowRight className="w-4 h-4" /> : undefined}
            >
              {round >= MAX_ROUNDS ? 'Finish Round 5' : `Start Round ${round + 1}`}
            </PrimaryButton>
          </div>
        </StageCard>
      )}

      {/* COLLAPSED OPTIONS DISCLOSURE (All 40+ config controls cleanly tucked away!) */}
      <OptionsDisclosure
        label="Options"
        summary={[
          `${playerCount} Players`,
          selectedCategory === 'All'
            ? `All (${TOP_TEN_SCENARIOS.length})`
            : `${selectedCategory} (${filteredScenarios.length})`,
          expertMode ? 'Expert' : 'Standard',
        ]}
      >
        <ChoicePills
          label="Players (3–10)"
          options={PLAYER_COUNT_OPTIONS}
          value={playerCount}
          onChange={(cnt) => {
            setPlayerCount(cnt);
            setPoopCount((p) => Math.min(Math.min(8, cnt), p));
            playClick(soundEnabled);
          }}
          accentColor="#B45309"
          size="sm"
        />

        <div>
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E] mb-1.5">
            Player Names &amp; Cap&apos;ten (Tap 👑)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {Array.from({ length: playerCount }, (_, idx) => {
              const isCapn = idx === safeSoloCapn;
              return (
                <div key={idx} className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setSoloCapnIdx(idx);
                      playClick(soundEnabled);
                    }}
                    title="Set as Cap'ten"
                    className={`w-8 h-8 rounded-lg border-2 flex items-center justify-center shrink-0 transition ${
                      isCapn
                        ? 'bg-[#B45309] text-white border-[#B45309]'
                        : 'bg-[#FAF7F2] text-[#525B6E] border-[#D3C9B8]'
                    }`}
                  >
                    <Crown className="w-3.5 h-3.5" />
                  </button>
                  <input
                    type="text"
                    value={customNames[idx]}
                    onChange={(e) => {
                      const val = e.target.value;
                      setCustomNames((prev) => prev.map((n, i) => (i === idx ? val : n)));
                    }}
                    placeholder={`Player ${idx + 1}`}
                    className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-[#D3C9B8] bg-white text-[#1F2430] text-xs font-bold"
                  />
                </div>
              );
            })}
          </div>
        </div>

        <ChoicePills
          label="Theme Category"
          options={CATEGORY_OPTIONS}
          value={selectedCategory}
          onChange={(cat) => {
            setSelectedCategory(cat);
            setScenarioIndex(0);
            playClick(soundEnabled);
          }}
          accentColor="#B45309"
          size="sm"
        />

        <div>
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E] mb-1.5">
            Unicorn / Poop Tokens (Tap to Toggle)
          </div>
          {renderTokenBar(maxTokens, unicornCount, true)}
        </div>

        <div className="flex flex-wrap gap-2 pt-1">
          <SecondaryButton
            size="sm"
            onClick={() => {
              setExpertMode((v) => !v);
              playClick(soundEnabled);
            }}
            icon={<Flame className="w-3.5 h-3.5 text-[#BE123C]" />}
          >
            {expertMode ? 'Expert: ON' : 'Expert Variant'}
          </SecondaryButton>
          <SecondaryButton
            size="sm"
            onClick={switchToAltTheme}
            title={`Alt theme: ${altScenario.prompt}`}
          >
            Flip to Theme B
          </SecondaryButton>
          <SecondaryButton size="sm" onClick={shuffleScenarios} icon={<Shuffle className="w-3.5 h-3.5" />}>
            Shuffle Deck
          </SecondaryButton>
          <ConfirmButton
            label="Reset 5 Rounds"
            confirmLabel="Confirm Reset?"
            onConfirm={resetFullGame}
            icon={<RotateCcw className="w-3.5 h-3.5" />}
          />
        </div>
      </OptionsDisclosure>
    </div>
  );
};

export default TopTenCompanion;
