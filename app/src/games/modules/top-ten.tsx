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
  Flame,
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
  return { bg: '#FFF1F2', border: '#BE123C', text: '#9F1239', label: 'Maximum Chaos (Red!)' };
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
  openScorekeeper,
  soundEnabled,
}) => {
  const sync = useGameSync<TopTenPublicState, TopTenPrivateState>(game.id);
  const soundRef = useRef(soundEnabled);
  soundRef.current = soundEnabled;

  // Scenario Deck State (each draw pairs Theme A + Alt Theme B like physical dual-theme cards!)
  const [selectedCategory, setSelectedCategory] = useState<'All' | TopTenCategory>('All');
  const [scenarioDeck, setScenarioDeck] = useState<TopTenScenario[]>(() =>
    shuffle(TOP_TEN_SCENARIOS)
  );
  const [scenarioIndex, setScenarioIndex] = useState(0);

  // Official Standard vs Expert Variant Toggle
  const [expertMode, setExpertMode] = useState(false);
  const [expertSelectedGuess, setExpertSelectedGuess] = useState<number>(5);
  const [capnBonusGuess, setCapnBonusGuess] = useState<number>(5);
  const [capnBonusResolved, setCapnBonusResolved] = useState(false);

  // 5-Round & Unicorn / Poop Token State (supports 3–10 players; Cap'ten skips number at 9–10!)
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

  // Live Multi-Phone Cap'ten & Secret Deal State
  const [capnMemberId, setCapnMemberId] = useState<string>('');
  const [liveDealtSlots, setLiveDealtSlots] = useState<DealtPlayer[]>([]);
  const [hideMyNumber, setHideMyNumber] = useState(false);

  const effectivePlayerCount = sync.isLiveRoom
    ? Math.max(2, sync.members.length)
    : playerCount;
  // Official rule: 1 token per player for 4–8 players, capped at 8 tokens for 9–10 players
  const maxTokens = Math.min(8, Math.max(3, effectivePlayerCount));
  // Official rule: Cap'ten gets a number in 4–8 player games, skips ONLY in 9+ player games!
  const soloCapnGetsNumber = playerCount <= 8;
  const liveCapnGetsNumber = sync.members.length <= 8;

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
  const altScenario = filteredScenarios[(scenarioIndex + 1) % filteredScenarios.length];

  // Auto-sync untouched placeholder names if PartyContext players are added
  useEffect(() => {
    if (players.length === 0) return;
    setCustomNames((prev) =>
      prev.map((name, idx) => {
        const isDefault = name === `Player ${idx + 1}` || !name.trim();
        return isDefault && players[idx]?.name ? players[idx].name : name;
      })
    );
  }, [players]);

  // Clamp poopCount if maxTokens shrinks (e.g., player leaves Live room)
  useEffect(() => {
    setPoopCount((c) => Math.min(maxTokens, c));
  }, [maxTokens]);

  // Keep valid Cap'ten selected in Live Table mode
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
            `Expert Miss! Cap'ten guessed #${guessed}, but ${target.name} was #${target.secretNumber} — 1 Unicorn flipped to Poop!`
          );
          playBuzzer(soundRef.current);
        } else {
          setDipAlert(
            `🎯 Exact Expert Hit! ${target.name} was indeed #${target.secretNumber}!`
          );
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
          `Uh oh! ${target.name} was #${target.secretNumber} (lower than #${prevNumber}) — 1 Unicorn flipped to Poop!`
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
        setDipAlert(
          `🦄 Team nailed Cap'ten's exact #${capnSlot.secretNumber}! Recovered +1 Unicorn from the Poop zone!`
        );
        playChime(soundRef.current);
      } else {
        setDipAlert(
          `Team guessed #${guessedVal}, Cap'ten was #${capnSlot.secretNumber} — no extra token lost!`
        );
        playClick(soundRef.current);
      }
    },
    [liveDealtSlots, dealtPlayers, capnBonusResolved, revealSequence.length]
  );

  // Host handles Guest Cap'ten actions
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
        setScenarioIndex((i) => (i + 1) % filteredScenarios.length);
        playClick(soundRef.current);
      } else if (type === 'resolve-capn-bonus' && typeof data.guess === 'number') {
        resolveExpertCapnBonus(data.guess, true);
      }
    });
  }, [sync, capnMemberId, revealLiveMemberInOrder, resolveExpertCapnBonus, filteredScenarios.length]);

  // Host publishes strictly zero-leak publicState + privateByMemberId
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
        // Official rule: Cap'ten gets their own secret number in 4–8 player games; skips ONLY in 9+!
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
    setScenarioIndex((i) => (i + 2) % filteredScenarios.length);
    playClick(soundEnabled);
  };

  const switchToAltTheme = () => {
    setScenarioIndex((i) => (i + 1) % filteredScenarios.length);
    playClick(soundEnabled);
  };

  const shuffleScenarios = () => {
    setScenarioDeck(shuffle(TOP_TEN_SCENARIOS));
    setScenarioIndex(0);
    playChime(soundEnabled);
  };

  const dealLiveSecretNumbers = () => {
    // Official rule: 4–8 players -> EVERYONE including Cap'ten gets a number!
    // 9+ players -> Cap'ten skips getting a number and only ranks others!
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

  const rotateCapn = () => {
    if (sync.members.length < 2) return;
    const idx = sync.members.findIndex((m) => m.id === capnMemberId);
    const next = sync.members[(idx + 1) % sync.members.length];
    setCapnMemberId(next.id);
    setLiveDealtSlots([]);
    setRevealSequence([]);
    setAllRevealed(false);
    setDipAlert(null);
    setCapnBonusResolved(false);
    playClick(soundEnabled);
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
          `Expert Miss! Cap'ten guessed #${guessed}, but ${target.name} was #${target.secretNumber} — 1 Unicorn flipped to Poop!`
        );
        playBuzzer(soundEnabled);
      } else {
        setDipAlert(`🎯 Exact Expert Hit! ${target.name} was #${target.secretNumber}!`);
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
    setScenarioIndex((i) => (i + 2) % filteredScenarios.length);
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

  const syncNamesFromParty = () => {
    if (players.length === 0) return;
    setCustomNames((prev) =>
      prev.map((name, idx) => (players[idx]?.name ? players[idx].name : name))
    );
    if (players.length >= 3 && players.length <= 10) {
      setPlayerCount(players.length);
    }
    playClick(soundEnabled);
  };

  const getRankSummary = (poops: number, totalToks: number) => {
    const unis = Math.max(0, totalToks - poops);
    if (poops >= totalToks) {
      return {
        title: 'Total Flop… Warm-Up Round!',
        subtitle: 'Every Unicorn turned to Poop! Shake it off and deal a fresh 5-round run.',
        bg: '#FFF1F2',
        border: '#BE123C',
        text: '#9F1239',
      };
    }
    if (poops === 0) {
      return {
        title: '🦄 Champions — Perfect Score!',
        subtitle: 'All Unicorns survived across all 5 rounds! Ready for the Expert Variant?',
        bg: '#ECFDF5',
        border: '#047857',
        text: '#065F46',
      };
    }
    if (unis >= poops) {
      return {
        title: '✨ Professionals!',
        subtitle: `${unis} Unicorns survived vs. ${poops} Poop tokens. Bravo—you've got this down!`,
        bg: '#FFFBEB',
        border: '#B45309',
        text: '#92400E',
      };
    }
    return {
      title: '👍 Respectable Survivors!',
      subtitle: `You made it through Round 5 with ${unis} Unicorn${unis === 1 ? '' : 's'} still standing!`,
      bg: '#EFF6FF',
      border: '#1D4ED8',
      text: '#1E40AF',
    };
  };

  // ============================================================================
  // LIVE MULTI-PHONE TABLE MODE (Zero phone passing! Official 4–8 vs 9+ Cap'ten rules!)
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
        <div className="cardstock-card rounded-2xl p-8 text-center space-y-2">
          <Radio className="w-8 h-8 text-[#B45309] mx-auto animate-pulse" />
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

    const nonCapnLiveSlots = pub.slots.filter((s) => !s.isCapn);
    const capnLiveSlot = pub.slots.find((s) => s.isCapn);
    const allTeammatesRevealedInExpert =
      pub.expertMode &&
      nonCapnLiveSlots.length > 0 &&
      nonCapnLiveSlots.every((s) => s.revealedOrder !== null) &&
      !!capnLiveSlot &&
      !pub.capnBonusResolved;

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
                <Crown className="w-3.5 h-3.5 text-[#B45309]" />
                Cap&apos;ten: {pub.capnName}
              </span>
              {pub.expertMode && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-extrabold bg-[#FFF1F2] text-[#9F1239] border border-[#FECDD3]">
                  <Flame className="w-3 h-3" />
                  Expert Mode
                </span>
              )}
              <span className="text-xs font-bold text-[#047857]">🦄 {liveUnicorns}</span>
              <span className="text-xs font-bold text-[#9F1239]">💩 {pub.poopCount}</span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {sync.isHost && (
                <button
                  type="button"
                  onClick={() => {
                    setExpertMode((v) => !v);
                    playClick(soundEnabled);
                  }}
                  className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                    expertMode
                      ? 'bg-[#BE123C] text-white border-[#BE123C]'
                      : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#F5EFE6]'
                  }`}
                >
                  <Flame className="w-3.5 h-3.5" />
                  {expertMode ? 'Expert ON' : 'Expert Variant'}
                </button>
              )}
              <button
                type="button"
                onClick={openScorekeeper}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-white text-[#1F2430] border border-[#D3C9B8] hover:bg-[#F5EFE6]"
              >
                <Trophy className="w-3.5 h-3.5 text-[#B45309]" />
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
                      ? 'bg-[#FFF1F2] border-[#BE123C] text-[#9F1239]'
                      : 'bg-[#ECFDF5] border-[#047857] text-[#065F46]'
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

        {/* Host Cap'ten Selector & Deal Bar */}
        {sync.isHost && (
          <div className="cardstock-card rounded-2xl p-4 sm:p-5 border-2 border-[#B45309]/35 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-extrabold uppercase tracking-wider text-[#525B6E] mr-1">
                  Cap&apos;ten:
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
                        setCapnBonusResolved(false);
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
                    Rotate Cap&apos;ten →
                  </button>
                )}
                <button
                  type="button"
                  disabled={sync.members.length < 2}
                  onClick={dealLiveSecretNumbers}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-45 shadow-xs"
                >
                  <Shuffle className="w-3.5 h-3.5" />
                  Deal Secret Numbers (
                  {liveCapnGetsNumber
                    ? `${sync.members.length} incl. Cap'ten`
                    : `${Math.max(0, sync.members.length - 1)} • 9+ Rule`}
                  )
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

        {/* Split: Left = Cap'ten Scenario Card | Right = MY PRIVATE NUMBER + Ordering Board */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Scenario Card */}
          <div className="lg:col-span-6 cardstock-card rounded-2xl p-5 sm:p-6 flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]">
                  <Sparkles className="w-3.5 h-3.5" />
                  Cap&apos;ten Scenario #{pub.scenario.id} • {pub.scenario.category}
                </span>
                {(sync.isHost || amCapn) && (
                  <button
                    type="button"
                    onClick={() => {
                      if (sync.isHost) switchToAltTheme();
                      else sync.sendAction('next-scenario');
                    }}
                    className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-[#FAF7F2] text-[#1F2430] border border-[#D3C9B8] hover:bg-[#F5EFE6]"
                  >
                    Flip to Theme B
                  </button>
                )}
              </div>

              <div className="whiteboard-frame rounded-2xl p-6 text-center">
                <p className="text-[11px] font-extrabold uppercase tracking-widest text-[#525B6E] mb-2">
                  {pub.capnName} Reads Aloud
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1F2430] leading-snug">
                  {pub.scenario.prompt}
                </h2>

                <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
                  <div className="rounded-xl p-3.5 bg-[#ECFDF5] border-2 border-[#047857]">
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

                  <div className="rounded-xl p-3.5 bg-[#FFF1F2] border-2 border-[#BE123C]">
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

          {/* RIGHT: My Private Secret Number Card (INCLUDING Cap'ten in 4–8P!) + Ordering Board */}
          <div className="lg:col-span-6 space-y-5">
            <div className="cardstock-card rounded-2xl p-5 sm:p-6 space-y-3">
              {amCapn && (
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#E5DFD3]">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]">
                    <Crown className="w-3.5 h-3.5" />
                    You Are the Cap&apos;ten!
                  </span>
                  <span className="text-xs font-semibold text-[#525B6E]">
                    {pub.capnGetsNumber
                      ? 'Go 1st with your answer, then rank everyone!'
                      : '9+ Rule: You have no number — just rank everyone!'}
                  </span>
                </div>
              )}

              {myPriv && myPriv.secretNumber !== null ? (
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
              ) : amCapn && !pub.capnGetsNumber ? (
                <div className="text-center space-y-1.5 py-2">
                  <h3 className="font-display text-xl font-extrabold text-[#1F2430]">
                    Listen &amp; Rank All Other Players (1 → 10)
                  </h3>
                  <p className="text-xs text-[#525B6E]">
                    9+ Player Rule: Cap&apos;ten skips getting a number and focuses on ranking!
                  </p>
                </div>
              ) : (
                <div className="text-center py-6 space-y-1.5">
                  <Sparkles className="w-7 h-7 text-[#B45309] mx-auto" />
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

            {/* Dramatic Ordering / Expert Check Board */}
            {pub.dealt && (
              <div className="cardstock-card rounded-2xl p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-lg font-bold text-[#1F2430]">
                      {pub.expertMode
                        ? "Expert Mode: Cap'ten Exact Number Guesses"
                        : "Cap'ten Ordering Check"}
                    </h3>
                    <p className="text-xs text-[#525B6E]">
                      {pub.expertMode
                        ? "Pick an exact number (1–10) below, then tap that player to check! Order doesn't matter."
                        : canOrderReveal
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
                      Reveal All
                    </button>
                  )}
                </div>

                {/* Expert Mode Number Picker */}
                {pub.expertMode && canOrderReveal && !allTeammatesRevealedInExpert && (
                  <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] p-3 space-y-2">
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E]">
                      1. Select Cap&apos;ten&apos;s Exact Guess (may repeat numbers), then tap player:
                    </p>
                    <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5">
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
                              : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#FFF1F2]'
                          }`}
                        >
                          {n}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Expert Mode Team Bonus Recovery Guess for Cap'ten's Hidden Number */}
                {allTeammatesRevealedInExpert && canOrderReveal && (
                  <div className="rounded-xl bg-[#ECFDF5] border-2 border-[#047857] p-4 space-y-2.5">
                    <p className="text-xs font-extrabold text-[#065F46]">
                      🦄 Expert Bonus: Teammates agree on {pub.capnName}&apos;s exact secret number
                      to recover +1 Poop → Unicorn!
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={capnBonusGuess}
                        onChange={(e) => setCapnBonusGuess(Number(e.target.value))}
                        className="px-3 py-2 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-bold"
                      >
                        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                          <option key={n} value={n}>
                            Team Guesses #{n}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => {
                          if (sync.isHost) resolveExpertCapnBonus(capnBonusGuess, true);
                          else sync.sendAction('resolve-capn-bonus', { guess: capnBonusGuess });
                        }}
                        className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#047857] hover:bg-[#065F46]"
                      >
                        Reveal Cap&apos;ten&apos;s Card
                      </button>
                    </div>
                  </div>
                )}

                {pub.dipAlert && (
                  <div className="rounded-xl bg-[#FFF1F2] border-2 border-[#BE123C] px-4 py-3 text-xs font-bold text-[#9F1239] flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>{pub.dipAlert}</span>
                  </div>
                )}

                {!pub.expertMode && pub.revealSequence.length > 0 && (
                  <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] px-3.5 py-2.5 flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E] mr-1">
                      Order:
                    </span>
                    {pub.revealSequence.map((num, idx) => {
                      const prev = idx > 0 ? pub.revealSequence[idx - 1] : null;
                      const dipped = prev !== null && num < prev;
                      return (
                        <span key={idx} className="inline-flex items-center gap-1">
                          {idx > 0 && <span className="text-[#525B6E] text-xs">→</span>}
                          <span
                            className={`px-2 py-0.5 rounded-lg text-xs font-extrabold border ${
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

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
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
                        className={`rounded-2xl p-3.5 border-2 text-center transition ${
                          shown
                            ? 'bg-white'
                            : 'bg-[#FAF7F2] border-dashed border-[#D3C9B8] hover:border-[#B45309] hover:bg-white'
                        }`}
                        style={
                          shown && style
                            ? {
                                borderColor: slot.causedDip ? '#BE123C' : style.border,
                                backgroundColor: style.bg,
                              }
                            : undefined
                        }
                      >
                        <div className="text-xs font-extrabold text-[#1F2430] truncate mb-1.5">
                          {slot.isCapn ? `👑 ${slot.name}` : slot.name}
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
                                {pub.expertMode
                                  ? slot.causedDip
                                    ? `💩 Guessed #${slot.expertGuess}`
                                    : '🎯 Exact!'
                                  : slot.causedDip
                                    ? '💩 Dip!'
                                    : `#${slot.revealedOrder} Safe`}
                              </span>
                            )}
                          </div>
                        ) : (
                          <div className="py-2">
                            <div className="font-display text-2xl font-extrabold text-[#525B6E]">
                              ?
                            </div>
                            <span className="text-[11px] font-bold text-[#525B6E]">
                              {disabledForExpertCapn
                                ? 'Team Bonus Last'
                                : canOrderReveal
                                  ? pub.expertMode
                                    ? `Guess #${expertSelectedGuess}`
                                    : 'Tap to Reveal'
                                  : 'Hidden'}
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
  // SOLO MODE (Pass-the-Phone with Cap'ten Tracking, 9–10P Rule & Expert Mode!)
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

  return (
    <div className="space-y-5">
      {/* Top 5-Round Progress & Unicorn / Poop Token Tracker */}
      <div className="cardstock-card rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]">
              Round {round} of {MAX_ROUNDS}
            </span>
            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-[#FAF7F2] text-[#1F2430] border border-[#E5DFD3]">
              <Crown className="w-3.5 h-3.5 text-[#B45309]" />
              Cap&apos;ten: {soloCapnName}
            </span>
            <span className="text-xs font-bold text-[#047857]">
              🦄 {unicornCount} Unicorns
            </span>
            <span className="text-xs font-bold text-[#9F1239]">
              💩 {poopCount} Poops
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setExpertMode((v) => !v);
                playClick(soundEnabled);
              }}
              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                expertMode
                  ? 'bg-[#BE123C] text-white border-[#BE123C]'
                  : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#F5EFE6]'
              }`}
            >
              <Flame className="w-3.5 h-3.5" />
              {expertMode ? 'Expert ON' : 'Expert Variant'}
            </button>
            <button
              type="button"
              onClick={openScorekeeper}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-white text-[#1F2430] border border-[#D3C9B8] hover:bg-[#F5EFE6]"
            >
              <Trophy className="w-3.5 h-3.5 text-[#B45309]" />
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
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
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
                      ? 'bg-[#FFF1F2] border-[#BE123C] text-[#9F1239]'
                      : 'bg-[#ECFDF5] border-[#047857] text-[#065F46]'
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

      {/* Main Split: Left = Cap'ten Scenario Card | Right = Pass-the-Phone Secret Number Dealer */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6 cardstock-card rounded-2xl p-5 sm:p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]">
                <Sparkles className="w-3.5 h-3.5" />
                Cap&apos;ten Scenario #{currentScenario.id} • {currentScenario.category}
              </span>
              <button
                type="button"
                onClick={switchToAltTheme}
                className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-[#FAF7F2] text-[#1F2430] border border-[#D3C9B8] hover:bg-[#F5EFE6]"
                title={`Alternate theme on this card: ${altScenario.prompt}`}
              >
                Flip to Theme B
              </button>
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
              <p className="text-[11px] font-extrabold uppercase tracking-widest text-[#525B6E] mb-2">
                {soloCapnName} Reads Aloud ({TOP_TEN_SCENARIOS.length} Themes)
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1F2430] leading-snug">
                {currentScenario.prompt}
              </h2>

              <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
                <div className="rounded-xl p-3.5 bg-[#ECFDF5] border-2 border-[#047857]">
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

                <div className="rounded-xl p-3.5 bg-[#FFF1F2] border-2 border-[#BE123C]">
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
              Next Cap&apos;ten Scenario
            </button>
          </div>
        </div>

        {/* RIGHT: Pass-the-Phone Secret Number Dealer (3–10 Players) + Dramatic Reveal */}
        <div className="lg:col-span-6 space-y-5">
          {phase === 'setup' && (
            <div className="cardstock-card rounded-2xl p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-lg font-bold text-[#1F2430] flex items-center gap-2">
                    <Users className="w-5 h-5 text-[#B45309]" />
                    Pass-the-Phone Secret Number Dealer
                  </h3>
                  <p className="text-xs text-[#525B6E]">
                    Deals unique shuffled numbers (1–10) privately to 3–10 players!
                  </p>
                </div>
                {players.length > 0 && (
                  <button
                    type="button"
                    onClick={syncNamesFromParty}
                    className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-[#FAF7F2] text-[#1F2430] border border-[#D3C9B8] hover:bg-[#F5EFE6]"
                  >
                    Sync Party Roster
                  </button>
                )}
              </div>

              <div>
                <p className="text-xs font-extrabold uppercase tracking-wider text-[#525B6E] mb-2">
                  Total Players (3–10)
                </p>
                <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
                  {[3, 4, 5, 6, 7, 8, 9, 10].map((cnt) => {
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
                <p className="text-[11px] font-semibold text-[#92400E] mt-1.5">
                  {playerCount >= 9
                    ? `Official ${playerCount}-player rule: Cap'ten (${soloCapnName}) gets NO number and ranks the other ${playerCount - 1} players (8 Unicorn tokens max).`
                    : `4–8 player rule: Cap'ten (${soloCapnName}) also gets a number, answers 1st, and includes themselves in the reveal!`}
                </p>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <p className="text-xs font-extrabold uppercase tracking-wider text-[#525B6E]">
                    Players for Round {round} (Tap 👑 to set Cap&apos;ten)
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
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
                          title="Set as Round Cap'ten"
                          className={`w-9 h-9 rounded-xl border-2 flex items-center justify-center shrink-0 transition ${
                            isCapn
                              ? 'bg-[#B45309] text-white border-[#B45309]'
                              : 'bg-[#FAF7F2] text-[#525B6E] border-[#D3C9B8] hover:bg-white'
                          }`}
                        >
                          <Crown className="w-4 h-4" />
                        </button>
                        <input
                          type="text"
                          value={customNames[idx]}
                          onChange={(e) => {
                            const val = e.target.value;
                            setCustomNames((prev) => prev.map((n, i) => (i === idx ? val : n)));
                          }}
                          placeholder={`Player ${idx + 1}`}
                          className="w-full px-3 py-2 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-bold focus:outline-none focus:ring-2 focus:ring-[#B45309]"
                        />
                      </div>
                    );
                  })}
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
                  Skip to Cap&apos;ten Ordering →
                </button>
              </div>

              <PrivacyCurtain
                mode="tap"
                playerName={
                  activeDealingPlayer.isCapn
                    ? `👑 ${activeDealingPlayer.name} (Cap'ten)`
                    : activeDealingPlayer.name
                }
                markerColorId={MARKER_COLORS[currentDealSlot % MARKER_COLORS.length].id}
                title={`Pass Phone to ${activeDealingPlayer.name}`}
                subtitle={
                  activeDealingPlayer.isCapn
                    ? "You're the Cap'ten this round — peek at your number, and give your answer 1st!"
                    : 'Tap below to privately peek at your unique intensity number (1–10).'
                }
                revealLabel={`Reveal ${activeDealingPlayer.name}'s Number`}
                doneLabel={
                  currentDealSlot + 1 < dealtPlayers.length
                    ? `Hide & Pass to ${dealtPlayers[currentDealSlot + 1].name}`
                    : "Hide & Start Cap'ten Ordering!"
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
                    {expertMode
                      ? "Expert Mode: Cap'ten Exact Number Check"
                      : "Cap'ten Dramatic Ordering Check"}
                  </h3>
                  <p className="text-xs text-[#525B6E]">
                    {expertMode
                      ? "Pick an exact number (1–10) below, then tap that player! Order doesn't matter."
                      : 'Tap players one-by-one from Lowest (1) → Highest (10)! Any dip flips a Unicorn to Poop.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={revealAllNumbersNow}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-[#1F2430] hover:bg-[#11151D] transition"
                >
                  <Eye className="w-3.5 h-3.5" />
                  Reveal All
                </button>
              </div>

              {isDefeat && (
                <div className="rounded-xl bg-[#FFF1F2] border-2 border-[#BE123C] px-4 py-3 text-xs font-extrabold text-[#9F1239]">
                  💩 All Unicorns turned to Poop — Instant Loss! Tap &ldquo;Reset 5 Rounds&rdquo;
                  above to play again.
                </div>
              )}

              {/* Expert Mode Exact Guess Selector */}
              {expertMode && !soloExpertBonusReady && (
                <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] p-3 space-y-2">
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E]">
                    1. Pick Cap&apos;ten&apos;s Exact Guess (may repeat), then tap player:
                  </p>
                  <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5">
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
                            : 'bg-white text-[#1F2430] border-[#D3C9B8] hover:bg-[#FFF1F2]'
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Expert Mode Team Bonus Guess on Cap'ten's Card */}
              {soloExpertBonusReady && (
                <div className="rounded-xl bg-[#ECFDF5] border-2 border-[#047857] p-4 space-y-2.5">
                  <p className="text-xs font-extrabold text-[#065F46]">
                    🦄 Expert Bonus: Teammates agree on {soloCapnName}&apos;s exact secret number to
                    recover +1 Poop → Unicorn!
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={capnBonusGuess}
                      onChange={(e) => setCapnBonusGuess(Number(e.target.value))}
                      className="px-3 py-2 rounded-xl border border-[#D3C9B8] bg-white text-[#1F2430] text-sm font-bold"
                    >
                      {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                        <option key={n} value={n}>
                          Team Guesses #{n}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => resolveExpertCapnBonus(capnBonusGuess, false)}
                      className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#047857] hover:bg-[#065F46]"
                    >
                      Reveal Cap&apos;ten&apos;s Card
                    </button>
                  </div>
                </div>
              )}

              {dipAlert && (
                <div className="rounded-xl bg-[#FFF1F2] border-2 border-[#BE123C] px-4 py-3 text-xs font-bold text-[#9F1239] flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{dipAlert}</span>
                </div>
              )}

              {!expertMode && revealSequence.length > 0 && (
                <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DFD3] px-3.5 py-2.5 flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#525B6E] mr-1">
                    Order:
                  </span>
                  {revealSequence.map((num, idx) => {
                    const prev = idx > 0 ? revealSequence[idx - 1] : null;
                    const dipped = prev !== null && num < prev;
                    return (
                      <span key={idx} className="inline-flex items-center gap-1">
                        {idx > 0 && <span className="text-[#525B6E] text-xs">→</span>}
                        <span
                          className={`px-2 py-0.5 rounded-lg text-xs font-extrabold border ${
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

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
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
                      className={`rounded-2xl p-3.5 border-2 text-center transition ${
                        shown
                          ? 'bg-white'
                          : 'bg-[#FAF7F2] border-dashed border-[#D3C9B8] hover:border-[#B45309] hover:bg-white'
                      }`}
                      style={
                        shown
                          ? {
                              borderColor: dp.causedDip ? '#BE123C' : style.border,
                              backgroundColor: style.bg,
                            }
                          : undefined
                      }
                    >
                      <div className="text-xs font-extrabold text-[#1F2430] truncate mb-1.5">
                        {dp.isCapn ? `👑 ${dp.name}` : dp.name}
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
                              {expertMode
                                ? dp.causedDip
                                  ? `💩 Guessed #${dp.expertGuess}`
                                  : '🎯 Exact!'
                                : dp.causedDip
                                  ? '💩 Dip!'
                                  : `#${dp.revealedOrder} Safe`}
                            </span>
                          )}
                        </div>
                      ) : (
                        <div className="py-2">
                          <div className="font-display text-2xl font-extrabold text-[#525B6E]">
                            ?
                          </div>
                          <span className="text-[11px] font-bold text-[#525B6E]">
                            {disabledForExpertCapn
                              ? 'Team Bonus Last'
                              : expertMode
                                ? `Guess #${expertSelectedGuess}`
                                : 'Tap to Reveal'}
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
